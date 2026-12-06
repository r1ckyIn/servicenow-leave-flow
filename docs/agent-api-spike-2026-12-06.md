---
type: 调研
date: 2026-12-06
status: 现行
summary: 员工身份下自带接口能带附件提交、给出拒绝原因、查询，不能撤回；PDI 上没有 AI Agent Studio 和大模型
verified: 2026-12-06 @ 06f9d23
governs: []
---

# 请假代理 Agent 能用 ServiceNow 自带的哪些接口

## 结论

术语见[词表](../CONTEXT.md)。下面的「员工」都指没有任何角色的用户。

| 请假代理 Agent 要做的事 | 自带接口够不够 | 用哪个 |
| --- | --- | --- |
| 提交请假申请，带或不带附件 | 够 | Service Catalog API 的 `submit_producer`，附件先用 Attachment API 上传 |
| 把服务器端校验的拒绝原因告诉员工 | 够 | `submit_producer` 的返回里有原因；Table API 的返回里没有 |
| 查询本人的请假申请、审批人、附件 | 够 | Table API 和 Attachment API，只读 |
| 重试之前查重 | 够 | Table API 按日期查本人的请假申请 |
| 撤回请假申请 | 不够 | Table API 改不了请假申请，要在请假应用里加一个自定义接口 |

### 提交

- `POST /api/sn_sc/v1/servicecatalog/items/<Record Producer 的 sys_id>/submit_producer`，请求体的 `variables` 用 Record Producer 的变量名 `req_leave_type`、`req_start_date`、`req_end_date`、`req_reason`，不是请假申请表的字段名。
- 变量名写错不会报错。不认识的变量名被直接丢掉，结果和四个字段都没填一样。
- 请求体要带 `get_portal_messages: 'true'` 和 `sysparm_no_validation: 'true'`。不带前者时，被拒绝的提交不返回原因；不带后者时，漏填必填项返回 HTTP 400 和一句英文 `Mandatory variables are not filled`，不说漏了哪一项。
- 成功和被拒绝都返回 HTTP 200。被拒绝的标志是 `result.sys_id` 等于 `-1`、`result.number` 为空，原因在 `result.$$uiNotification` 数组里，一条一个原因，中文标点是 HTML 实体（例如 `&#xff0c;`），要解码后再给员工看。
- 附件：先生成一个 32 位十六进制的 GUID，用 `POST /api/now/attachment/file?table_name=sc_cart_item&table_sys_id=<GUID>&file_name=<文件名>` 上传文件，提交时在请求体里带 `sysparm_item_guid: <GUID>`。提交成功后文件转到新生成的请假申请上。提交被拒绝时，已上传的文件留在 `sc_cart_item` 加这个 GUID 上，不会自动清掉。
- 提交之后再往请假申请上传附件，返回 HTTP 403。

Table API 也能插入请假申请：`POST /api/now/table/x_2336017_leave_request`，字段值不会丢，审批流程照常启动，请求里写的申请人、状态、审批人被服务器端规则覆盖。但是被服务器端校验拒绝时只返回 HTTP 403 和 Business Rule 的名字，没有原因，也带不了附件。所以请假代理 Agent 提交时不用 Table API。

### 查询

- `GET /api/now/table/x_2336017_leave_request` 只返回员工按访问控制规则能看到的请假申请，查别人的请假申请得到空列表，不报错。
- 加 `sysparm_display_value=all` 时每个字段同时返回存储值和中文的显示值，请假类型和状态不用自己翻译。
- 审批人在请假申请的 `assigned_to` 字段上；员工也能读到本人请假申请的审批记录（`sysapproval_approver`，按 `sysapproval=<请假申请的 sys_id>` 查）。
- 附件用 `GET /api/now/attachment?sysparm_query=table_sys_id=<请假申请的 sys_id>` 查。

### 撤回

员工用 Table API 对本人的请假申请做 `PATCH`（改状态或改内容）和 `DELETE`，都返回 HTTP 403 `ACL Exception ... Failed due to security constraints`。这是「提交后任何人都没有写权限」的结果，和状态无关，返回里也没有可以给员工看的原因。

### 身份

- 持有管理员会话的调用方可以先调 `POST /api/now/ui/impersonate/<员工的 sys_id>`，之后同一个会话里的接口调用都按这名员工的身份执行：访问控制规则按员工算，请假申请的申请人和附件的上传人记的是员工。
- 员工没有任何角色，在这样的会话里照样能调用 Table API、Attachment API 和 Service Catalog API。
- 这次没有测员工用自己的账号密码或 OAuth 令牌直接登录接口。PDI 的系统属性 `glide.basicauth.required.api` 是 `true`，OAuth 2.0 插件是启用的。

### 实例上的 AI 能力

PDI 上没有 Now Assist AI Agent Studio：没有 `sn_aia` 开头的表和 scope。装了 Now Assist Core，但没有配置任何大模型供应商（`sys_gen_ai_provider` 为空），服务器端脚本里 `sn_generative_ai` 未定义。请假代理 Agent 用的大模型只能来自 ServiceNow 之外。

## 依据与来源

全部是 2026-12-06 在 PDI（ServiceNow 版本 Australia patch 7）上亲自实测的。做法：用 `now-sdk auth --print` 取管理员会话，调 impersonate 接口切换成演示用户 Jewel Agresta（没有角色，直属上级是 Lucius Bagnoli），再用 `curl` 调各个接口。

| 实测 | 结果 |
| --- | --- |
| Table API 读本人的请假申请 | HTTP 200，字段齐全 |
| Table API 按「申请人不是本人」查 | HTTP 200，空列表 |
| Table API 插入四个字段 | HTTP 201，字段值都在，审批发给了 Lucius Bagnoli |
| Table API 插入时把申请人写成别人、状态写成已批准、审批人写成本人 | HTTP 201，申请人仍是本人，状态是待审批，审批人是 Lucius Bagnoli |
| Table API 插入日期重叠的、缺字段的 | HTTP 403，`Operation against file ... was aborted by Business Rule '请假申请：提交时的校验...'` |
| `submit_producer` 带一个附件 | HTTP 200，返回记录编号；附件在请假申请上，审批发给了 Lucius Bagnoli |
| `submit_producer` 日期重叠 | HTTP 200，`sys_id` 是 `-1`，原因是「这段日期和你已有的请假申请 LVE…（…，待审批）重叠。」 |
| `submit_producer` 结束日期早于开始日期 | HTTP 200，`sys_id` 是 `-1`，原因是「结束日期不能早于开始日期。」 |
| `submit_producer` 日期重叠，不带 `get_portal_messages` | HTTP 200，`sys_id` 是 `-1`，没有 `$$uiNotification` |
| `submit_producer` 缺请假原因，不带 `sysparm_no_validation` | HTTP 400，`Mandatory variables are not filled` |
| `submit_producer` 的变量名写成表的字段名 | HTTP 200，`sys_id` 是 `-1`，四条必填的原因 |
| 提交后用 Attachment API 往请假申请上传文件 | HTTP 403，`User is unauthorized to write to record` |
| Table API `PATCH` 状态为已撤回、`PATCH` 请假原因、`DELETE` | 都是 HTTP 403 |

## 适用范围

- 结论对这个版本的 ServiceNow 和请假应用当前的访问控制规则、Business Rule 成立。请假申请表的访问控制规则或 Record Producer 的变量名变了，要重测对应的行。
- impersonate 接口（`/api/now/ui/impersonate`）是 ServiceNow 页面自己用的接口，不在公开的 REST API 文档里，升级后要重测。
- 实例装上 Now Assist AI Agent Studio 或配置了大模型供应商之后，「实例上的 AI 能力」一节要重新核实。
