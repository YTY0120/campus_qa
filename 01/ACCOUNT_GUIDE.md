# 统一登录、个人主页与办理资料

## 使用

打开 http://127.0.0.1:5173/ 。首次进入先登录：student01 或 student02，密码均为 Demo123!。这是两个虚拟学生账号，不连接学校真实身份系统。后勤工作人员继续使用独立8010工作台。

侧栏“个人主页”展示账号、学号、年龄、年级、学院、专业、校区、宿舍楼栋/房间、联系电话和邮箱。“编辑资料”可修改演示资料，保存到本机数据库；账号与学号不可由学生修改。

登录后申请报修或查看“我的工单”无需再次登录。宿舍报修在个人资料校区与报修校区一致时带入宿舍地点，仍可在对话中修改、核对后再确认。普通其他地点的报修不自动假定发生在宿舍。新工单由后勤服务端加入申请人资料快照；后续修改个人资料不会重写旧工单联系人。后勤人员可在详情中查看联系人。

## 账号与数据

- `/api/auth/login`、`/api/auth/me`、`/api/auth/logout`、`PUT /api/auth/profile` 通过HTTP连接独立后勤身份服务；助手不直接打开后勤数据库，也不另存密码。
- 复用后勤服务的8小时登录凭证。服务端仅保存凭证哈希，浏览器仅在当前标签会话的sessionStorage中保存凭证。刷新会恢复，失效返回登录页；退出会撤销服务端凭证并卸载已登录界面。
- 助手API除登录和健康检查外要求学生登录，工单与办理记录继续检查归属和角色。工作人员无法登录学生助手。
- 咨询记录增加owner，按登录账号隔离列表、读取、续问与删除。浏览器当前会话ID也按账号保存。
- 历史迁移不删除数据。升级前没有身份归属的旧咨询仍保留在原SQLite，owner为NULL，不自动归属任何账号，因此不会出现在新账号列表。不能依据第一次登录推断旧记录属于谁。
- 演示学生资料保存在后勤SQLite的user_profiles表；工单新增reporter_json快照。旧工单保持原数据，快照为空的旧单不伪造联系人。

## 文件

`frontend/src/App.vue` 为登录入口；`ServiceWorkspace.vue` 为原工作台；`auth.ts` 统一凭证、资料与失效处理；`LoginPage.vue`、`ProfilePage.vue` 为新界面。RepairDesk、MyTickets共用统一登录，不提供第二套账号表单。

后端在 `app/main.py` 校验登录及咨询归属，`app/logistics_gateway.py` 提供身份代理，`app/conversations.py` 保存归属，`logistics/main.py` 维护身份、学生资料和工单联系人，`app/agent_workflow.py` 在宿舍报修时带入位置。

## 启动与验证

启动顺序仍为 `zsh scripts/start_logistics.sh`、`zsh scripts/start_backend.sh`、`zsh scripts/start_frontend.sh`，分别在三个终端运行。无新依赖、服务或Docker要求。更新后端代码后需重启8000和8010；本次交付已重启。

`.venv/bin/python -m unittest discover -s tests -q` 包含默认启用认证的统一登录集成测试。早期仅测试问答/地图算法的单元套件显式使用auth_required=False；运行中的默认app始终启用认证。

浏览器完整验证：先运行 `tests/serve_logistics_e2e.py business`（8011）与 `assistant`（8002），前端构建后在4174预览，再运行 `frontend/check-account.mjs`。使用隔离数据库和模拟提取器，不发付费模型调用。覆盖登录、资料保存与刷新、自动带入宿舍、一次登录完成工单、跨账号隔离、会话失效及电脑/平板/手机布局。
