# 人大校园服务系统

面向学生和后勤工作人员的课程项目。学生用电脑或手机打开同一个网页，查询校园服务、提交工单、补充材料、跟踪进度并评价。工作人员按部门受理、安排处理、提交结果，可进一步查看服务统计和审核知识条目。

本下载包适合上传 GitHub。学生端使用 WOFF2 字体。通州地图 PDF 的嵌入底图经过 JPEG 重新压缩，保留 7759 × 5205 像素；两校区网页的显示用地图与原版相同。

## 快速体验

| 想试什么 | 入口 | 数据保存在 |
| --- | --- | --- |
| 直接看看学生端、工作台和数据看板 | 下载后用浏览器打开根目录的 `campus_preview.html` | 当前浏览器，附有模拟工单 |
| 和同学跨设备试办同一张工单 | [打开在线试用网页](https://ruc-campus-services-preview.humble-kite-5391.chatgpt.site/)，进入「联机试办」并分享角色邀请链接 | 对应试办小组的服务端数据库 |
| 运行带登录和部门权限的完整程序 | Windows 双击 `start_demo.bat`，macOS 或 Linux 使用下方命令 | 启动服务的电脑，两端共享本地业务记录 |

## 运行完整程序

建议安装 Python 3.12。项目已附带构建好的学生网页和工作人员数据看板，首次启动需要联网安装 Python 依赖。默认演示模式可直接使用包内知识和地图，无需模型密钥。

Windows 解压后双击 **start_demo.bat**，保持命令窗口打开。macOS 或 Linux 在项目根目录运行以下命令。

```bash
python3.12 -m venv .venv-demo
.venv-demo/bin/python -m pip install -r requirements-demo.txt
.venv-demo/bin/python run_demo.py
```

| 入口 | 测试账号 | 初始密码 |
| --- | --- | --- |
| [学生端](http://127.0.0.1:8000/) | `student01`（通州）、`student02`（中关村） | `Demo123!` |
| [工作人员端](http://127.0.0.1:8010/) | `staff01`（维修服务）、`staff02`（校园卡服务） | `Demo123!` |

首次演示可以用 `student01` 提交一张设施报修单，在另一个窗口用 `staff01` 受理并提交处理结果，再切回学生端确认。用同一局域网的手机参与时，按 [启动与演示指南](START_HERE.md) 指定电脑的局域网地址。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `app/`、`logistics/` | 学生服务和后勤工作台的 Python 后端、权限、工单与 SQLite 存储 |
| `frontend/` | 学生端 Vue 源码、工作人员统计界面源码及学生端预构建页面 |
| `logistics/static/` | 后勤工作台页面和预构建的分析组件 |
| `web-experience/` | 在线试用版 Vue 源码、联机试办 Worker、数据库结构、迁移和测试 |
| `campus_preview.html` | 可直接打开的单文件离线体验版，含模拟工单与交互看板 |
| `data/`、`scripts/`、`tests/` | 两校区地图、知识快照、构建与运行脚本、自动化测试 |

## 开发与资料

- 分角色演示、手机联机与故障排查见 [启动指南](START_HERE.md)。账号和数据隔离见 [账号说明](ACCOUNT_GUIDE.md)。
- 本地模型检索、DeepSeek 配置与项目开发记录见 [开发说明](DEVELOPMENT.md)。在线试用版的构建、离线导出和数据库绑定见 [试用版说明](web-experience/README.md)。
- 测试覆盖问答、权限、工单、知识审核和工作人员统计等模块。前端测试入口、浏览器依赖和服务端口见 [前端测试说明](frontend/TESTING.md)。账号、工单和附件等运行数据由 Git 默认忽略。
- 原项目的校徽素材限课程演示，对外公开发布前需移除或取得授权。素材说明见 [开发说明](DEVELOPMENT.md)，字体许可见 [OFL 文件](frontend/public/licenses/noto-serif-sc-OFL.txt)。
