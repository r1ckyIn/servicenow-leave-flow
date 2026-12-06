# 词表

本仓库文档用到的术语。只收文档里实际出现的词；ServiceNow 的术语用英文原名。

## Language

### ServiceNow

**PDI**:
Personal Developer Instance。ServiceNow 发给个人的一整套 ServiceNow 环境，有独立网址，自带管理员账号和演示数据。本仓库的请假申请建在 PDI 上。

**Service Portal**:
ServiceNow 给普通员工用的自助网页，地址是 ServiceNow 实例网址加 `/sp`。员工在 Service Portal 填写并提交请假申请。

**请假 Portal**:
请假专用的 Service Portal，地址是 ServiceNow 实例网址加 `/leave`。员工在请假 Portal 提交、查看、撤回请假申请，审批人在请假 Portal 批准或拒绝。

**widget**:
Service Portal 页面上的一块内容，由模板、浏览器端脚本和服务器端脚本组成。请假 Portal 的每个页面是一个 widget。

**Task 表**:
ServiceNow 自带的基础表。继承 Task 表的表自动带有记录编号、状态、审批状态、提交人和附件。

**Catalog Item**:
Service Portal 目录里的一个申请项，员工填写表单后提交。ServiceNow 自带的 Catalog Item 把一次提交存成一条 Request 和一条 Requested Item。

**Requested Item**:
ServiceNow 自带的申请记录，存在全实例所有 Catalog Item 共用的表里，上一级记录叫 Request。表单字段的值不是 Requested Item 表的列，另存在变量表里。

**Record Producer**:
Catalog Item 的一种。员工提交表单后，Record Producer 往指定的一张表插入一行，不生成 Request 和 Requested Item。

**Table API**:
ServiceNow 的 REST 接口，按表读写记录。

**Service Catalog API**:
ServiceNow 的 REST 接口，用来提交 Catalog Item 和 Record Producer 的表单。

**活动记录**:
继承 Task 表的记录自带的时间线，按时间列出这条记录上发生过的事和写下的说明。

**Flow**:
ServiceNow 里编排步骤的流程，由一个触发条件和一串动作组成。请假申请的审批用 Flow 实现。

**Workflow Studio**:
ServiceNow 里搭建和查看 Flow 的网页界面。

**ServiceNow SDK**:
ServiceNow 官方的开发工具，命令是 `now-sdk`。在本机把 ServiceNow 的配置写成 TypeScript 代码，再部署到 ServiceNow 实例。

### 请假

**请假申请**:
员工提交的一次请假请求，也指 ServiceNow 里保存这次请求的记录。包含请假类型、开始日期、结束日期、请假原因、附件 5 个字段，带一个记录编号和一个状态。

**请假申请表**:
保存请假申请的表，一行是一条请假申请。请假申请表继承 Task 表。

**直属上级**:
用户记录的 Manager 字段指向的那名用户。

**HR 请假审批组**:
代表 HR 的用户组。找不到有效上级的请假申请转给 HR 请假审批组，组内任意一人批准或拒绝。

**撤回**:
申请人把本人的请假申请作废。撤回后的请假申请状态是已撤回，不再占用日期。

**补申请**:
开始日期早于提交当天的请假申请。

**请假代理 Agent**:
代员工提交、查询、撤回请假申请的 agent。员工说一句话，请假代理 Agent 列出将要提交或撤回的内容，员工明确确认后，请假代理 Agent 才向 ServiceNow 写入。请假代理 Agent 不做审批决定。
_Avoid_: **请假办理 agent**

**请假助手**:
请假 Portal 上请假代理 Agent 的聊天页面的名字。只用在页面上，文档里仍然叫请假代理 Agent。

**草稿**:
请假代理 Agent 根据员工的话整理出来、等员工确认的一次写入：一条要提交的请假申请，或者一条要撤回的请假申请。草稿在聊天里显示成一张卡片，员工确认之前不提交也不撤回。

**Managed Agents**:
Anthropic 托管的 agent 运行服务。Anthropic 一侧运行「调用大模型、调用工具、再调用大模型」的循环并保存对话，请假应用通过 HTTPS 接口发消息、取结果、送回工具的执行结果。

**会话**:
Managed Agents 里的一次对话，保存着这次对话的全部消息和工具调用。员工在「请假助手」页面开始一次新对话，就新建一个会话。

### 提交与校验

**接口提交**:
不经过 Service Portal 的页面，直接调用 ServiceNow 的 REST 接口提交请假申请。请假代理 Agent 用的是接口提交。

**浏览器端校验**:
员工在 Service Portal 填表时，在员工的浏览器里运行的检查。填错时表单马上提示，请假申请还没有发到 ServiceNow 的服务器。接口提交不经过浏览器端校验。

**服务器端校验**:
请假申请发到 ServiceNow 的服务器之后运行的检查。Service Portal 提交和接口提交都要经过服务器端校验。
