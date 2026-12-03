---
type: 决策
date: 2026-12-03
status: 现行
summary: ServiceNow 配置全部用 ServiceNow SDK 写成代码，放在 servicenow/ 目录，用命令行部署到 PDI，浏览器只做验收
governs: []
---

# ServiceNow 配置全部写成代码

## 现行结论

术语见[词表](../CONTEXT.md)。

### 决定

请假申请在 ServiceNow 上的全部配置都用 ServiceNow SDK 写成代码：请假申请表、Record Producer、浏览器端校验和服务器端校验、访问控制规则、审批用的 Flow、HR 请假审批组。代码放在仓库的 `servicenow/` 目录，用命令 `now-sdk install` 部署到 PDI。浏览器只用来验收，不用来改配置。

有一条例外规则：部署之后 Flow 没有保持激活时，Flow 改在 Workflow Studio 里搭，再用命令 `now-sdk transform` 把 Flow 拉回仓库。

连接 PDI 用的管理员密码由使用者本人在命令行提示符下输入，ServiceNow SDK 把密码加密存在使用者本机，不进仓库。

### 依据

- 仓库里的代码就是全部配置，能评审，能重新部署到一个新的 PDI。在 PDI 界面里点选出来的配置只能导出成 XML，难以评审。
- 开发在命令行里完成，浏览器只做验收，每次改动之后的验证步骤固定。
- ServiceNow SDK 4.14 对请假申请需要的每一种配置都有对应的写法，并且支持 Australia 版本的实例。
- ServiceNow 官方仓库提供了给 AI 编程助手用的 skill，用来查 ServiceNow SDK 的文档和写法。

接受的代价：

- 在 PDI 界面里直接改的配置，下一次部署时会被代码覆盖。所以约定只改代码。
- 有用户反馈 ServiceNow SDK 部署之后 Flow 被重置成未激活。上面的例外规则就是为这个风险准备的。
- 应用的 scope 名必须以 PDI 的 vendor key 开头，所以 vendor key 会出现在代码里。vendor key 不是密码，也不是 PDI 的网址。

来源：

- [ServiceNow SDK 文档](https://servicenow.github.io/sdk/)
- [Australia 版本的 ServiceNow SDK 发布说明](https://www.servicenow.com/docs/r/australia/release-notes/servicenow-sdk-rn.html)
- [ServiceNow SDK 的官方仓库](https://github.com/ServiceNow/sdk)
- [部署之后 Flow 被重置的讨论](https://github.com/ServiceNow/sdk/discussions/81)

### 否决的备选

| 备选 | 做法 | 否决原因 |
| --- | --- | --- |
| 全部在 PDI 界面里配置 | 所有配置在 PDI 的网页界面里点选完成，导出 XML 存进仓库 | 开发和验收都要操作浏览器，速度慢；导出的 XML 难以评审 |
| Flow 在界面里搭，其余写代码 | Flow 从一开始就在 Workflow Studio 里手工搭，再拉回仓库 | 界面和代码之间要靠命令同步，同步命令会覆盖本机的同名代码。只在 Flow 部署出问题时才走这条路 |

### 判定标准

出现以下任一情况时复查本决定：

- 某一项必需的配置 ServiceNow SDK 写不出来。
- 例外规则被用到之后，Flow 在界面和代码之间的同步反复出问题。

## 变更记录

- 2026-12-03：初版。
