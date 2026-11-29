# 知识库、模型与系统开发记录

本文件保留项目各开发阶段的技术说明。当前系统入口、账号和完整工单流程见 [启动与演示指南](START_HERE.md)。以下模型配置适用于希望开发或运行完整检索问答服务的同学。

## 第一步：准备试用知识（已实现）

发布包已经附带处理好的知识快照。仅当手中有原始 SQLite 并准备重新筛选时，才需执行本步骤。数据准备脚本仅依赖 Python 标准库。

在本目录运行：

```bash
python3 scripts/prepare_knowledge.py --db /path/to/source.sqlite
```

将示例路径替换为自己的源数据库。脚本以只读方式打开，使用 `--output` 可以指定输出目录。

输出文件：

- `data/prepared/knowledge_trial.jsonl`：按现有标签筛选的试用问答，一行一条。
- `data/prepared/excluded.jsonl`：未入库条目及排除原因，便于后续复核。
- `data/prepared/manifest.json`：源文件摘要、数量、映射规则和使用限制。

选入条件同时满足：使用策略为“可据官方资料试用，保留时效提示”；状态为
“官方资料已核对”；问答非空；关联网络来源存在，来源类型标为学校官方且使用 HTTPS。
这是遵循源库标签的试用筛选，不构成重新联网核验或业务审核。

“双校区”暂按中关村、通州映射，正式使用前需核对源资料；未知校区不代表全校适用。
不从发布日期、核查日期推算生效或失效日期。所有条目保留 trial 状态和时效提示要求。
Qdrant point ID 使用稳定 UUID，业务 qa_id 单独保留。正文摘要供更新检测，不替代正式版本号。

## 第二步：建立本地向量索引

发布包包含 38 条试用知识。要使用向量检索，请在独立的 Python 3.12 环境中安装依赖并构建本地索引。首次下载模型需要联网，完成后查询使用本地模型缓存。

在本目录执行（无需 Docker 或模型 API 密钥）：

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install --cache-dir data/pip-cache -r requirements.txt
.venv/bin/python scripts/build_index.py
.venv/bin/python scripts/search_knowledge.py "饭卡丢了怎么办？" --campus 通州校区
```

若默认镜像无法连接，可在安装命令中添加 `--index-url https://pypi.org/simple`。
首次建库会下载 `BAAI/bge-small-zh-v1.5`，需要能够访问模型托管服务。
模型缓存在 `data/models`；Qdrant 数据保存在 `data/qdrant`；当前索引信息位于
`data/active_index.json`。路径相对于项目固定，不受终端所在位置影响。

- `scripts/rag_common.py`：共用路径、模型及校区配置。
- `scripts/build_index.py`：知识向量化、写入本地集合，核对记录数量，记录实际模型版本。
- `scripts/search_knowledge.py`：按校区过滤，输出候选问题、答案、分数、来源及限制。

知识文件改变后需重新建库。不同知识快照和模型版本使用独立集合，不删除旧集合；
仅在建库成功后切换当前索引。查询会检查知识文件是否与索引一致。
本地模式仅允许单进程持有目录，建库和查询请依次执行。
当前只显示检索候选，没有自动判定回答可信度，不会生成新答案。
先用饭卡挂失、充值等问题人工检查结果，再用范围外问题检查误召回。

后续工作：

1. 建立独立 Python 虚拟环境，安装 Qdrant 客户端与向量模型依赖。
2. 下载并固定中文向量模型；对试用知识生成向量。
3. 使用 Qdrant 本地持久化模式，建立独立 trial collection。
4. 为校区等过滤字段建立索引，存入向量与问答、来源标识。
5. 用人工编写的问题检查召回结果，再接语言模型。

是否已建立索引以成功运行提示和 `data/active_index.json` 为准。此阶段不调用语言模型。

## 第三步：接入 DeepSeek

使用官方 `https://api.deepseek.com/chat/completions`，默认模型以 `scripts/deepseek_client.py` 为准（当前 `deepseek-v4-pro`）。
文档：https://api-docs.deepseek.com/ 。现有 httpx 依赖直接发送请求，不需要安装 OpenAI SDK。

后端和命令行问答程序会自动读取项目根目录的 `.env`。使用模型服务时，可将项目根目录的 `.env.example` 复制为 `.env`，填入自己的密钥并重启后端。Git 会忽略 `.env`。

如需更换密钥，可在本地编辑 `.env` 中的 `DEEPSEEK_API_KEY`。显式导出的环境变量优先于 `.env`。以下终端配置方式仍可作为临时覆盖：

```zsh
read -s "DEEPSEEK_API_KEY?请输入 DeepSeek API Key："
echo
export DEEPSEEK_API_KEY
.venv/bin/python scripts/ask.py "饭卡丢了怎么办？" --campus 通州校区
```

API Key 在 https://platform.deepseek.com/ 创建，API 账户需具备可用额度。
上述临时终端覆盖只对当前终端及其子进程生效；`.env` 文件配置可供每次启动自动读取。不要把真实密钥提交到 Git。
该方式运行时使用本地向量检索，只向 DeepSeek 提交问题、校区和候选片段及相关限制，
不上传全部 SQLite 或模型文件。每次正式运行会发起一次计费 API 请求，无自动重试。

如需指定其他官方可用模型：

```zsh
export DEEPSEEK_MODEL="deepseek-flash"
```

没有密钥时可先检查请求内容（不调用 API，不计费）：

```bash
.venv/bin/python scripts/ask.py "饭卡丢了怎么办？" --campus 通州校区 --dry-run
```

新增程序：

- `retrieval.py`：供问答程序复用的本地检索函数。
- `deepseek_client.py`：组装提示词、发送请求、校验响应与知识引用 ID，处理错误。
- `ask.py`：命令行入口，检索后调用 DeepSeek，展示答案和模型声明引用的知识来源。
- `tests/test_deepseek.py`：用模拟 HTTP 响应检查正常返回、无效引用、截断、鉴权等分支，不使用真实密钥。

命令行保持单轮问答；网页端现已支持会话保存和多轮追问，详见下方“多轮对话与本地记忆”。尚未开发完整的范围外识别。
模型声明的引用通过 ID 校验，但这不能证明每句话都得到资料支持；试用阶段需人工检查。
源数据时效和来源限制始终保留，模型不得补写资料中缺失的业务事实。

## 第四步：本地 FastAPI 接口

在已经设置 `DEEPSEEK_API_KEY` 的 VS Code 终端，进入 campus_qa 后运行：

```bash
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1
```

等到出现 `Application startup complete`，打开 http://127.0.0.1:8000/docs 。
展开 `POST /api/chat`，点击 Try it out，填写下面 JSON，再点击 Execute：

```json
{
  "question": "饭卡丢了怎么办？",
  "campus": "通州校区",
  "limit": 3
}
```

每次 Execute 会实际调用 DeepSeek，按 API 账户计费（无适用候选时不调用）。
响应包含 status、answer、evidence 和 notice。evidence 包含模型实际声明采用的
问答 ID、校区、备注和来源，未使用的检索候选不作为正式依据展示。
`no_evidence` 表示无适用知识或模型未声明依据，并非完整的范围外识别功能。

`GET /api/health` 检查本地资源是否加载和密钥是否配置，不发起模型请求；
ready 不代表已验证远端密钥、余额或模型可用性。密钥不放进请求 JSON，也不返回前端。
API Key 默认从项目 `.env` 读取；如果返回 missing_api_key，检查本地文件配置后重启。

返回状态：422 输入错误；503 未配置密钥；409 知识或索引变化；
502 模型连接/响应异常；504 模型调用超时。错误说明位于 detail 的 code 和 message 中。

模型和 Qdrant 在启动时加载一次，关闭服务时释放。同步请求在线程池中执行，
本地编码和 Qdrant 查询加锁，模型网络请求不占用该锁。
本地 Qdrant 只允许一个进程持有数据目录，先使用单 worker，不启用 reload；
服务运行期间不要同时运行 ask.py、search_knowledge.py 或 build_index.py。
更新知识时先按 Ctrl+C 停止服务，再准备数据、建库、重启。

新增 `app/main.py`：请求/响应定义、生命周期、健康检查和单轮问答接口。
`tests/test_api.py`：模拟资源和模型的接口测试，不使用真实密钥、不计费。
网页前端、历史记录和多轮追问现已实现，见后续章节。目前仍为本地原型，未公开部署。

## 第五步：Vue 校园服务咨询界面

前端位于 `frontend/`，面向一般校园服务咨询；现有知识仍主要覆盖餐食与校园卡。
品牌色参考人大官网的“人大红与黑灰白搭配”说明；页面使用自定义红色值，不代表官方VIS精确色值。
主题视觉（2026-11）：侧栏与登录页使用人大红，标题字体为本地打包的思源宋体（`@fontsource/noto-serif-sc`），装饰元素为自绘玉兰花枝（`MagnoliaArt.vue`）与 Canvas 飘落银杏叶（`FallingLeaves.vue`，减少动画偏好下静止）。样式集中在 `src/theme.css`，叠加于 `style.css` 之上。
校徽 `public/brand/ruc-emblem.svg` 取自英文维基百科（标注为 Fair use，非开放授权），仅用于本课程演示；页面保留“课程演示系统”标注，不代表学校官方产品，对外发布前需移除或取得授权。没有外部照片、在线字体或追踪脚本。

1. 在配置好 DeepSeek 密钥的终端启动现有 FastAPI（端口8000）。
2. 新开终端，从项目根目录安装前端依赖并启动开发服务。

```bash
(cd frontend && pnpm install --frozen-lockfile)
sh scripts/start_frontend.sh
```

打开 http://127.0.0.1:5173/ 。前端通过 Vite 的 `/api` 代理访问本机8000端口，
无需改后端CORS配置；密钥始终在后端。启动脚本需要本机安装 Node.js 和对应的包管理器。

构建与生产预览：

```bash
sh scripts/start_frontend.sh build
sh scripts/start_frontend.sh preview
```

预览位于 http://127.0.0.1:4173/ ，同样代理本机后端。此预览只在本机运行，并非公网部署。
在其他机器上需安装 Node.js 22+，在frontend中使用pnpm安装锁定依赖。

主要前端文件：

- `src/App.vue`：校区选择、问题输入、最近咨询、答案、来源展开、加载和重试。
- `src/api.ts`：请求后端、超时与错误处理；不包含API密钥。
- `src/style.css`：人大风格红白配色、中文排版、桌面与手机布局。
- `src/components/AppIcon.vue`：统一线性SVG操作图标。
- `vite.config.ts`：本地端口与后端代理。
- `check-ui.mjs`：开发时使用的浏览器交互检查，生成响应采用模拟数据，不消耗模型额度；使用当前机器已有Playwright和Chrome。

最近咨询保存在本机 SQLite 中，可刷新恢复、切换和删除。同一咨询可结合最近六轮同校区对话理解追问，详见下节。


## 检索过程展示

每条新回答下新增默认折叠的“检索过程”，与“回答依据”分别展示：

- 向量化、条件计数、Qdrant查询、模型调用及校验的实际服务端耗时。
- 当前集合知识量、符合校区与trial状态的条目数、返回候选数、模型声明引用数。
- 候选问题、余弦相似度原始值、是否声明引用、原知识答案与ID。
- 实际向量模型、维度、集合名、召回上限和请求标识。

时间线与评分动画是结果返回后的“过程回顾”，不是实时事件流。
余弦分数不是正确率；模型声明引用及ID校验也不代表完成逐句事实核验。
筛选阶段显示的是数据库条件计数的耗时，不声称是Qdrant内部索引算法的独立耗时。
总耗时包含本地等待和处理开销，不包含浏览器传输，可能与阶段和不同。
本地Qdrant为精确向量检索；没有新增重排、混合检索、SQL查询或模型思维链展示。
条件只包含校区与trial状态，不宣称已完成有效期过滤。

后端新增 `trace` 响应字段；原客户端可继续使用原有字段，旧响应没有trace时前端不显示此区。
更新后必须停止并重启FastAPI；仅刷新前端不能让旧后端返回trace。
前端组件：`frontend/src/components/RetrievalTrace.vue`。
测试：`tests/test_retrieval_trace.py` 用内存Qdrant验证实际筛选与评分；
`tests/test_api.py` 验证候选与引用关联；`frontend/check-trace.mjs` 使用界面测试响应检查样式、交互和减少动画偏好，不计费。


## 多轮对话与本地记忆

网页端现在使用真正的后端会话：先创建 `conversation_id`，每轮携带独立的 `request_id`。
已完成问答原子保存到 `data/conversations.sqlite`，包含问题、校区、回答、依据和检索快照；
该库与原始知识 SQLite、Qdrant 分开，已加入 Git 忽略，文件权限600。
浏览器只保存当前会话ID，刷新后从后端恢复。页面更新前的临时咨询无法自动补存。

追问流程：读取最近最多6轮、合计最多12000字符的连续同校区历史，让DeepSeek补全独立检索问题，
然后使用该问题进行本轮Qdrant检索和有依据的生成。助手历史只帮助消解指代，不作为业务事实来源。
第一轮无需改写；后续同校区请求会额外调用一次DeepSeek，增加耗时和API费用。
不是长期个人偏好记忆，也没有对旧对话做摘要或向量入库。每段咨询最多200个已完成回合。
问题明确提及一个校区时，优先使用该校区，而非页面默认选择。跨校区追问可承接最近的问题主题（补全后的检索问题），但不传递其他校区的历史答案，全部业务事实重新从目标校区检索；新咨询完全隔离。提及多个校区时先澄清，不静默任选一个。
检索面板新增“结合前文理解问题”耗时、历史轮数与补全后的检索问题。
上下文补全可能理解不准，遇到歧义请重新说明事项；没有承诺每次追问都能正确理解。

接口：
- `POST /api/conversations`：传入campus，新建会话。
- `GET /api/conversations`：按更新时间列出本机保存的会话。
- `GET /api/conversations/{id}`：读取已保存回合及回答。
- `DELETE /api/conversations/{id}`：删除会话及其回合。
- `POST /api/chat`：原有question/campus/limit之外，网页传conversation_id与request_id。
  同一个request_id重试直接返回已有结果，避免重复生成和重复存储；失败回合不写入。
  同一会话的并发回答或删除返回409，避免上下文错序。不传会话ID时保留旧客户端的独立单轮行为。

本节描述早期会话原型。当前运行版本已经按登录账号隔离会话，详见 [账号说明](ACCOUNT_GUIDE.md)。
向多人开放前需要另外实现身份认证及会话访问权限，不能直接作为多用户聊天服务部署。

新增核心文件：`app/conversations.py`（SQLite持久化与上下文选取），
`tests/test_conversations.py`（持久化、隔离、校区、重试、并发测试）。
`frontend/check-memory.mjs`配合`tests/serve_memory_ui.py`可验证真实临时SQLite及浏览器交互，
模型和检索使用测试替身，不触发付费API，也不写项目的正式会话库。

更新后重启后端、刷新前端即可，不需要安装新依赖或重建知识向量索引。


### 跨校区追问修复

“饭卡刷不了联系哪个IT电话？”后追问“中关村呢”，后端先解析明确校区，再以新校区补全问题、过滤知识并生成答案。
响应包含实际campus、requested_campus和retrieval_query；前端同步选择器及本轮校区标注，历史保存实际检索校区。
跨校区仅提供历史问题主题，不提供原校区回答/电话。补全结果若擅自换回其他校区则不继续检索。
同一request_id的重试仍按原请求校区校验，避免显式校区覆盖破坏去重。
检索轨迹context_mode=topic_transfer标记跨校区话题承接。


## 第六步：独立后勤系统与报修对接（已实现首个办理闭环）

保留现有问答、记忆、跨校区、检索轨迹与演示按钮。新增独立8010后勤系统，详见 [后勤系统运行与演示说明](logistics/README.md)。
单独运行 `zsh scripts/start_logistics.sh`，然后重启原8000后端并刷新5173页面。
智能体提“宿舍水龙头漏水，帮我报修”，以student01登录办事组件；独立后勤工作台以staff01登录处理。统一虚拟密码Demo123!。
创建工单需要确认，后勤受理、安排处理、提交结果后由学生确认解决。工单详情链接、业务数据和状态来自独立HTTP服务。
首阶段使用明确报修意图路由和核对表单；第二阶段已增加报修卡中的自然语言字段收集、更正与确认、工单对话操作和附件，通知仍待后续。后续版本已接入统一登录，当前账号与数据归属见 [账号说明](ACCOUNT_GUIDE.md)。

普通问答现通过 `/api/chat/stream` 接收SSE内容与实际状态，可停止接收。完整校验后才显示依据并保存；详见 logistics/README.md 的第二阶段说明。


## 第七步：人大官网联网检索兜底

本地知识库没有给出依据（无候选，或模型声明未引用任何知识）时，后端会：

1. 让 DeepSeek 从问题中提取 1–3 组短关键词（不含个人信息）；
2. 调用人大官网站内搜索接口 `https://www.ruc.edu.cn/open-proxy/search/v1/contents`（无需密钥），按官网搜索页的规则还原文章链接；
3. 只读取 https 的 `ruc.edu.cn` 页面（含新闻网），单页 6 秒超时、1.5 MB 上限，正文截取关键词附近约 2400 字，读取失败时退回搜索摘要；
4. 让 DeepSeek 只根据这些页面作答，并返回所用页面的 `web_id`，后端校验引用必须来自本次取回的页面。

响应新增 `answer_source`（`knowledge` / `web`）和 `web_sources`（标题、链接、日期、来源站点）；前端显示“来自人大官网联网检索 · 未经人工审核”标签和官网页面来源，检索过程中列出关键词、命中数和各步耗时。
联网任一环节失败或没有可用页面时，保留原本的本地答复，不会让问答报错。每次兜底会额外调用两次 DeepSeek，约增加 5–10 秒。

- 实现：`app/web_search.py`（搜索、链接规则、域名白名单、正文提取），`scripts/deepseek_client.py` 中的 `web_keywords` / `generate_web`，`app/main.py` 中的 `official_site_fallback`。
- 关闭：启动后端前设置环境变量 `WEB_SEARCH_FALLBACK=0`。测试中 `create_app()` 默认不启用，不访问真实网络。
- 测试：`tests/test_web_search.py`（模拟网络与模型，不计费）。
- 限制：官网搜索接口并非公开文档化的 API，页面结构或接口变化会导致兜底失效；搜索结果多为新闻稿，可能过时，回答会提示页面年份；未经人工审核，不等同于知识库答案。


## 第八步：演示亮点（实时联动、门户首页、知识审核入库、语音与拍照）

**门户式首页**（登录后默认进入，侧栏“首页”）：按时段问候与待办摘要（待确认、处理中、待评价），红框“问 AI”输入框（支持语音、拍照入口），热门问题，统计卡片，常用服务卡片，工单动态（带进度条）与最近咨询。`frontend/src/components/HomePage.vue`。

**报修双屏实时联动**：学生端每 3 秒同步一次本人工单（标签页隐藏时暂停），后勤状态变化时右上角弹出通知（受理、开始处理、待确认、完成），侧栏“我的工单”出现红点，工单列表与详情显示五段进度条，办理详情栏同步更新；点击通知直达该工单。后勤工作台同样每 3 秒同步，收到新工单、学生确认或评价时顶部提示（填写中不刷新，避免丢失输入）。`frontend/src/ticketFeed.ts`、`TicketProgress.vue`、`ToastStack.vue`、`logistics/static/live.js`。

**服务评价**：学生确认解决后可给 1–5 星和评语，每张工单仅一次；后勤详情显示评价。接口 `POST /api/tickets/{id}/rating`（后勤 8010）与网关 `POST /api/logistics/tickets/{id}/rating`。

**后勤工作台改进**：处理结果不足 5 字、未填负责人员时在按钮下方直接提示，通知栏固定在顶部。

**知识库自我成长**：联网兜底得到的回答自动进入“待审核”（同一问题合并计数）。后勤工作台新增“知识审核”标签（工作人员账号），可修改问题与答案、选择适用校区后“审核通过，加入知识库”，或驳回、撤回。入库条目使用与主索引相同的向量模型单独编码，检索时与 Qdrant 候选合并（相似度 ≥ 0.55），回答依据标注“人大官网公开页面 · 人工审核入库”及页面日期；原始知识文件与主索引不变。`app/knowledge_review.py`，数据库 `data/knowledge_review.sqlite`，接口 `/api/knowledge/review*`（仅工作人员，问答后端对 8010 来源开放 CORS）。

**语音提问**：输入框与首页的麦克风按钮，使用浏览器自带语音识别（zh-CN）。Chrome 的识别服务在部分网络下不可用，可用 Edge；浏览器不支持时按钮自动隐藏。

**拍照报修（演示模式）**：选择或拍摄 PNG/JPEG 照片后显示识别结果（故障类型、部位、紧急程度、建议描述），可一键“用这段描述发起报修”进入正常报修流程。**尚未接入图像识别模型**，结果为按文件名关键词选择的预设示例（水龙头/faucet、灯/light、空调/air、门锁/door、窗/window，默认水龙头），界面明确标注“演示模式”。接入真实模型时只需替换 `app/vision_demo.py` 的 `analyse`。

测试：`tests/test_demo_features.py`（评价规则、审核入库闭环与校区范围、拍照接口校验）。

### 推荐演示脚本（约 5 分钟）
1. 登录 student01 → 首页问候与待办。
2. 问“饭卡丢了怎么办？” → 展开回答依据与检索过程；追问“中关村呢”。
3. 问“介绍一下人大图灵班” → 联网检索官网作答（标注未经审核）。
4. 投影右半屏打开 http://127.0.0.1:8010 （staff01）→“知识审核”→ 审核通过；左屏新建咨询再问“人大的图灵班是什么？” → 直接从知识库命中。
5. 首页“拍照报修”或说“宿舍水龙头漏水，帮我报修” → 确认提交。
6. 右屏依次受理、安排处理、提交结果 → 左屏实时弹出通知、进度条前进、红点提醒。
7. 左屏确认已解决并五星评价 → 右屏收到评价提示。
8. 问“从通州西南门到禾园食堂怎么走？”展示地图。
