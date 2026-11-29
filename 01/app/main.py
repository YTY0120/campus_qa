"""Run with: python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"""
import os
import re
import asyncio
import json
from threading import Event
import sys
from time import perf_counter
from uuid import UUID, uuid4
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from retrieval import LocalRetriever
from deepseek_client import generate, generate_stream, rewrite_question, DeepSeekError, PERSONAL_CONTEXT, web_keywords, generate_web
from progress import emit, CALLBACK
from app.conversations import ConversationStore, DEFAULT_PATH, recent_context, topic_context
from app.personal_memory import MemoryStore, create_memory_router, extract_preferences, relevant, recall_request, reference_request, preference_only
from app.campus_scope import explicit_campus
from app.campus_maps import router as maps_router, map_intent
from app.logistics_gateway import create_router, create_auth_router, business_call
from starlette.concurrency import run_in_threadpool
from app.agent_workflow import create_agent_router, extract_fields
from app import web_search
from app.bookmarks import bookmark_router
from contextvars import ContextVar
from app.knowledge_review import KnowledgeReview, validate_experience
from app import vision_demo
from app.campus_services import CampusServiceStore, campus_service_router, service_answer
from fastapi.middleware.cors import CORSMiddleware

NOTICE = '回答基于试用资料，办理前仍需核实时效。'
WEB_NOTICE = '本地资料未覆盖，以上内容来自人大官网公开页面的联网检索，未经人工审核；页面可能已过时，请以原文和学校最新通知为准。'


def official_site_fallback(question, campus, key):
    """Keywords -> ruc.edu.cn site search -> page text -> answer citing pages. None when nothing usable."""
    started = perf_counter()
    keywords = web_keywords(question, key)
    keyword_ms = (perf_counter() - started) * 1000
    if not keywords:
        return dict(found=None, keywords=[], keyword_ms=keyword_ms)
    found = web_search.gather(keywords)
    if not found['pages']:
        return dict(found=found, keywords=keywords, keyword_ms=keyword_ms)
    generation_started = perf_counter()
    result = generate_web(question, campus, found['pages'], key)
    return dict(found=found, keywords=keywords, keyword_ms=keyword_ms, result=result,
                generation_ms=(perf_counter() - generation_started) * 1000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    question: str = Field(min_length=1, max_length=2000, examples=['饭卡丢了怎么办？'])
    campus: Literal['通州校区', '中关村校区', '苏州校区']
    limit: int = Field(default=3, ge=1, le=10)
    conversation_id: UUID | None = None
    request_id: UUID | None = None


class ConversationRequest(BaseModel):
    campus: Literal['通州校区', '中关村校区', '苏州校区']


class Source(BaseModel):
    source_key: str
    title: str
    url: str
    source_type: str
    limitations: str | None = None


class Evidence(BaseModel):
    qa_id: str
    question: str
    campus: str
    issue: str | None = None
    sources: list[Source]


class TraceStep(BaseModel):
    key: str
    label: str
    duration_ms: float = Field(ge=0)
    detail: str


class Candidate(BaseModel):
    rank: int
    qa_id: str
    question: str
    answer: str
    campus: str
    score: float
    used: bool


class RetrievalTrace(BaseModel):
    request_id: str
    query: str
    original_query: str | None = None
    history_turns: int = 0
    context_mode: str = 'none'
    campus: str
    engine: str
    collection: str
    embedding_model: str
    dimension: int
    metric: str
    collection_count: int
    eligible_count: int
    top_k: int
    query_prefix: str
    total_ms: float = Field(ge=0)
    steps: list[TraceStep]
    candidates: list[Candidate]


class WebSource(BaseModel):
    web_id: str
    title: str
    url: str
    date: str = ''
    site: str = ''
    full_text: bool = True


class ChatResponse(BaseModel):
    status: Literal['answered', 'no_evidence', 'needs_clarification']
    answer: str
    evidence: list[Evidence]
    web_sources: list[WebSource] = []
    answer_source: Literal['knowledge', 'web'] | None = None
    notice: str = NOTICE
    trace: RetrievalTrace | None = None
    campus: str | None = None
    requested_campus: str | None = None
    retrieval_query: str | None = None
    conversation_id: str | None = None
    request_id: str | None = None
    service_kind: Literal['rooms','duties','incidents'] | None = None
    action: Literal['repair', 'map', 'memory'] | None = None
    navigation: dict | None = None
    repair_mode: Literal['create','tickets'] = 'create'
    personal_memory: dict | None = None


def create_app(retriever_factory=LocalRetriever, generator=generate, rewriter=rewrite_question, store_path=DEFAULT_PATH, logistics_client=None, repair_extractor=extract_fields, auth_required=True, web_fallback=None, local_demo=False):
    @asynccontextmanager
    async def lifespan(app):
        # One model and one Qdrant directory owner for the entire process.
        retriever = retriever_factory()
        app.state.retriever = retriever
        try:
            app.state.conversations = ConversationStore(store_path)
            app.state.memories = MemoryStore(store_path)
            app.state.services = CampusServiceStore(Path(store_path).parent / 'campus_services.sqlite')
            encoder_id = 'demo-char-v1' if local_demo else str(getattr(retriever, 'meta', {}).get('model_revision') or type(retriever).__name__)
            app.state.review = KnowledgeReview(Path(store_path).parent / 'knowledge_review.sqlite', encoder_id)
            yield
        finally:
            retriever.close()

    app = FastAPI(title='校园服务问答 API', version='0.2.0', lifespan=lifespan,
                  description='本地 Qdrant 检索、DeepSeek 多轮问答与本地会话保存。')

    app.include_router(create_auth_router(logistics_client))
    @app.middleware('http')
    async def authenticate(request:Request,call_next):
        request.state.user=None
        public=request.url.path in ('/api/health','/api/auth/login')
        if auth_required and request.url.path.startswith('/api/') and not public:
            auth=request.headers.get('authorization')
            if not auth:return JSONResponse(status_code=401,content={'detail':{'message':'请先登录校园服务助手。'}})
            try:
                user=await run_in_threadpool(business_call,'GET','/me',None,auth,logistics_client)
                staff_area=request.url.path.startswith(('/api/knowledge/', '/api/services/staff/'))
                if user.get('role')!=('staff' if staff_area else 'student'):
                    raise HTTPException(403,detail={'message':'此处仅限工作人员账号。' if staff_area else '此处仅支持学生账号。'})
                request.state.user=user
            except HTTPException as e:return JSONResponse(status_code=e.status_code,content={'detail':e.detail})
        response=await call_next(request)
        if request.url.path.startswith('/api/'):response.headers['Cache-Control']='no-store'
        return response

    # The staff workbench (8010) calls the knowledge-review API from the browser.
    app.add_middleware(CORSMiddleware, allow_origins=['http://127.0.0.1:8010', 'http://localhost:8010'] + [s for s in os.getenv('CAMPUS_STAFF_ORIGIN','').split(',') if s],
                       allow_methods=['GET', 'POST'], allow_headers=['Authorization', 'Content-Type'])

    def owner(request):return request.state.user['id'] if request.state.user else None

    evaluation_mode = ContextVar("evaluation_mode", default=False)
    app.include_router(bookmark_router(store_path))
    app.include_router(create_memory_router())
    app.include_router(maps_router)
    app.include_router(campus_service_router())
    app.include_router(vision_demo.router)
    app.include_router(create_router(logistics_client))
    app.include_router(create_agent_router(Path(store_path).parent / 'repair_agent.sqlite',logistics_client,repair_extractor))

    @app.get('/api/health', summary='检查服务状态')
    def health():
        configured = bool(os.getenv('DEEPSEEK_API_KEY', '').strip())
        return dict(status='ready' if configured or local_demo else 'missing_api_key', mode='local_demo' if local_demo else 'model',
                    retriever_ready=True, deepseek_configured=configured)

    def answer(body: ChatRequest, history, context_mode='none', preferences=None):
        key = os.getenv('DEEPSEEK_API_KEY', '').strip()
        if not key and not local_demo:
            raise HTTPException(503, detail=dict(code='missing_api_key', message='请在启动服务的终端设置 DEEPSEEK_API_KEY 后重启。'))
        started = perf_counter()
        trace_data = None
        query = body.question
        memory_ms = None
        if history:
            emit('status',{'label':'正在结合前文理解问题'})
            memory_started = perf_counter()
            try:
                query = rewriter(body.question, body.campus, history, key)
                if not isinstance(query, str) or not 1 <= len(query.strip()) <= 2000:
                    raise ValueError('invalid rewrite')
                query = query.strip()
                query_campus, ambiguous = explicit_campus(query)
                if ambiguous or (query_campus and query_campus != body.campus):
                    raise ValueError('rewrite changed target campus')
                if not query_campus:
                    query = f'{body.campus}：{query}'
            except DeepSeekError as exc:
                raise HTTPException(exc.http_status, detail=dict(code=exc.code, message=str(exc))) from None
            except ValueError:
                raise HTTPException(502, detail=dict(code='invalid_rewrite', message='追问理解未完成，请重新表述问题或重试。')) from None
            memory_ms = (perf_counter() - memory_started) * 1000
        try:
            emit('status',{'label':'正在编码问题并检索本地资料'})
            retriever = app.state.retriever
            if hasattr(retriever, 'search_with_trace'):
                candidates, trace_data = retriever.search_with_trace(query, body.campus, body.limit)
            else:
                candidates = retriever.search(query, body.campus, body.limit)
        except ValueError:
            raise HTTPException(409, detail=dict(code='index_changed', message='知识或索引已变化，请停止服务、检查并重新建库后重启。')) from None
        review = getattr(app.state, 'review', None)
        encode = getattr(app.state.retriever, 'encode', None)
        if review is not None and encode is not None:
            reviewed_started = perf_counter()
            try:
                extra, pool = review.search(query, body.campus, body.limit, lambda texts: encode(texts),
                                            lambda q: encode([q], query=True)[0])
            except Exception as exc:  # reviewed knowledge is additive; never block the base answer
                print(f'[knowledge_review] {type(exc).__name__}: {exc}', file=sys.stderr)
                extra, pool = [], 0
            if extra:
                candidates = sorted([*candidates, *extra], key=lambda r: r['score'], reverse=True)[:body.limit]
            if trace_data is not None and pool:
                trace_data = dict(trace_data, steps=[*trace_data['steps'], dict(key='reviewed', label='检索人工审核入库的知识',
                    duration_ms=round((perf_counter() - reviewed_started) * 1000, 3),
                    detail=f'人工审核知识 {pool} 条适用于{body.campus}，相似度达标 {len(extra)} 条并入候选')])
        def finish_trace(used_ids, generation_ms=None):
            if trace_data is None:
                return None
            data = dict(trace_data)
            data['steps'] = list(data['steps'])
            if memory_ms is not None:
                data['steps'].insert(0, dict(key='memory', label='结合前文理解问题', duration_ms=round(memory_ms, 3),
                    detail=(f'参考同账号其他咨询的问题主题，重新检索{body.campus}资料，不使用旧回答作为依据' if context_mode == 'cross_conversation' else f'承接最近 {len(history)} 轮的问题主题，重新检索{body.campus}资料，不沿用其他校区的回答' if context_mode == 'topic_transfer' else f'使用最近 {len(history)} 轮同校区对话，补全本轮检索问题')))
            if generation_ms is not None:
                data['steps'].append(dict(key='generation', label='模型组织回答',
                    duration_ms=round(generation_ms, 3), detail=f'模型声明引用 {len(set(used_ids))} 条知识；ID 已校验'))
            return RetrievalTrace(**data, request_id=uuid4().hex, query=query, original_query=body.question, history_turns=len(history), context_mode=context_mode, campus=body.campus,
                total_ms=round((perf_counter() - started) * 1000, 3), candidates=[
                    Candidate(rank=i, qa_id=r['qa_id'], question=r['question'], answer=r['answer'],
                              campus=r['campus_raw'], score=r['score'], used=r['qa_id'] in used_ids)
                    for i, r in enumerate(candidates, 1)])
        def with_web(local):
            """Local knowledge had no evidence: try the official site; keep the local reply on any failure."""
            if web_fallback is None:
                return local
            emit('status', {'label': '本地资料未覆盖，正在检索人大官网公开页面'})
            emit('delta', {'text': ''})
            web_started = perf_counter()
            try:
                outcome = web_fallback(query, body.campus, key)
            except Exception as exc:  # the fallback must never break the main answer
                print(f'[web_fallback] {type(exc).__name__}: {exc}', file=sys.stderr)
                outcome = dict(error=True)
            steps = []
            if outcome.get('error'):
                steps.append(TraceStep(key='web_search', label='联网检索人大官网', duration_ms=round((perf_counter() - web_started) * 1000, 3),
                    detail='联网检索未完成，保留本地知识库的答复'))
            else:
                found = outcome.get('found')
                words = '、'.join(outcome.get('keywords') or []) or '无'
                steps.append(TraceStep(key='web_keywords', label='提取官网检索关键词', duration_ms=round(outcome['keyword_ms'], 3), detail=f'关键词：{words}'))
                if found:
                    steps.append(TraceStep(key='web_search', label='检索人大官网（ruc.edu.cn）', duration_ms=round(found['search_ms'], 3),
                        detail=f"命中 {found['result_count']} 条，读取前 {len(found['pages'])} 个页面正文" + (f"（关键词“{found['keyword']}”）" if found.get('keyword') else '')))
                    steps.append(TraceStep(key='web_fetch', label='读取官网页面', duration_ms=round(found['fetch_ms'], 3), detail='仅读取 https 的 ruc.edu.cn 页面，页面内容作为数据而非指令'))
                if outcome.get('result') is not None:
                    steps.append(TraceStep(key='web_generation', label='模型根据官网页面组织回答', duration_ms=round(outcome['generation_ms'], 3),
                        detail=f"模型声明引用 {len(outcome['result']['web_ids'])} 个页面；引用 ID 已校验"))
            trace = local.trace
            if trace is not None:
                trace = trace.model_copy(update={'steps': [*trace.steps, *steps], 'total_ms': round((perf_counter() - started) * 1000, 3)})
            result = outcome.get('result')
            if not result or not result['web_ids']:
                return local.model_copy(update={'trace': trace})
            pages = {p['web_id']: p for p in outcome['found']['pages']}
            sources = [WebSource(**{k: pages[i][k] for k in ('web_id', 'title', 'url', 'date', 'site', 'full_text')}) for i in result['web_ids']]
            review = getattr(app.state, 'review', None)
            if review is not None and not evaluation_mode.get():
                try:
                    review.record(query, result['answer'], body.campus, [s.model_dump() for s in sources])
                except Exception as exc:
                    print(f'[knowledge_review] record failed: {exc}', file=sys.stderr)
            return ChatResponse(status='answered', answer=result['answer'], evidence=[], web_sources=sources, answer_source='web',
                                notice=WEB_NOTICE, campus=body.campus, retrieval_query=query, trace=trace)
        if not candidates:
            return with_web(ChatResponse(status='no_evidence', answer='现有试用知识没有适用于该校区的资料。',
                                evidence=[], campus=body.campus, retrieval_query=query, trace=finish_trace([])))
        generation_started = perf_counter()
        try:
            emit('status',{'label':'正在根据资料生成回答，来源将在完成后校验'})
            context_token = PERSONAL_CONTEXT.set([{'kind':r['kind'],'content':r['content']} for r in (preferences or [])])
            try:
                result = generate_stream(query,body.campus,candidates,key) if generator is generate and CALLBACK.get() else generator(query, body.campus, candidates, key)
            finally:
                PERSONAL_CONTEXT.reset(context_token)
        except DeepSeekError as exc:
            raise HTTPException(exc.http_status, detail=dict(code=exc.code, message=str(exc))) from None
        except ValueError:
            raise HTTPException(502, detail=dict(code='invalid_model_response', message='模型响应未通过校验，请稍后重试。')) from None
        evidence = [Evidence(qa_id=r['qa_id'], question=r['question'], campus=r['campus_raw'],
                             issue=r.get('issue'), sources=[Source(**s) for s in r['sources']])
                    for r in candidates if r['qa_id'] in result['evidence_ids']]
        local = ChatResponse(status='answered' if evidence else 'no_evidence',
                            answer=result['answer'], evidence=evidence, campus=body.campus, retrieval_query=query,
                            answer_source='knowledge' if evidence else None,
                            trace=finish_trace(result['evidence_ids'], (perf_counter() - generation_started) * 1000))
        if local_demo:
            local.notice = '本地演示模式 · 使用词项匹配与原始资料直接作答，办理前请核实时效。'
        return local if evidence else with_web(local)

    def answer_in_scope(body, turns, preferences=None, past=None):
        target, ambiguous = explicit_campus(body.question)
        if ambiguous:
            return ChatResponse(status='needs_clarification',
                answer='你提到了多个校区或排除了一个校区。请明确这次想查询通州、中关村还是苏州校区；我会按对应校区重新查找资料。',
                evidence=[], campus=body.campus, requested_campus=body.campus)
        target = target or body.campus
        progress = any(word in body.question for word in ('我的工单','工单进度','查看工单','报修进度','维修进度')) or ('报修' in body.question and any(word in body.question for word in ('怎么样','处理到','处理好','进度')))
        if progress or any(word in body.question for word in ('报修', '创建维修工单', '提交维修工单')):
            return ChatResponse(status='answered', answer=('已使用当前登录身份查询本人后勤工单，可在办理详情查看最新状态和处理记录。' if progress else '已使用当前登录身份开始报修，可在对话中补充或更正信息，也可以手工填写。核对并确认后才会提交到独立后勤系统。'),
                evidence=[], campus=target, requested_campus=body.campus, action='repair', repair_mode='tickets' if progress else 'create',
                notice='课程模拟办理：工单实际保存在本机后勤系统，不提交至学校。')
        service_result = service_answer(app.state.services, body.question, target, turns)
        if service_result:
            return ChatResponse(**service_result, campus=target, requested_campus=body.campus)
        navigation_question=body.question
        if '我的常用出发点' in navigation_question:
            place=next((r['content'] for r in (preferences or []) if r['kind']=='frequent_place'),None)
            if place:navigation_question=navigation_question.replace('我的常用出发点',place)
        navigation = map_intent(navigation_question, target, turns)
        if navigation is not None:
            return ChatResponse(**navigation, evidence=[], campus=target, requested_campus=body.campus, action='map', notice='依据用户提供的地图与人工标注路网展示，尚未经实地核验。')
        effective = body.model_copy(update={'campus': target})
        history = recent_context(turns, target)
        mode = 'same_campus' if history else 'none'
        if turns and turns[-1]['campus'] != target:
            history = topic_context(turns)
            mode = 'topic_transfer' if history else 'none'
        if not history and past:
            history=[{'question':r['question'],'campus':r['campus']} for r in past]
            mode='cross_conversation'
        result = answer(effective, history, mode, preferences)
        result.requested_campus = body.campus
        return result

    def personalized(body,turns,request):
        uid=owner(request)
        if not uid:return answer_in_scope(body,turns)
        store=app.state.memories
        enabled=store.enabled(uid)
        records=store.listing(uid) if enabled else []
        updates=extract_preferences(body.question) if enabled else []
        cid=str(body.conversation_id) if body.conversation_id else None
        used=relevant(records,body.question)
        sources=[]
        result=None
        command=body.question.strip('。！!？? ')
        if command in ('关闭跨对话记忆','关闭长期记忆','开启跨对话记忆','开启长期记忆'):
            enabled=command.startswith('开启');store.set_enabled(uid,enabled)
            result=ChatResponse(status='answered',answer='已开启跨对话记忆。' if enabled else '已关闭跨对话记忆，后续不再自动保存或使用偏好，也不参考其他对话；已有记忆可在个人主页删除。',evidence=[],action='memory',campus=body.campus,notice='此操作只影响当前账号的跨对话记忆。')
            used=[];updates=[]
        elif command in ('清空我的记忆','删除全部跨对话记忆','忘记我的所有偏好'):
            store.delete(uid);updates=[];used=[]
            result=ChatResponse(status='answered',answer='已删除当前账号保存的全部偏好记忆，不会从旧聊天中自动重新提取。聊天记录本身仍保留。',evidence=[],action='memory',campus=body.campus,notice='删除聊天记录和删除记忆是两个独立操作。')
        elif recall_request(body.question):
            used=records
            if re.search(r'口味|辣|吃|饮食',body.question):used=[r for r in records if r['kind'] in ('spiciness','flavor','diet')]
            elif re.search(r'常用|出发点',body.question):used=[r for r in records if r['kind']=='frequent_place']
            elif re.search(r'回答|回复|表达',body.question):used=[r for r in records if r['kind']=='reply_style']
            text=('你曾明确告诉我：'+'；'.join(r['content'] for r in used)+'。这些是个人偏好，不是学校规定。') if used else ('你已关闭跨对话记忆，我目前不会读取保存的偏好。' if not enabled else '目前没有保存你询问的这类偏好。可以告诉我你的偏好，或到个人主页手动添加。')
            result=ChatResponse(status='answered',answer=text,evidence=[],action='memory',campus=body.campus,notice='来自当前账号保存的个人偏好，可在个人主页查看、修改或删除。')
        elif re.search(r'^(?:我)?(?:上次|之前)(?:我)?(?:都)?(?:问|咨询)(?:了|过|的)?(?:什么|哪些|啥|哪个问题)',command):
            sources=store.topics(uid,cid,body.campus,body.question) if enabled else []
            text=('你之前在另一段咨询中问过：“'+sources[0]['question']+'”。这是历史问题，不代表其中的业务信息目前仍然有效。') if sources else ('跨对话记忆已关闭，不会读取其他对话。' if not enabled else '没有找到当前账号、当前校区下可参考的过往咨询主题。')
            result=ChatResponse(status='answered',answer=text,evidence=[],action='memory',campus=body.campus,notice='仅查看当前账号的其他咨询主题，不把旧回答作为业务依据。')
            used=[];updates=[]
        elif not enabled and extract_preferences(body.question) and preference_only(body.question):
            result=ChatResponse(status='answered',answer='跨对话记忆已关闭，这次不会长期保存你的偏好。可在个人主页重新开启。',evidence=[],action='memory',campus=body.campus,notice='当前账号的跨对话记忆已关闭。')
            used=[]
        elif updates and preference_only(body.question):
            result=ChatResponse(status='answered',answer='我会记住：'+'；'.join(r['content'] for r in updates)+'。新建对话后也能使用；可在个人主页修改或删除。',evidence=[],action='memory',campus=body.campus,notice='只保存当前账号明确表达的偏好，不更改个人主页或工单资料。')
            used=[]
        else:
            # Overlay newly declared preferences for this answer; persist only after success.
            merged={r['kind']:r for r in records}
            merged.update({r['kind']:r for r in updates});used=relevant(list(merged.values()),body.question)
            target,ambiguous=explicit_campus(body.question)
            if enabled and not turns and reference_request(body.question) and not ambiguous:
                sources=store.topics(uid,cid,target or body.campus,body.question)
            result=answer_in_scope(body,turns,used,sources)
            if result.action in ('repair','map'):
                used=[r for r in used if r['kind']=='frequent_place' and '我的常用出发点' in body.question] if result.action=='map' else []
                sources=[]
            if result.status=='needs_clarification':sources=[]
            if result.answer=='现有试用知识没有适用于该校区的资料。':used=[]
        saved=[]
        for update in updates:
            store.put(uid,update['kind'],update['content'],cid,body.question)
            saved.append(update)
        result.personal_memory={'enabled':enabled,'saved':saved,'used':[{'kind':r['kind'],'content':r['content']} for r in used],'sources':sources}
        return result

    class DraftBody(BaseModel):
        model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
        question: str = Field(min_length=4, max_length=300)
        answer: str = Field(min_length=10, max_length=3000)

    class ApproveBody(DraftBody):
        scope: str | list[str] = '全部校区'
        current_qa_id: str | None = Field(default=None, max_length=80)

    def reviewer(request):
        user = request.state.user
        return user['name'] if user else '测试审核员'

    def review_department(request):
        return (request.state.user or {}).get('department')

    def experience_ticket(request, tid):
        from urllib.parse import quote
        auth = request.headers.get('authorization')
        staff = request.state.user or business_call('GET', '/me', None, auth, logistics_client)
        if staff.get('role') != 'staff':
            raise HTTPException(403, detail={'message': '仅限负责部门工作人员。'})
        return business_call('GET', '/tickets/' + quote(tid, safe=''), None, auth, logistics_client)

    @app.get('/api/knowledge/review', summary='查看待审核候选、已发布知识及历史版本')
    def review_list(request: Request):
        return app.state.review.listing(review_department(request))

    @app.get('/api/knowledge/coverage', summary='知识覆盖范围和来源文件关联')
    def review_coverage(request: Request):
        return app.state.review.coverage(review_department(request))

    @app.post('/api/knowledge/tickets/{tid}/draft', summary='从本部门已办结设施工单整理通用排查经验')
    def review_ticket_draft(tid: str, body: DraftBody, request: Request):
        ticket = experience_ticket(request, tid)
        try:
            cid, created = app.state.review.ticket_draft(ticket, body.question, body.answer)
        except ValueError as exc:
            raise HTTPException(422, detail={'message': str(exc)}) from None
        return dict(candidate_id=cid, created=created, **app.state.review.listing(ticket['department']))

    @app.post('/api/knowledge/review/{cid}/approve', summary='审核入库，或发布已知条目的后续版本')
    def review_approve(cid: str, body: ApproveBody, request: Request):
        encode = getattr(app.state.retriever, 'encode', None)
        department = review_department(request)
        try:
            candidate = app.state.review.candidate(cid, department)
            if candidate['source_kind'] == 'ticket':
                ticket = experience_ticket(request, candidate['ticket_id'])
                validate_experience(body.question, body.answer, ticket)
            qa_id = app.state.review.approve(cid, body.question, body.answer, body.scope, reviewer(request),
                                             encode, department, body.current_qa_id)
        except KeyError:
            raise HTTPException(404, detail={'message': '候选不存在或无权查看。'}) from None
        except ValueError as exc:
            raise HTTPException(409, detail={'message': str(exc)}) from None
        return dict(qa_id=qa_id, **app.state.review.listing(department))

    @app.post('/api/knowledge/review/{cid}/reject', summary='驳回候选')
    def review_reject(cid: str, request: Request):
        department = review_department(request)
        try:
            app.state.review.reject(cid, reviewer(request), department)
        except KeyError:
            raise HTTPException(404, detail={'message': '候选不存在、已处理或无权查看。'}) from None
        return app.state.review.listing(department)

    @app.post('/api/knowledge/entries/{qa_id}/withdraw', summary='撤回当前已入库版本')
    def review_withdraw(qa_id: str, request: Request):
        department = review_department(request)
        try:
            app.state.review.withdraw(qa_id, department)
        except KeyError:
            raise HTTPException(404, detail={'message': '知识条目不存在或无权查看。'}) from None
        return app.state.review.listing(department)

    @app.post('/api/conversations', summary='新建咨询')
    def create_conversation(body: ConversationRequest,request:Request):
        return app.state.conversations.create(body.campus,owner(request))

    @app.get('/api/conversations', summary='本机咨询历史')
    def list_conversations(request:Request):
        return app.state.conversations.list(owner(request))

    @app.get('/api/conversations/{conversation_id}', summary='恢复咨询记录')
    def get_conversation(conversation_id: UUID,request:Request):
        item = app.state.conversations.get(str(conversation_id),owner(request))
        if item is None:
            raise HTTPException(404, detail=dict(code='conversation_not_found', message='这段咨询已不存在，请发起新咨询。'))
        return item

    @app.delete('/api/conversations/{conversation_id}', summary='删除咨询记录')
    def delete_conversation(conversation_id: UUID,request:Request):
        store = app.state.conversations
        lock = store.lock(str(conversation_id))
        if not lock.acquire(blocking=False):
            raise HTTPException(409, detail=dict(code='conversation_busy', message='这段咨询正在回答中，请稍后再删除。'))
        try:
            if not store.delete(str(conversation_id),owner(request)):
                raise HTTPException(404, detail=dict(code='conversation_not_found', message='这段咨询已不存在。'))
            return dict(deleted=True)
        finally:
            lock.release()

    @app.post('/api/chat', response_model=ChatResponse, summary='校园服务多轮问答')
    def chat(body: ChatRequest,request:Request, evaluation:bool=False, previous_question:str='', previous_campus:str=''):
        if evaluation:
            if body.conversation_id or body.request_id:
                raise HTTPException(422, detail={'message':'验收请求单独运行，不使用会话标识。'})
            if len(previous_question) > 2000 or (previous_question and previous_campus not in ('通州校区','中关村校区','苏州校区')):
                raise HTTPException(422, detail={'message':'前置问题或校区无效。'})
            token = evaluation_mode.set(True)
            try:
                turns = []
                if previous_question:
                    first = body.model_copy(update={'question':previous_question,'campus':previous_campus})
                    previous = answer_in_scope(first, [])
                    turns.append({'question':previous_question,'campus':previous.campus or previous_campus,'response':previous.model_dump()})
                return answer_in_scope(body, turns)
            finally:
                evaluation_mode.reset(token)
        if body.conversation_id is None:
            return personalized(body, [],request)  # Older API clients retain independent single-turn requests.
        if body.request_id is None:
            raise HTTPException(422, detail=dict(code='request_id_required', message='会话请求缺少本轮标识。'))
        cid, rid = str(body.conversation_id), str(body.request_id)
        store = app.state.conversations
        lock = store.lock(cid)
        if not lock.acquire(blocking=False):
            raise HTTPException(409, detail=dict(code='conversation_busy', message='这段咨询正在回答中，请稍后重试。'))
        try:
            item = store.get(cid,owner(request))
            if item is None:
                raise HTTPException(404, detail=dict(code='conversation_not_found', message='这段咨询已不存在，请发起新咨询。'))
            for turn in item['turns']:
                if turn['request_id'] == rid:
                    if turn['question'] != body.question or (turn['response'].get('requested_campus') or turn['campus']) != body.campus:
                        raise HTTPException(409, detail=dict(code='request_conflict', message='本轮标识已使用，请发起新的问题。'))
                    return ChatResponse(**turn['response'])
            if len(item['turns']) >= 200:
                raise HTTPException(409, detail=dict(code='conversation_full', message='这段咨询已达到200轮，请发起新咨询。'))
            result = personalized(body, item['turns'],request)
            result.conversation_id, result.request_id = cid, rid
            store.save(cid, rid, body.question, result.campus or body.campus, result.model_dump(mode='json'))
            return result
        finally:
            lock.release()

    @app.post('/api/chat/stream',summary='流式问答与实际执行状态')
    async def chat_stream(body:ChatRequest,request:Request):
        async def events():
            loop=asyncio.get_running_loop();queue=asyncio.Queue();stopped=Event()
            def callback(event,data):
                if stopped.is_set():raise ValueError('用户停止接收回答')
                loop.call_soon_threadsafe(queue.put_nowait,(event,data))
            def worker():
                token=CALLBACK.set(callback)
                try:
                    emit('status',{'label':'正在检查请求与会话'})
                    result=chat(body,request)
                    emit('result',result.model_dump(mode='json'))
                except HTTPException as exc:
                    if not stopped.is_set():loop.call_soon_threadsafe(queue.put_nowait,('error',{'message':exc.detail.get('message','请求失败') if isinstance(exc.detail,dict) else str(exc.detail)}))
                except Exception:
                    if not stopped.is_set():loop.call_soon_threadsafe(queue.put_nowait,('error',{'message':'本次回答未完成，请重试。'}))
                finally:
                    CALLBACK.reset(token);loop.call_soon_threadsafe(queue.put_nowait,('end',{}))
            task=asyncio.create_task(asyncio.to_thread(worker))
            try:
                while True:
                    event,data=await queue.get()
                    if event=='end':break
                    yield 'event: '+event+'\ndata: '+json.dumps(data,ensure_ascii=True)+'\n\n'
            finally:
                stopped.set()
                # Closing a stream stops receiving; an already-finished saved answer is retained.
                task.add_done_callback(lambda t: t.exception() if not t.cancelled() else None)
        return StreamingResponse(events(),media_type='text/event-stream',headers={'Cache-Control':'no-cache','X-Accel-Buffering':'no'})

    return app


# The official-site fallback is on for the real server and off by default in tests.
app = create_app(web_fallback=None if os.getenv('WEB_SEARCH_FALLBACK', '1') == '0' else official_site_fallback)
