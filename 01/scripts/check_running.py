"""Exit 0: verified existing service, 1: port free, 2: occupied/unverified."""
import argparse
import json
import socket
import urllib.request
from urllib.error import URLError


def check(kind):
    port={'logistics':8010,'frontend':5173,'preview':4173,'backend':8000}[kind]
    base=f'http://127.0.0.1:{port}'
    try:
        with socket.create_connection(('127.0.0.1',port),timeout=2):
            pass
    except ConnectionRefusedError:
        return 1
    except OSError:
        print(f'无法确认端口 {port} 的状态，请检查本机网络或权限。')
        return 2
    try:
        path='/api/health' if kind in ('backend','logistics') else '/'
        with urllib.request.urlopen(base+path,timeout=4) as response:
            content=response.read(100000).decode('utf-8')
        if kind=='logistics':
            data=json.loads(content)
            matches=data.get('system')=='校园后勤工单系统' and data.get('demo') is True
        elif kind=='backend':
            data=json.loads(content)
            matches=data.get('retriever_ready') is True and 'deepseek_configured' in data
        else:
            matches='<title>校园服务咨询</title>' in content
        if matches:
            print(f'本项目服务已在运行，无需重复启动。请打开：{base}/')
            print('如需加载后端代码改动，请在原运行终端按 Ctrl+C 停止后再启动。')
            return 0
    except (URLError,OSError,ValueError,AttributeError):
        pass
    print(f'端口 {port} 已占用，但未确认是正常运行的本项目服务。')
    print(f'请运行 lsof -nP -iTCP:{port} -sTCP:LISTEN 查看占用者；本脚本不会停止或替换其他程序。')
    return 2


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('kind',choices=['logistics','frontend','preview','backend'])
    raise SystemExit(check(parser.parse_args().kind))
