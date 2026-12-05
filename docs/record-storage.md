---
type: 决策
date: 2026-12-04
status: 现行
summary: 请假申请存进继承 Task 表的请假申请表，表单用 Record Producer，不用 Catalog Item 加 Requested Item
governs: []
---

# 请假申请存进自己的表，表单用 Record Producer

## 现行结论

术语见[词表](../CONTEXT.md)。

### 决定

为请假申请新建一张请假申请表，继承 Task 表。请假类型、开始日期、结束日期、请假原因各占一列。员工在 Service Portal 填写的表单是 Record Producer，提交后往请假申请表插入一行。不使用 Catalog Item 加 Requested Item 的申请机制。

选择的出发点：[需求](requirements.md)要求不合格的请假申请在 Service Portal 提交和接口提交两种入口下都被拒绝，并且重复提交能被查出来。两件事都要求请假申请的数据和状态在一张自己控制的表上。

### 依据

两种做法在员工填表时没有差别，表单都出现在 Service Portal 的同一个目录里，差别在提交之后。对比在 2026-12-03 完成，来源列在本节末尾。

产品角度：

- 业务对象对得上。Catalog Item 加 Requested Item 是为订购设计的，带购物车、数量、价格和交付阶段；请假没有东西要交付。请假申请是一个有自己属性和状态的业务对象，一张表对应一个业务对象。
- 一次提交只生成一条记录、一个编号。Catalog Item 的做法生成一条 Request 和一条 Requested Item，字段值只存在变量表里，员工拿到两个编号。
- 状态只有一处。Catalog Item 的做法下，Request 和 Requested Item 各有状态、阶段和审批字段，增加一种状态要同时处理两条记录。
- 校验不通过时不生成请假申请，员工和审批人看不到废记录。Catalog Item 的做法在服务器端拦不干净：社区反馈拦截 Requested Item 之后会留下一条空的 Request。
- 请假数据可以直接使用。日期和请假类型是列，可以筛选、出报表、同步到外部系统。Catalog Item 的做法下，日期和请假类型不是 Requested Item 表的列。
- 不影响其他业务。全部逻辑在请假申请自己的应用里。Catalog Item 的做法要把服务器端校验挂在全实例所有申请共用的 Requested Item 表上，校验写错会影响其他申请。

技术角度：

- 服务器端校验只写一处。一条挂在请假申请表上的规则，Service Portal 提交、Service Catalog API、Table API 三条路都经过。
- 日期重叠是两个日期列的范围比较，请假代理 Agent 重试前查重也是一次查询。Catalog Item 的做法要关联变量表，变量表里的值是字符串。
- 接口提交直接返回这条请假申请。Service Catalog API 提交 Catalog Item 时只返回 Request 的编号，要再查一次才能拿到 Requested Item。
- 和官方的划分一致。ServiceNow SDK 的指南写明：订购用 Catalog Item，创建继承 Task 表的记录用 Record Producer。ServiceNow 文档同时说明两者的选择没有绝对标准。

接受的代价：

- 开箱即用的程度低。员工在 Service Portal 的申请列表入口、请假申请表的访问控制规则、审批页面上显示的请假信息，都要自己配置。Catalog Item 的做法这三样现成。
- 真实的 ServiceNow 订阅对自建表的数量有限额。PDI 没有这个限制。
- 经 Service Portal 提交时，Record Producer 会把请假类型、开始日期、结束日期、请假原因在变量表 `question_answer` 里另存一份。这份副本的可见范围由变量表自己的访问控制规则决定，不由请假申请表的访问控制规则决定。校验不通过时请假申请没有生成，这份副本仍然留下，对不上任何请假申请。2026-12-04 在 PDI 上查到一次校验不通过的提交留下的 4 行。
- 服务器端校验拦下 Record Producer 的提交时，社区反馈 Service Portal 的提示停留时间短，还可能跳到找不到记录的页面。正常使用时浏览器端校验先拦住，服务器端校验只在浏览器端校验被绕过时触发。

来源：

- [Choose between record producers and catalog items](https://www.servicenow.com/docs/r/a3E8xg0zsiQLBPKbKO15Mg/uZhUcBU5j1dgVkqRukjqBg)，ServiceNow 文档
- [Service Catalog 指南](https://servicenow.github.io/sdk/guides/service-catalog-guide)，ServiceNow SDK 文档
- [Service Catalog API](https://www.servicenow.com/docs/bundle/australia-api-reference/page/integrate/inbound-rest/concept/c_ServiceCatalogAPI.html)，ServiceNow 文档
- [Custom Table Guide](https://www.servicenow.com/content/dam/servicenow-assets/public/en-us/doc-type/legal/custom-table-guide-mar21.pdf)，ServiceNow 的自建表许可说明
- [拦截 Requested Item 后留下空的 Request](https://www.servicenow.com/community/developer-forum/is-it-possible-to-abort-the-creation-of-a-catalog-request-sc/m-p/1350272)，ServiceNow 社区
- [按变量值查询 Requested Item](https://www.servicenow.com/community/developer-forum/querying-ritm-based-on-catalog-item-variables/m-p/3359809)，ServiceNow 社区
- [Record Producer 在 Service Portal 的报错提示](https://www.servicenow.com/community/developer-forum/error-messages-in-service-portal-record-producer/m-p/1549617)，ServiceNow 社区

### 否决的备选

| 备选 | 做法 | 否决原因 |
| --- | --- | --- |
| Catalog Item 加 Requested Item | 用 ServiceNow 自带的申请机制，5 个字段做成 Catalog Item 的变量 | 服务器端校验要挂在共用的 Requested Item 表上，并且拦不干净；日期重叠要关联变量表比较字符串；一次提交有两个编号和两套状态 |
| Catalog Item 加流程内校验 | 请假申请先生成，审批流程的第一步检查校验规则，不合格就自动关闭 | 不合格的请假申请已经生成，员工和审批人都会看到废记录；重复提交仍然生成重复的记录 |

### 判定标准

成功的标准是[需求](requirements.md)里请假申请的验收标准全部通过。

出现以下任一情况时复查本决定：

- 没有角色的审批人无法在 Service Portal 审批请假申请表的记录。
- 浏览器端校验通过、服务器端校验拦下提交时，员工在 Service Portal 完全看不到原因。
- 请假申请要进入 ServiceNow 自带的申请处理流程，例如要拆成多个处理任务。

## 变更记录

- 2026-12-04：改正「校验不通过时不留痕迹」的说法。实测 Record Producer 会在变量表里留一份字段值的副本，校验不通过时也留下；记进接受的代价。
- 2026-12-03：初版。
