import {authFetch} from './auth'
export type Campus = '通州校区' | '中关村校区' | '苏州校区'
export interface Source { source_key: string; title: string; url: string; source_type: string; limitations?: string | null }
export interface Evidence { qa_id: string; question: string; campus: string; issue?: string | null; sources: Source[] }
export interface WebSource { web_id: string; title: string; url: string; date?: string; site?: string; full_text?: boolean }
export interface TraceStep { key: string; label: string; duration_ms: number; detail: string }
export interface TraceCandidate { rank: number; qa_id: string; question: string; answer: string; campus: string; score: number; used: boolean }
export interface Trace { request_id: string; query: string; original_query?: string | null; history_turns?: number; context_mode?: string; campus: string; engine: string; collection: string; embedding_model: string; dimension: number; metric: string; collection_count: number; eligible_count: number; top_k: number; query_prefix: string; total_ms: number; steps: TraceStep[]; candidates: TraceCandidate[] }
export interface Answer { service_kind?: 'rooms'|'duties'|'incidents'|null; action?: 'repair' | 'map' | 'memory' | null; personal_memory?: {enabled:boolean;saved:{kind:string;content:string}[];used:{kind:string;content:string}[];sources:{question:string;campus:string;conversation_id:string;created_at:string}[]} | null; navigation?: import('./mapApi').Navigation | null; repair_mode?: 'create' | 'tickets'; campus?: Campus | null; requested_campus?: Campus | null; retrieval_query?: string | null; conversation_id?: string | null; request_id?: string | null; trace?: Trace | null; status: 'answered' | 'no_evidence' | 'needs_clarification'; answer: string; evidence: Evidence[]; web_sources?: WebSource[]; answer_source?: 'knowledge' | 'web' | null; notice: string }
export async function ask(question: string, campus: Campus, conversationId: string, requestId: string): Promise<Answer> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 145000)
  try {
    const res = await authFetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, campus, limit: 3, conversation_id: conversationId, request_id: requestId }), signal: controller.signal })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const fallback: Record<number, string> = { 422: '问题或校区不符合要求，请检查后重试。', 503: '问答服务尚未配置好，请检查后端的 DeepSeek 密钥。', 504: '回答等待超时，请稍后重试。', 409: '知识库已更新，请重启后端服务。' }
      throw new Error(data?.detail?.message || fallback[res.status] || '暂时无法获得回答，请确认后端服务已启动。')
    }
    if (!data || typeof data.answer !== 'string' || !Array.isArray(data.evidence)) throw new Error('回答格式异常，请稍后重试。')
    return data
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('回答等待超时，请稍后重试。')
    if (error instanceof TypeError) throw new Error('无法连接服务，请确认本地后端已启动。')
    throw error
  } finally { clearTimeout(timer) }
}
export function safeUrl(url: string): string | undefined {
  try { const parsed = new URL(url); return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : undefined } catch { return undefined }
}

export interface ConversationInfo { id: string; title: string; campus: Campus; turn_count: number; updated_at: string }
export interface StoredTurn { request_id: string; question: string; campus: Campus; response: Answer }
export interface Conversation extends ConversationInfo { turns: StoredTurn[] }
async function historyRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await authFetch(`/api/conversations${path}`, { ...options, signal: AbortSignal.timeout(10000) })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.detail?.message || '无法读取咨询记录，请检查服务后重试。')
  return data as T
}
export const listConversations = () => historyRequest<ConversationInfo[]>('')
export const getConversation = (id: string) => historyRequest<Conversation>(`/${encodeURIComponent(id)}`)
export const createConversation = (campus: Campus) => historyRequest<ConversationInfo>('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ campus }) })
export const deleteConversation = (id: string) => historyRequest<{deleted: boolean}>(`/${encodeURIComponent(id)}`, { method: 'DELETE' })

export async function askStream(question:string,campus:Campus,conversationId:string,requestId:string,controller:AbortController,onEvent:(event:string,data:any)=>void):Promise<Answer>{
  let timedOut=false
  const timer=setTimeout(()=>{timedOut=true;controller.abort()},145000)
  try {
    const response=await authFetch('/api/chat/stream',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,campus,conversation_id:conversationId,request_id:requestId,limit:3}),signal:controller.signal})
    if(!response.ok){const d=await response.json().catch(()=>null);throw Error(d?.detail?.message||'问答服务暂不可用，请重试。')}
    if(!response.headers.get('content-type')?.includes('text/event-stream')){const d=await response.json();if(typeof d?.answer!=='string')throw Error('回答格式异常');return d}
    if(!response.body)throw Error('浏览器无法读取回答流。')
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',result:Answer|undefined
    function consume(frame:string){const type=frame.split('\n').find(l=>l.startsWith('event:'))?.slice(6).trim();const raw=frame.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n');if(!type||!raw)return;const data=JSON.parse(raw);if(type==='error')throw Error(data.message||'回答中断');if(type==='result')result=data;onEvent(type,data)}
    try{while(true){const {value,done}=await reader.read();buffer+=decoder.decode(value,{stream:!done});buffer=buffer.replace(/\r\n/g,'\n');let i;while((i=buffer.indexOf('\n\n'))>=0){consume(buffer.slice(0,i));buffer=buffer.slice(i+2)}if(done)break}}finally{reader.releaseLock()}
    if(!result)throw Error('回答流未完整结束，请重试。')
    return result
  }catch(error){if(timedOut)throw Error('回答等待超时，请重试。');throw error}finally{clearTimeout(timer)}
}
