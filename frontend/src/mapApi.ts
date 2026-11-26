import {authFetch} from './auth'
export interface MapPlace {id:string;name:string;aliases:string[];node:string;kind:string}
export interface CampusMapData {id:string;campus:string;title:string;width:number;height:number;image:string;source_title:string;source_date:string;version:string;notice:string;places:MapPlace[];nodes:Record<string,{x:number;y:number;label:string}>}
export interface MapRoute {map_id:string;map_version:string;campus:string;origin:MapPlace;destination:MapPlace;points:number[][];node_ids:string[];steps:string[];notice:string;method:string;verified:boolean;distance_m:null;duration_minutes:null}
export interface Navigation {map_id:string;origin:string|null;destination:string|null;route:MapRoute|null}
async function request<T>(path:string,body?:object):Promise<T>{const r=await authFetch('/api/maps'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});const d=await r.json();if(!r.ok)throw Error(d?.detail?.message||'地图服务暂不可用，请重试。');return d}
export const getMaps=()=>request<CampusMapData[]>('')
export const getMapRoute=(origin:string,destination:string,map_id='tongzhou')=>request<MapRoute>('/route',{map_id,origin,destination})
