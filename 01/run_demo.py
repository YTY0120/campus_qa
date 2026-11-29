"""Start both local services. Usage: python run_demo.py [--lan YOUR_LAN_IP]."""
import argparse
import ipaddress
import os
from pathlib import Path
import socket
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description='启动校园服务课程演示系统')
    parser.add_argument('--lan', type=ipaddress.IPv4Address, help='本机的局域网 IPv4 地址，同一网络的手机可访问')
    args = parser.parse_args()
    address = str(args.lan or '127.0.0.1')
    host = '0.0.0.0' if args.lan else '127.0.0.1'
    children = []
    env = dict(os.environ, CAMPUS_STAFF_ORIGIN='http://'+address+':8010', LOGISTICS_URL='http://127.0.0.1:8010')
    try:
        for port in (8000,8010):
            with socket.socket() as probe:
                probe.bind((host,port))
        if not (ROOT/'frontend'/'dist'/'index.html').is_file():
            raise SystemExit('请先在 frontend 目录执行 pnpm install 与 pnpm run build。')
        for module,port in [('logistics.main:app',8010),('app.presentation:app',8000)]:
            children.append(subprocess.Popen([sys.executable,'-m','uvicorn',module,'--host',host,'--port',str(port)],cwd=ROOT,env=env))
        print(f'学生端 http://{address}:8000  |  工作人员端 http://{address}:8010\nCtrl+C 结束。',flush=True)
        while all(child.poll() is None for child in children):
            time.sleep(.5)
        return next((child.returncode for child in children if child.returncode), 0)
    except KeyboardInterrupt:
        return 0
    except OSError as exc:
        print('请检查本机地址与端口 8000、8010 是否可用。',exc,file=sys.stderr)
        return 1
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
        for child in children:
            try: child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


if __name__ == '__main__':
    sys.exit(main())
