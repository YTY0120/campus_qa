"""Versioned schematic campus graph. Pixel weights are never exposed as metres."""
import heapq
import json
import math
import re
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

DATA_DIR = Path(__file__).resolve().parents[1] / 'data/maps'
MAP_IDS = ('tongzhou', 'zhongguancun')
CAMPUS_MAPS = {'通州校区': 'tongzhou', '中关村校区': 'zhongguancun'}

def load_map(map_id='tongzhou'):
    if map_id not in MAP_IDS:
        raise ValueError('该校区暂未提供地图路网。')
    return json.loads((DATA_DIR / f'{map_id}.json').read_text())

def catalog(map_id='tongzhou'):
    m = load_map(map_id)
    return {k: v for k, v in m.items() if k != 'edges'}

def plan_route(origin, destination, map_id='tongzhou'):
    m = load_map(map_id)
    places = {p['id']: p for p in m['places']}
    if origin not in places or destination not in places:
        raise ValueError('请选择当前地图已标注的起点和终点。')
    start, end = places[origin]['node'], places[destination]['node']
    nodes = m['nodes']
    graph = {n: [] for n in nodes}
    for e in m['edges']:
        points = [[nodes[e['from']]['x'], nodes[e['from']]['y']], *e['via'], [nodes[e['to']]['x'], nodes[e['to']]['y']]]
        weight = sum(math.dist(a, b) for a, b in zip(points, points[1:]))
        for a, b, pts in [(e['from'], e['to'], points), (e['to'], e['from'], list(reversed(points)))]:
            graph[a].append((b, weight, pts))
    queue = [(0, start, [], [start])]
    visited = set()
    while queue:
        distance, node, segments, path = heapq.heappop(queue)
        if node in visited:
            continue
        visited.add(node)
        if node == end:
            points = [p for i, seg in enumerate(segments) for p in (seg if i == 0 else seg[1:])]
            if not points:
                points = [[nodes[start]['x'], nodes[start]['y']]]
            steps = [f"从{places[origin]['name']}附近出发。"]
            steps += [f"前往{nodes[n]['label']}。" for n in path[1:]]
            if start == end:
                steps = ['起点和终点相同，无需规划路线。']
            return dict(map_id=m['id'], map_version=m['version'], campus=m['campus'], origin=places[origin], destination=places[destination], points=points, node_ids=path, steps=steps, notice=m['notice'], distance_m=None, duration_minutes=None, method='人工标注路网 · Dijkstra', verified=False)
        for nxt, weight, pts in graph[node]:
            if nxt not in visited:
                heapq.heappush(queue, (distance + weight, nxt, segments + [pts], path + [nxt]))
    raise ValueError('这两个地点之间尚未标注连通道路，暂时不能规划路线。')

class RouteRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    map_id: str = Field(default='tongzhou', max_length=40)
    origin: str = Field(min_length=1, max_length=80)
    destination: str = Field(min_length=1, max_length=80)

router = APIRouter(prefix='/api/maps', tags=['校园地图'])
@router.get('')
def get_maps():
    return [catalog(map_id) for map_id in MAP_IDS]

@router.post('/route')
def route(body: RouteRequest):
    if body.map_id not in MAP_IDS:
        raise HTTPException(404, detail=dict(message='该校区路网尚未标注，请选择通州或中关村校区。'))
    try:
        return plan_route(body.origin, body.destination, body.map_id)
    except ValueError as e:
        raise HTTPException(422, detail=dict(message=str(e))) from None

def map_intent(question, campus, turns):
    """Conservative local place matching; only consecutive map turns carry endpoints."""
    route_request = re.search(r'怎么走|怎么去|如何去|如何走|问路|路线|导航|地图|带我去|从.+到', question)
    where = re.search(r'在哪|(?:去|到)哪', question)
    # A counter or card-service enquiry needs the service guide, even after a map turn.
    if where and not route_request and re.search(r'补办|补卡|办卡|挂失|解挂|充值|校园卡服务|饭卡服务|窗口|柜台|热线|自助机', question):
        return None
    last_navigation = turns[-1]['response'].get('navigation') if turns and turns[-1]['response'].get('action') == 'map' else None
    previous = last_navigation if turns and turns[-1]['campus'] == campus else None
    map_id = CAMPUS_MAPS.get(campus)
    m = load_map(map_id) if map_id else None
    all_aliases = [a for p in m['places'] for a in [p['name'], *p['aliases']]] if m else []
    intent = bool(route_request or re.search(r'在哪|去哪里|到.+去', question))
    intent = intent or bool(m and sum(any(a in question for a in [p['name'], *p['aliases']]) for p in m['places']) >= 2 and re.search(r'从|去|到', question))
    followup = bool(last_navigation and re.search(r'那|换|改|出发|去|到|从|呢|起点|终点|我在', question)) or bool(previous and question.strip('？?。！! ') in all_aliases)
    if not intent and not followup:
        return None
    if m is None:
        return dict(answer='目前提供通州与中关村校区的地图，苏州校区尚未提供路网。请明确要查询的校区。', navigation=None, status='needs_clarification')
    available = '、'.join(p['name'] for p in m['places'])
    found = []
    for p in m['places']:
        aliases = sorted([p['name'], *p['aliases']], key=len, reverse=True)
        matches = [(match.start(), match.end(), p) for alias in aliases for match in re.finditer(re.escape(alias), question)]
        if matches:
            found.append(min(matches, key=lambda x: (x[0], -x[1])))
    found.sort(key=lambda x:x[0])
    # Do not silently replace an unknown explicit endpoint by the remembered one.
    origin = destination = None
    unknown = False
    explicit_pair = re.search(r'从(.+?)(?:到|去|前往)(.+)', question)
    if not explicit_pair:
        explicit_pair = re.match(r'(.+?)(?:怎么去|怎么到|到)(.+)', question)
    if re.search(r'不是|不要|不去|不在|途经|经过', question):
        unknown = True
    elif explicit_pair:
        def match_part(part):
            hits = [p for p in m['places'] if any(a in part for a in [p['name'], *p['aliases']])]
            return hits[0]['id'] if len(hits) == 1 else None
        origin, destination = match_part(explicit_pair[1]), match_part(explicit_pair[2])
        unknown = not (origin and destination)
    elif len(found) >= 2:
        if re.search(r'从|我在|起点', question[found[0][1]:found[1][0]]):
            destination, origin = found[0][2]['id'], found[1][2]['id']
        else:
            origin, destination = found[0][2]['id'], found[1][2]['id']
        if len(found) > 2:
            unknown = True
    elif len(found) == 1:
        pos, end, p = found[0]
        is_origin = bool(re.search(r'(?:从|起点(?:是|为)?|我在)\s*$', question[:pos])) or bool(re.search(r'出发', question[end:]))
        if previous and previous.get('destination') and not previous.get('origin') and question.strip('？?。！! ') in all_aliases:
            origin, destination = p['id'], previous['destination']
        elif is_origin and re.search(r'去|到|前往', question[:pos]):
            unknown = True
        elif is_origin:
            origin = p['id']
            destination = previous.get('destination') if previous else None
            if re.search(r'到|去|终点', question[end:]):
                destination = None
        else:
            destination = p['id']
            origin = previous.get('origin') if previous else None
            if re.search(r'(?:从|起点(?:是|为)?|我在)\s*$', question[:pos]):
                origin = None
    else:
        unknown = True
    if unknown:
        origin = destination = None
        text = f'{campus}目前可识别{available}。请明确起点与终点；暂不支持途经点。'
    elif not destination:
        text = f'你想去哪里？{campus}目前可选择{available}。'
    elif not origin:
        text = f"你想前往{next(p['name'] for p in m['places'] if p['id']==destination)}，现在从哪里出发？也可以在校园地图中选择起点。"
    else:
        route_result = plan_route(origin, destination, map_id)
        text = f"已标出从{route_result['origin']['name']}到{route_result['destination']['name']}的示意路线。" + ' → '.join(m['nodes'][n]['label'] for n in route_result['node_ids']) + '。建筑终点为邻近路段，请结合现场标识确认入口。'
        return dict(answer=text, navigation=dict(map_id=map_id, origin=origin, destination=destination, route=route_result), status='answered')
    if unknown and '地图' in question and not found:
        text = f'已显示{campus}地图。可选择{available}作为起点和终点，也可以在地图页手动选择。'
    return dict(answer=text, navigation=dict(map_id=map_id, origin=origin, destination=destination, route=None), status='needs_clarification')
