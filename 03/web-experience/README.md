# 校园服务交互试用网页

此目录为分享网址和单文件离线预览对应的 Vue 源码与合成数据。使用 Node.js 22.18 及更高版本和 pnpm，在本目录执行：

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

浏览器打开运行时显示的地址。构建发布用静态网页可执行 `pnpm run build`，静态资源在 `dist/client/`，联机服务模块在 `dist/server/`。本地查看构建产物可在本目录运行 `pnpm run preview`。要重新生成根目录的单文件离线网页，可运行 `python scripts/export_offline.py dist/client ../campus_preview.html`。规则检查可执行 `node src/analytics.test.mjs` 和 `node src/intake.test.mjs`。

普通预览记录按浏览器保存。“联机试办”使用服务端 Worker 和 SQLite/D1。Worker 源码在 `worker/`，建表迁移在 `drizzle/`，绑定名为 `DB`。本地验证可执行 `node --test test/trial.test.mjs`，需要支持内置 `node:sqlite` 的 Node 版本。公开部署时需要在部署环境中配置自己的项目 ID、建立数据库绑定并应用迁移；发行包没有保存线上试办权限和实时数据。完整学生和后勤账号系统使用外层的 `run_demo.py`。
