---
name: "校园服务咨询"
description: "以克制人大红和清晰中文层级组织提问、回答与依据的校园服务界面。"
colors:
  accent: "#9d2235"
  accent-hover: "#801b2a"
  ground: "#f5f4f2"
  surface: "#fff"
  ink: "#292726"
  muted: "#716b68"
  line: "#e8e5e2"
  control: "#ccc6c1"
  active: "#eae7e3"
  tint: "#f6f2f2"
  success: "#3d7457"
typography:
  headline:
    fontFamily: "\"Songti SC\", \"STSong\", serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0.02em"
  brand:
    fontFamily: "\"Songti SC\", \"STSong\", serif"
    fontSize: "27px"
    fontWeight: 700
  body:
    fontFamily: "\"PingFang SC\", \"Microsoft YaHei\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.9
  label:
    fontFamily: "\"PingFang SC\", \"Microsoft YaHei\", sans-serif"
    fontSize: "13px"
    fontWeight: 400
  meta:
    fontFamily: "\"PingFang SC\", \"Microsoft YaHei\", sans-serif"
    fontSize: "12px"
    fontWeight: 400
rounded:
  small: "6px"
  control: "8px"
  panel: "12px"
  workspace: "16px"
spacing:
  compact: "8px"
  item: "12px"
  inset: "16px"
  field: "20px"
  section: "24px"
  reading: "32px"
  wide: "48px"
components:
  send-button:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    width: "40px"
    height: "40px"
  send-button-hover:
    backgroundColor: "{colors.accent-hover}"
  new-consultation:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  question-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "20px 20px 14px"
  navigation-selected:
    backgroundColor: "{colors.active}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "42px"
    padding: "0 12px"
  suggestion-action:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.small}"
    padding: "11px 13px"
  evidence-panel:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.control}"
  question-card:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "18px 22px"
---

# 校园服务工作台设计系统

## 使用场景
Operate：师生咨询、补充报修信息、核对并提交，以及查看工单进度。保留既有学校风格参考的人大红与中文排版；课程演示中使用校徽（来源与授权限制见 README），不宣称官方上线。

## 视觉语言
沿用纸色ground、白色surface、墨色ink和暖灰muted。绛红accent用于主要确认、助手身份、链接和焦点；纸色问题气泡区分说话角色。无装饰渐变和静态投影。中文品牌使用Songti SC/STSong，正文使用PingFang SC/Microsoft YaHei。正文16px、紧凑工作控件13px、元信息12px，保留现有控件圆角及色值。

## 页面结构
桌面左侧232px导航，白色工作面内顶部为当前校区与页面身份。无办理时为普通咨询单列；有报修任务时为左侧连续对话和350px办理详情，1700px以上详情390px。主体最大1600px，两栏间距32px（大屏48px）。

工作面固定视口高度，消息区独立滚动。咨询工作面中，主输入框是唯一默认文字输入入口，固定在左栏底部且不覆盖消息；右侧详情独立滚动。首页内容较长时允许单列内部滚动。普通问答的来源和检索过程仍按需展开，不与业务结果混排。

## 办理信息层级
左栏显示用户问题与办事助手消息，移除聊天卡内部的第二套聊天框。右栏只展示身份、当前草稿、待确认动作、工单状态与记录。缺项显示等待补充；完整后提供唯一主确认按钮；成功状态来自真实接口。取消、退回和提交都明确显示对象与动作。

进入学生助手先统一登录，登录页与工作台分开呈现。已登录身份在侧栏以紧凑摘要、个人主页入口与退出动作展示；办理详情带入同一身份，不再提供第二套登录表单。历史办理、手工表单、服务入口均折叠到次级入口。咨询记录与工单按当前账号归属访问；旧匿名咨询不自动分配，虚拟学生账号不暗示学校真实统一身份接入。

## 咨询与办理切换
主输入框在报修模式下向当前办事助手发送内容；上方简短状态和返回普通咨询按钮明确当前目标。退出报修模式保留草稿，允许继续报修。导航中的“我的工单”进入独立页面（#/tickets），直接读取当前演示账号的工单，不向对话发送问题或调用模型。页面提供搜索、状态筛选、处理时间线、附件和需要确认的工单操作；桌面采用列表与详情分栏，手机在列表和详情间切换。返回服务咨询保留当前对话、办理草稿和未发送内容。删除普通咨询记录明确不删除已提交工单。

## 个人主页与身份边界
侧栏“个人主页”进入独立页面（#/profile），先展示身份摘要，再呈现在校信息与住宿联系资料；编辑资料提供保存、取消和真实成功或错误反馈。账号与学号只读，资料注明虚拟演示属性。宿舍地点仅在同校区宿舍报修中带入，确认前仍可修改；新工单保存申请人资料快照，更新个人资料不回写旧工单联系人。个人主页沿用既有工作面、中文层级和控件，窄屏按顺序纵向阅读。

## 手机与平板
1100px及以下导航沿用既有抽屉。办理详情通过顶部按钮打开原生dialog，占用独立屏幕区域，不在窄屏并排挤压。咨询默认仍只有主输入框；新确认卡需要关注时打开详情。统一登录在独立登录页完成，个人资料编辑在个人主页完成。Escape及关闭按钮可关闭，关闭后焦点返回触发按钮。原生dialog约束背景操作和焦点。新确认卡按action_id识别，而非仅比较是否存在。

## 状态与可访问性
所有请求有真实忙碌状态，进行业务操作时阻止重复提交和会话切换。错误保留输入并允许重试；登录失效时卸载工作台并返回登录页。字段有label，附件有类型/大小说明，确认卡使用定义列表。流式问答结束后验证引用，停止接收不表示撤销业务。

延用2px绛红可见焦点与减少动画偏好；滚动直接定位最新消息，阅读旧记录时不强制跳转。原有桌面与手机导航焦点管理保留。对话内容和业务卡均使用真实接口结果，测试截图中的数据为临时演示数据。

## 独立后勤系统
后勤工作台继续沿用中性纸色列表与详情，保持其专属登录、部门权限、受理、派工和处理功能。与本次师生前端分栏共享基本色彩，不合并业务数据库或伪装成同一个系统。


## 跨对话记忆管理
个人主页增加独立“跨对话记忆”区域，沿用既有文字层级、分隔线与控件。开关明确显示开启或关闭，关闭提示已有条目保留；列表展示类别、内容、来源及日期，支持添加、编辑、单条删除、清空与刷新。编辑时说明每类一条、保存替换同类；删除及清空先显示对象与确认、取消动作，并说明不删除聊天或个人资料。请求期间显示实际忙碌状态与成功或错误反馈；手机列表和操作自然纵向阅读。
咨询回答中的记忆说明按需展开，分别标示本轮记录、参考偏好和过往问题主题，避免混作学校知识依据。管理入口跳转个人主页并定位、聚焦记忆区域；本轮快照明确区别于当前保存状态。界面说明关闭同时停止自动保存与跨对话读取、删除不从旧聊天自动重学，以及住宿联系资料与工单的独立边界；本次不改变既有视觉世界或全局设计令牌。
