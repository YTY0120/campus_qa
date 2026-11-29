# 前端检查

在仓库根目录执行以下命令，可单独检查校区地点匹配和值班时间计算。该脚本需要 Node.js 22.18 或更高版本，运行时无需安装浏览器或启动服务。

```sh
node frontend/check-campus-services.mjs
```

## 可选的浏览器检查

`frontend/check-*.mjs` 中的浏览器脚本使用 Playwright。先在 `frontend/` 目录运行 `pnpm install --frozen-lockfile` 安装前端依赖，再在仓库根目录执行下面两条命令。Playwright 单独安装在 `frontend/.browser-tests`，对应的 Chromium 由 Playwright 下载。

```sh
npm install --prefix frontend/.browser-tests --no-save --package-lock=false playwright
node frontend/.browser-tests/node_modules/playwright/cli.js install chromium
```

也可设置 `CAMPUS_CHROME_PATH`，指向已安装的 Chromium 或 Chrome 可执行文件，并跳过第二条命令。截图和检查结果写入 `frontend/.browser-tests/results/`。地图脚本优先使用仓库的 `.venv`，也可设置 `CAMPUS_PYTHON`，指定已安装项目依赖的 Python 可执行文件。

### 运行地图页面示例

在第一个终端运行开发服务器，在第二个终端执行检查，两者的起始目录都是仓库根目录。

```sh
sh scripts/start_frontend.sh dev
```

```sh
node frontend/check-amap.mjs
```

地图脚本访问本机 5173 端口，并通过 Python 读取仓库中的地图数据。浏览器里的账号和接口响应使用脚本内附的样例。

### 运行历史界面回归脚本

各脚本保留原来的页面选择器和接口样例，适用于相应版本的界面。可根据脚本选择以下地址启动前端。

| 脚本 | 前端服务 | 其他条件 |
| --- | --- | --- |
| `check-ui.mjs`、`check-trace.mjs` | 4173 | 脚本内设有接口样例 |
| `check-memory.mjs`、`check-campus.mjs` | 4174 | 临时问答接口 8001 |
| `check-account.mjs`、`check-agent.mjs`、`check-logistics.mjs`、`check-map*.mjs`、`check-personal-memory.mjs`、`check-workbench.mjs` | 4174 | 临时问答接口 8002 和临时后勤接口 8011 |
| `check-demo-prompts.mjs`、`check-stream.mjs`、`check-tickets-page.mjs` | 4174 | 脚本内设有接口样例 |
| `check-lan.mjs` | 环境变量 `LAN_URL` | 可访问后端的局域网 HTTP 开发服务器，使用演示学生账号 |

构建和预览端口 4174 的命令如下。使用 4173 时将最后一个参数换成 4173。

```sh
sh scripts/start_frontend.sh build
sh scripts/start_frontend.sh preview --port 4174
```

涉及临时后端的脚本需先在项目 Python 环境安装相应依赖。按表中所需端口，在独立终端运行以下对应命令。各测试服务的数据保存在各自的临时目录，重启即可重置。

```sh
python tests/serve_memory_ui.py
python tests/serve_logistics_e2e.py business
python tests/serve_logistics_e2e.py assistant
```
