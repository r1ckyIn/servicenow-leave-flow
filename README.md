# ServiceNow 请假流程及代理 Agent

在 ServiceNow 上实现员工请假：员工在 Service Portal 提交请假申请，审批人批准或拒绝，提交的信息和审批结果留在 ServiceNow 里可查，员工可以撤回。另有一个请假代理 Agent：员工用一句话说明要做的事，请假代理 Agent 列出将要提交或撤回的内容，员工确认后由请假代理 Agent 代为执行。

## 包含什么

| 部分 | 内容 |
| --- | --- |
| 请假申请 | 5 个字段的申请表单、两条业务校验、按直属上级确定审批人的审批流程、撤回 |
| 请假代理 Agent | 代员工提交、查询、撤回请假申请。员工确认之前不写入 ServiceNow，也不替审批人做决定 |

## 当前状态

请假申请的 ServiceNow 配置在 `servicenow/` 目录，用 ServiceNow SDK 写成代码。提交、审批、撤回已经在 PDI 上走通；两条业务校验目前只有服务器端校验，浏览器端校验还没有加入。请假代理 Agent 的代码还没有加入。

## 文档

- [需求](docs/requirements.md)：范围、验收标准、红线
- [请假代理 Agent 的范围选型](docs/agent-scope.md)：为什么只做员工侧的事，不做自动审批
- [请假申请的保存方式](docs/record-storage.md)：为什么用 Record Producer 加自己的表，不用 Catalog Item 加 Requested Item
- [审批人的确定规则](docs/approver-routing.md)：直属上级失效或没有上级时，审批转给谁
- [实现方式](docs/build-method.md)：为什么 ServiceNow 配置全部写成代码
- [词表](CONTEXT.md)
- [文档索引](docs/INDEX.md)

## 数据

仓库里的数据全部是虚构的，不含真实员工信息、账号密码或 API 密钥。
