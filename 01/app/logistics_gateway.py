"""HTTP adapter: assistant never opens the logistics database."""
import os
from urllib.parse import quote, urlsplit
import httpx
from fastapi import APIRouter, Header, HTTPException, Request
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field


class Login(BaseModel):
    model_config=ConfigDict(extra='forbid')
    username:str=Field(min_length=1,max_length=50)
    password:str=Field(min_length=1,max_length=100)


def business_call(method,path,body=None,authorization=None,client=None):
    base=os.getenv('LOGISTICS_URL','http://127.0.0.1:8010').rstrip('/')
    owned=client is None
    session=client or httpx.Client(timeout=httpx.Timeout(12,connect=3), trust_env=urlsplit(base).hostname not in ('localhost','127.0.0.1','::1'))
    try:
        response=session.request(method,base+'/api'+path,json=body,headers={'Authorization':authorization} if authorization else {})
        data=response.json()
        if response.status_code>=400:
            message=data.get('detail') if isinstance(data,dict) else None
            raise HTTPException(response.status_code,detail={'code':'logistics_rejected','message':message if isinstance(message,str) else '请检查输入字段后重试。'})
        return data
    except httpx.TimeoutException:
        raise HTTPException(504,detail={'code':'logistics_timeout','message':'后勤系统响应超时，提交结果暂未确认。请保留内容重试，或刷新工单列表核实。'}) from None
    except (httpx.RequestError,ValueError):
        raise HTTPException(503,detail={'code':'logistics_unavailable','message':'暂时无法连接后勤系统，请先启动独立的8010服务。'}) from None
    finally:
        if owned: session.close()

def create_router(client=None):
    router=APIRouter(prefix='/api/logistics',tags=['模拟后勤系统对接'])
    base=os.getenv('LOGISTICS_URL','http://127.0.0.1:8010').rstrip('/')

    def call(method,path,body=None,authorization=None):
        return business_call(method,path,body,authorization,client)

    def student(authorization):
        if not authorization: raise HTTPException(401,detail={'message':'请先登录演示学生账号。'})
        user=call('GET','/me',authorization=authorization)
        if user.get('role')!='student': raise HTTPException(403,detail={'message':'智能体办事入口仅面向师生，请在后勤工作台使用工作人员账号。'})
        return user

    @router.post('/login')
    def login(body:Login):
        data=call('POST','/login',body.model_dump())
        if data['user']['role']!='student':
            call('POST','/logout',{},'Bearer '+data['token'])
            raise HTTPException(403,detail={'message':'这里请使用student01或student02演示学生账号。'})
        return data

    @router.post('/logout')
    def logout(authorization:str|None=Header(default=None)):
        student(authorization)
        return call('POST','/logout',{},authorization)

    @router.get('/me')
    def me(authorization:str|None=Header(default=None)): return student(authorization)

    @router.get('/tickets')
    def tickets(authorization:str|None=Header(default=None)):
        student(authorization); return call('GET','/tickets',authorization=authorization)

    @router.post('/tickets')
    def create(body:dict,authorization:str|None=Header(default=None)):
        student(authorization); return call('POST','/tickets',body,authorization)

    @router.get('/tickets/{tid}')
    def detail(tid:str,authorization:str|None=Header(default=None)):
        student(authorization); return call('GET','/tickets/'+quote(tid,safe=''),authorization=authorization)

    @router.post('/tickets/{tid}/transitions')
    def transition(tid:str,body:dict,authorization:str|None=Header(default=None)):
        student(authorization)
        if body.get('action') not in ('close','reopen','cancel'): raise HTTPException(403,detail={'message':'该处理动作仅允许在后勤工作台操作。'})
        return call('POST','/tickets/'+quote(tid,safe='')+'/transitions',body,authorization)
    @router.post('/tickets/{tid}/comments')
    def comment(tid:str,body:dict,authorization:str|None=Header(default=None)):
        student(authorization)
        return call('POST','/tickets/'+quote(tid,safe='')+'/comments',body,authorization)

    @router.post('/tickets/{tid}/rating')
    def rating(tid:str,body:dict,authorization:str|None=Header(default=None)):
        student(authorization); return call('POST','/tickets/'+quote(tid,safe='')+'/rating',body,authorization)
    def raw_file(method,path,data,auth):
        owned=client is None
        session=client or httpx.Client(timeout=15, trust_env=urlsplit(base).hostname not in ('localhost','127.0.0.1','::1'))
        try:
            r=session.request(method,base+'/api'+path,content=data,headers={'Authorization':auth})
            if r.status_code>=400:
                detail=r.json().get('detail','附件请求失败')
                raise HTTPException(r.status_code,detail={'message':detail if isinstance(detail,str) else '附件请求失败'})
            return Response(content=r.content,media_type=r.headers.get('content-type'),headers={'Content-Disposition':'attachment','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}) if method=='GET' else r.json()
        except httpx.RequestError:
            raise HTTPException(503,detail={'message':'附件传输未完成，请重试。'}) from None
        finally:
            if owned:session.close()

    @router.post('/tickets/{tid}/attachments')
    async def upload(tid:str,name:str,request:Request,authorization:str|None=Header(default=None)):
        await run_in_threadpool(student,authorization)
        data=bytearray()
        async for chunk in request.stream():
            data.extend(chunk)
            if len(data)>5*1024*1024:raise HTTPException(413,detail={'message':'单个附件不能超过5MB。'})
        return await run_in_threadpool(raw_file,'POST','/tickets/'+quote(tid,safe='')+'/attachments?name='+quote(name,safe=''),bytes(data),authorization)

    @router.get('/attachments/{aid}')
    def download(aid:str,authorization:str|None=Header(default=None)):
        student(authorization)
        return raw_file('GET','/attachments/'+quote(aid,safe=''),None,authorization)
    return router


def create_auth_router(client=None):
    router=APIRouter(prefix='/api/auth',tags=['校园助手统一登录'])
    def identity(authorization):
        if not authorization: raise HTTPException(401,detail={'message':'请先登录校园服务助手。'})
        user=business_call('GET','/me',authorization=authorization,client=client)
        if user.get('role')!='student': raise HTTPException(403,detail={'message':'此处仅支持学生账号，工作人员请使用后勤工作台。'})
        return user
    @router.post('/login')
    def login(body:Login):
        data=business_call('POST','/login',body.model_dump(),client=client)
        if data['user']['role']!='student':
            business_call('POST','/logout',{},'Bearer '+data['token'],client)
            raise HTTPException(403,detail={'message':'请使用学生账号登录校园助手。'})
        return data
    @router.get('/me')
    def me(authorization:str|None=Header(default=None)):return identity(authorization)
    @router.post('/logout')
    def logout(authorization:str|None=Header(default=None)):
        identity(authorization)
        return business_call('POST','/logout',{},authorization,client)
    @router.put('/profile')
    def profile(body:dict,authorization:str|None=Header(default=None)):
        identity(authorization)
        return business_call('PUT','/profile',body,authorization,client)
    return router
