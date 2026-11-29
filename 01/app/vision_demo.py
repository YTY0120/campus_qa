"""Photo-to-repair analysis. No vision model is configured yet, so this answers in an
explicitly labelled demo mode: the image is validated, then a preset scenario is chosen from
keywords in the file name (default: leaking tap). Swap `analyse` for a real model later."""
from fastapi import APIRouter, HTTPException, Request

MAX_BYTES = 5 * 1024 * 1024
DEMO_NOTICE = ('演示模式：尚未接入图像识别模型，以上结果为预设示例，并非对这张照片的真实分析。'
               '演示时可在文件名中包含关键词（如 水龙头/faucet、灯/light、空调/air、门锁/door、窗/window）切换示例。')

SCENARIOS = [
    (('水龙头', '漏水', 'faucet', 'tap', 'water', 'leak'), dict(
        category='给排水', part='卫生间洗手池水龙头', severity='一般（持续滴水，建议尽快处理）',
        description='宿舍卫生间洗手池水龙头关闭后仍持续滴水，疑似阀芯老化',
        tips=['报修前可先关闭洗手池下方角阀，减少漏水', '如地面积水，请注意防滑'])),
    (('灯', 'light', 'lamp', 'bulb'), dict(
        category='电气照明', part='宿舍顶灯', severity='一般',
        description='宿舍顶灯无法点亮，开关无反应，疑似灯管损坏',
        tips=['请勿自行拆卸灯具', '如伴有焦味或火花，请立即断电并联系值班人员'])),
    (('空调', 'air', 'ac', 'aircon'), dict(
        category='暖通空调', part='宿舍空调室内机', severity='一般',
        description='宿舍空调开机后不制冷，出风口只有常温风',
        tips=['可先确认遥控器模式与温度设置', '检查滤网是否积灰严重'])),
    (('门', '锁', 'door', 'lock'), dict(
        category='门窗五金', part='宿舍门锁', severity='较急（影响安全）',
        description='宿舍门锁把手松动，门无法正常锁闭',
        tips=['在修复前请妥善保管贵重物品', '如无法进出宿舍，可先联系楼宇值班室'])),
    (('窗', 'window', 'glass'), dict(
        category='门窗五金', part='宿舍窗户', severity='一般',
        description='宿舍窗户滑轨卡滞，窗扇无法正常关闭',
        tips=['请勿用力推拉，避免窗扇脱落', '雨天可临时用胶带封闭缝隙'])),
]


def analyse(name: str):
    lowered = (name or '').lower()
    for keywords, result in SCENARIOS:
        if any(k in lowered for k in keywords):
            return result
    return SCENARIOS[0][1]


router = APIRouter(prefix='/api/vision', tags=['拍照报修（演示）'])


@router.post('/repair-demo', summary='拍照识别故障（演示模式）')
async def repair_demo(request: Request, name: str = ''):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_BYTES:
            raise HTTPException(413, detail={'message': '图片不能超过5MB。'})
    blob = bytes(data)
    if not (blob.startswith(b'\x89PNG\r\n\x1a\n') or blob.startswith(b'\xff\xd8\xff')):
        raise HTTPException(415, detail={'message': '只支持 PNG 或 JPEG 图片。'})
    return dict(mode='demo', model='演示模式 · 未接入识图模型', notice=DEMO_NOTICE, result=analyse(name[:120]))
