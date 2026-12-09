---
type: 决策
date: 2026-12-10
status: 现行
summary: 请假申请的页面放在请假 Portal（/leave）上，自己写 widget 改功能，外观沿用自带 Service Portal 的主题和页头
governs: [servicenow/src/fluent/portal/**, servicenow/src/server/leave-portal.ts]
---

# 请假申请的页面放在请假 Portal 上，外观沿用自带的 Service Portal

## 现行结论

术语见[词表](../CONTEXT.md)。

### 决定

新建一个请假专用的 Service Portal，叫请假 Portal，地址是实例网址加 `/leave`，员工和审批人共用。四个页面各由一个自己写的 widget 实现：提交请假申请、我的请假申请、请假申请详情（审批人在同一个页面上审批）、待我审批。

第五个页面「请假助手」是请假代理 Agent 的聊天页面。这个页面的 widget 也是自己写的，里面嵌第三方的聊天组件 deep-chat，做法见[请假代理 Agent 的设计](agent-design.md)。

外观不另做一套：主题和页头直接引用自带的 Service Portal 用的那一套，widget 里用 Bootstrap 3 的类，只给自带主题里没有的东西写样式。聊天组件内部的样式和页面隔离，Bootstrap 的类进不去，用组件自己的样式选项调到接近请假 Portal 的样子。

自带的 `/sp` 上原有的 Record Producer 页面、Requests 列表和详情页的配置都保留，两套入口并存。

服务器端的表、Business Rule、访问控制规则、审批流程都不变。widget 只调用 Script Include `LeavePortal`，里面不放业务规则：

- 读请假申请一律按访问控制规则读，读不到就当作不存在。
- 提交仍然走 Record Producer（Service Catalog API 的 `submit_producer`），附件和自带表单一样先传到 `sc_cart_item` 加一个 GUID 上。
- 撤回是把状态改成已撤回，由「修改和撤回的规则」把关。
- 批准和拒绝只改等待当前用户处理的那条审批记录，结果由审批流程写回请假申请。

### 页面上定下的做法

这些是和用户逐条定的，代码里看得到结果，看不到取舍。

| 页面 | 做法 | 理由 |
| --- | --- | --- |
| 全部 | 所有页面和页头菜单的文字全部中文，人名保持原样。自带页头加的「Tours」在请假 Portal 上隐藏 | 自带页面上中英文混杂 |
| 全部 | 不写说明性的小字。只保留一句：拒绝理由输入框下面的「申请人能看到」 | 说明文字只在不看就会做错的地方写。审批人不知道理由会给申请人看的话，写法会不一样 |
| 全部 | 同一条信息在一个页面上只出现一次 | 详情页标题已含请假类型和日期，字段区不再重复 |
| 导航 | 「待我审批」只对审批人显示：名下有过请假申请的审批记录，或是 HR 请假审批组的成员；带待办数量 | 普通员工看不到用不上的入口 |
| 表单 | 没有「Required information」侧边栏，必填项只用 `*` 标出 | 侧边栏重复了 `*` 已经表达的信息 |
| 表单 | 必填项没填时不提交、标红，滚动到第一个没填的项并让它居中 | 员工不用自己找漏填的项 |
| 表单 | 提交期间按钮和表单禁用 | 连点两次是重复提交的来源之一 |
| 表单 | 服务器端校验拒绝提交时，原因列在表单上方，填过的内容保留 | 自带页面上这种提示停留时间短，还可能跳到找不到记录的页面 |
| 表单 | 附件框只有一句「选择文件，或拖到这里」，不支持粘贴上传 | 用户决定 |
| 表单 | 表单居中：中等及以上屏幕占 8/12 列、左右留白相等；窄屏占满宽度 | 用户决定。自带的表单页靠左，右边空着一块 |
| 列表 | 只列本人的请假申请，从新到旧，不按状态筛选 | 用户决定 |
| 详情 | 四种状态用四种颜色的标签，不加审批进度条 | 自带页面四种状态是同一种灰色标签 |
| 详情 | 活动记录不显示 ServiceNow 自动写的英文句子，由页面根据请假申请和审批记录生成中文条目；请假应用自己写的中文记录照常显示 | 自带的句子是英文，并且在 Impersonate User 状态下审批时会写成管理员的名字 |
| 详情 | 「撤回」和「批准」点一下立即生效，不加确认 | 用户决定 |
| 详情 | 读不到的请假申请显示同一句「没有找到这条请假申请，或者你没有权限查看」 | 不泄露别人的请假申请是否存在 |
| 审批 | 「待我审批」只列待办，不列已处理的 | 用户决定 |
| 审批 | 点「拒绝」后才展开选填的理由输入框 | 批准的人看不到无关的输入框 |
| 审批 | 拒绝理由写成请假申请自己的一条活动记录，以「拒绝理由：」开头 | 写在审批记录上的评论不会出现在请假申请的活动记录里，见下面的实测 |
| 窄屏 | 两个列表横向滚动，不另做卡片版式 | 用户决定 |

### 依据

需求来自和用户的两轮讨论（2026-12-05、2026-12-06），先出可点击的样稿，用户定稿后才写代码。

2026-12-05 至 2026-12-06 在 PDI（ServiceNow 版本 Australia patch 7，ServiceNow SDK 4.14.3）上实测的事实：

- 以没有角色的员工的浏览器会话调用 `POST /api/sn_sc/v1/servicecatalog/items/<Record Producer 的 sys_id>/submit_producer`，请求体含 `variables`、`get_portal_messages: 'true'`、`sysparm_no_validation: 'true'`，请求头带 `X-UserToken`，成功时返回请假申请的 `sys_id` 和 `number`，审批流程照常启动。
- 提交被服务器端校验拒绝时接口仍然返回 HTTP 200。失败要靠返回的 `sys_id` 是 `-1`、`number` 为空来判断；原因在 `result.$$uiNotification` 数组里，可能有多条，中文标点是 HTML 转义过的。
- 附件用 Attachment API 传到 `table_name=sc_cart_item`、`table_sys_id=<32 位十六进制的 GUID>`，提交时带 `sysparm_item_guid=<GUID>`，附件会转到新生成的请假申请上。
- 审批人写在审批记录（`sysapproval_approver`）上的评论只存在审批记录自己的活动记录里，不会抄到请假申请上。
- 往请假申请的活动记录加一条评论、不改别的字段，「修改和撤回的规则」放行。
- 页头菜单项的 condition 和脚本在 global scope 里执行。Script Include 的 `accessibleFrom` 是 `package_private` 时调用被拒绝，要设成 `public`。
- `SPMenu` 菜单项的 `script` 用 `Now.include` 引入文件时，部署到实例上的脚本是空的，要直接写成字符串。
- scripted 类型的菜单项在自带页头上显示为带数量角标的下拉菜单，数量取脚本里的 `data.count`，条目取 `data.items`。自带的 Approvals 菜单就是这样做的。
- 自带页头菜单里的「Tours」由系统属性 `com.snc.guided_tours.sp.enable` 控制，这是全实例的开关，关掉会影响 `/sp`。请假 Portal 改用页面级的 CSS 隐藏它；页面级的 CSS 不限定在 widget 里，能作用到页头。
- 沿用自带页头后仍然是英文的地方：点头像后的下拉菜单（Profile、Logout）、登录页、404 页。这些文字在自带的记录里，请假应用改不了。
- ServiceNow SDK 的指南要求 Portal 的 URL 后缀以 scope 名开头；API 本身只要求小写且实例内唯一，`leave` 能部署。
- widget 的 CSS 按 SCSS 编译，未定义的变量会被静默丢掉。
- ATF 的自定义页面测试能打开 Service Portal 的页面并操作 widget 里的元素。页面步骤要由一个打开着 client test runner 页面（`/atf_test_runner.do?sysparm_scheduled_tests_only=true`）的浏览器来执行，命令行只负责触发；PDI 上没有 ATF Cloud Runner。

### 否决的备选

| 备选 | 做法 | 否决原因 |
| --- | --- | --- |
| 只配置自带页面 | 继续用 `/sp` 上的 Record Producer 页面、Standard Ticket 详情页和 Approvals 页面 | 去掉侧边栏、彩色状态标签、中文的活动记录、填写拒绝理由，靠配置都做不到 |
| 克隆并修改自带的 widget | 把自带的表单、详情、审批 widget 各复制一份再改 | 自带 widget 的代码量大，和目录、购物车等无关功能耦合，改动范围说不清；升级后也不再跟着更新 |
| 另做一套视觉 | 借用 Horizon Design System 的颜色和控件数值，自己写主题和页头 | 用户要求沿用 ServiceNow 自带的样子。引用自带主题后，widget 用 Bootstrap 3 的类就和自带页面一致 |
| 自己写页头 widget | 用自定义页头实现「待我审批」的条件显示和角标 | 自带页头的 scripted 菜单项已经能做到 |

### 判定标准

成功的标准：用 Impersonate User 在请假 Portal 上走通提交（带附件）、批准、拒绝并填理由、撤回、转给 HR 请假审批组；「请假申请」和「请假申请页面」两个 ATF 测试套件通过。

出现以下任一情况时复查本决定：

- ServiceNow 升级后自带主题或页头的样式变了，请假 Portal 的页面和自带页面不再一致。
- 要去掉 `/sp` 上的入口，只留请假 Portal。
- 请假代理 Agent 需要的接口和请假 Portal 的服务器一侧重复，值得合并成一个自定义接口。

## 变更记录

- 2026-12-10：提交请假申请页面居中，表单列宽不变，左边用 Bootstrap 3 的 offset 留白（见表单一行）。用户决定。
- 2026-12-07：加入第五个页面「请假助手」，widget 里嵌第三方的聊天组件 deep-chat，见[请假代理 Agent 的设计](agent-design.md)。
- 2026-12-06：在请假 Portal 上隐藏自带页头的「Tours」；写明沿用自带页头后仍然是英文的地方。
- 2026-12-06：初版。
