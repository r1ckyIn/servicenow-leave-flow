# 词表

本仓库文档用到的术语。只收文档里实际出现的词；ServiceNow 的术语用英文原名。

## Language

### ServiceNow

**PDI**:
Personal Developer Instance。ServiceNow 发给个人的一整套 ServiceNow 环境，有独立网址，自带管理员账号和演示数据。本仓库的请假申请建在 PDI 上。

**Service Portal**:
ServiceNow 给普通员工用的自助网页，地址是 ServiceNow 实例网址加 `/sp`。员工在 Service Portal 填写并提交请假申请。

### 请假

**请假申请**:
员工提交的一次请假请求，也指 ServiceNow 里保存这次请求的记录。包含请假类型、开始日期、结束日期、请假原因、附件 5 个字段，带一个记录编号和一个审批结果。

**请假代理 Agent**:
代员工提交请假申请的 agent。员工说一句话，请假代理 Agent 列出请假信息，员工明确确认后，请假代理 Agent 才向 ServiceNow 提交。请假代理 Agent 不做审批决定。
_Avoid_: **请假办理 agent**

### 提交与校验

**接口提交**:
不经过 Service Portal 的页面，直接调用 ServiceNow 的 REST 接口提交请假申请。请假代理 Agent 用的是接口提交。

**浏览器端校验**:
员工在 Service Portal 填表时，在员工的浏览器里运行的检查。填错时表单马上提示，请假申请还没有发到 ServiceNow 的服务器。接口提交不经过浏览器端校验。

**服务器端校验**:
请假申请发到 ServiceNow 的服务器之后运行的检查。Service Portal 提交和接口提交都要经过服务器端校验。
