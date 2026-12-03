# ServiceNow 请假流程及代理 Agent

在 ServiceNow 上实现员工请假：员工在 Service Portal 提交请假申请，审批人批准或拒绝，提交的信息和审批结果留在 ServiceNow 里可查。另有一个请假代理 Agent：员工用一句话说明请假需求，请假代理 Agent 列出请假信息，员工确认后由请假代理 Agent 代为提交。

## 包含什么

| 部分 | 内容 |
| --- | --- |
| 请假申请 | 5 个字段的申请表单、两条业务校验、一条审批流程 |
| 请假代理 Agent | 把员工的一句话变成请假申请。员工确认之前不写入 ServiceNow，也不替审批人做决定 |

## 当前状态

仓库目前只有需求和选型两篇文档。ServiceNow 配置和请假代理 Agent 的代码还没有加入。

## 文档

- [需求](docs/requirements.md)：范围、验收标准、红线
- [请假代理 Agent 的范围选型](docs/agent-scope.md)：为什么只做员工侧的代提交，不做自动审批
- [词表](CONTEXT.md)
- [文档索引](docs/INDEX.md)

## 数据

仓库里的数据全部是虚构的，不含真实员工信息、账号密码或 API 密钥。
