---
type: 调研
date: 2026-12-06
status: 现行
summary: 员工的登录会话下，现有接口够提交、给出拒绝原因、查询、撤回；换成 OAuth 令牌后拿不到拒绝原因，也撤回不了
verified: 2026-12-06 @ 7472167
governs: []
---

# 请假代理 Agent 能用 ServiceNow 自带的哪些接口

## 结论

术语见[词表](../CONTEXT.md)。下面的「员工」都指没有任何角色的用户。

调用方证明「我是这名员工」有两种方式，结果不一样：

- 登录会话：请求带着员工登录后的 cookie 和 `X-UserToken`，和浏览器里的页面一样。
- OAuth 令牌：请求只带 `Authorization: Bearer <令牌>`，没有登录会话。

| 请假代理 Agent 要做的事 | 用哪个接口 | 登录会话 | OAuth 令牌 |
| --- | --- | --- | --- |
| 提交请假申请，带或不带附件 | Service Catalog API 的 `submit_producer`，附件先用 Attachment API 上传 | 能 | 能 |
| 把服务器端校验的拒绝原因告诉员工 | `submit_producer` 的返回 | 能 | 不能，返回里的原因是空的 |
| 查询本人的请假申请、审批人、附件；重试之前查重 | Table API 和 Attachment API，只读 | 能 | 能 |
| 撤回请假申请 | 请假 Portal 详情 widget 的接口 | 能，被拒绝时有原因 | 不能，接口不执行 |

用登录会话时，现有的接口已经够请假代理 Agent 做全部四件事，不用加代码。用 OAuth 令牌时，拒绝原因和撤回都要在请假应用里另加接口。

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

Table API 撤回不了。员工用 Table API 对本人的请假申请做 `PATCH`（改状态或改内容）和 `DELETE`，都返回 HTTP 403 `ACL Exception ... Failed due to security constraints`。这是「提交后任何人都没有写权限」的结果，和状态无关，返回里也没有可以给员工看的原因。

登录会话下可以调用请假 Portal 详情页的 widget 自己用的接口，和页面上的「撤回」按钮走同一段服务器端代码：

- `POST /api/now/sp/widget/x_2336017_leave_w_detail`，请求体是 `{"action":"withdraw","sys_id":"<请假申请的 sys_id>"}`。
- 不论成功还是被拒绝都返回 HTTP 201。结果在 `result.data.result` 里：`ok` 是 `true` 或 `false`，`error` 是给员工看的中文原因。`result.data.detail` 是撤回之后这条请假申请的详情，读不到时是 `null`。
- 同一个接口也接受 `action: "decide"`（批准或拒绝），只对等待当前用户审批的请假申请生效。请假代理 Agent 不做审批决定，不能发这个动作。
- 这个接口是 Service Portal 页面自己用的，不在公开的 REST API 文档里。

用 OAuth 令牌调用同一个接口，返回 HTTP 201 和请求体的原样回显，widget 的服务器端脚本没有执行，请假申请的状态不变。

### 身份

登录会话：

- 持有管理员会话的调用方可以先调 `POST /api/now/ui/impersonate/<员工的 sys_id>`，之后同一个会话里的接口调用都按这名员工的身份执行：访问控制规则按员工算，请假申请的申请人和附件的上传人记的是员工。
- 员工没有任何角色，在这样的会话里照样能调用 Table API、Attachment API、Service Catalog API 和 widget 的接口。

OAuth 2.0 的 Authorization Code 授权方式：

- 在 OAuth 应用登记表（`oauth_entity`）里建一条 `type` 是 `client` 的记录，填回跳地址，ServiceNow 自动生成 client id 和 client secret。
- 员工在登录状态下打开 `/oauth_auth.do?response_type=code&client_id=…&redirect_uri=…&state=…`，看到同意页面，点 Allow 后浏览器跳到回跳地址并带上授权码。没有角色的员工也能走完。
- 调用方用授权码在 `POST /oauth_token.do` 换到访问令牌和刷新令牌。访问令牌的有效期按登记记录上的设置，刷新令牌能换新的访问令牌。
- 只带访问令牌调用接口时，身份是这名员工，访问控制规则照常生效。
- 用 OAuth 令牌提交被服务器端校验拒绝时，`submit_producer` 仍然返回 `sys_id` 等于 `-1`，但 `$$uiNotification` 是空数组。加请求头 `X-WantSessionNotificationMessages: true`、让同一个客户端保留 cookie 再发一次，都一样是空的。

没有测的：员工用账号密码直接调用接口，以及 JWT Bearer、Client Credentials 这几种授权方式。OAuth 应用登记表支持的授权方式有 Authorization Code、Resource Owner Password Credentials、Client Credentials、JWT Bearer、Token Exchange、SAML2 Bearer。

### 实例上的 AI 能力

PDI 上没有 Now Assist AI Agent Studio：没有 `sn_aia` 开头的表和 scope。装了 Now Assist Core，但没有配置任何大模型供应商（`sys_gen_ai_provider` 为空），服务器端脚本里 `sn_generative_ai` 未定义。请假代理 Agent 用的大模型只能来自 ServiceNow 之外。

## 依据与来源

全部是 2026-12-06 在 PDI（ServiceNow 版本 Australia patch 7）上亲自实测的。做法：用 `now-sdk auth --print` 取管理员会话，调 impersonate 接口切换成演示用户 Jewel Agresta（没有角色，直属上级是 Lucius Bagnoli），再用 `curl` 调各个接口。OAuth 的实测用了一条临时的应用登记记录，同意页面是在 Jewel Agresta 的会话里提交的，测完记录和令牌都已删除。

登录会话下：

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
| widget 接口撤回待审批的请假申请 | `ok` 是 `true`，状态变成已撤回 |
| widget 接口撤回已撤回的请假申请 | `ok` 是 `false`，「这条请假申请的状态是已撤回，不能撤回。」 |
| widget 接口撤回已批准、开始日期已过的请假申请 | `ok` 是 `false`，「已批准的请假申请只能在开始日期之前撤回。这条请假申请的开始日期是 2026-12-03。」 |
| widget 接口撤回别人的请假申请 | `ok` 是 `false`，「没有找到这条请假申请，或者你没有权限查看。」 |

只带 OAuth 令牌：

| 实测 | 结果 |
| --- | --- |
| 查当前用户 | Jewel Agresta |
| Table API 读本人的、读别人的 | HTTP 200，本人的有记录，别人的是空列表 |
| Attachment API 上传再 `submit_producer` | 附件 HTTP 201，提交 HTTP 200，返回记录编号 |
| `submit_producer` 日期重叠 | HTTP 200，`sys_id` 是 `-1`，`$$uiNotification` 是空数组 |
| Table API 插入日期重叠的 | HTTP 403，只有 Business Rule 的名字 |
| Table API `PATCH` 状态为已撤回 | HTTP 403 |
| widget 接口撤回四种情况 | 都是 HTTP 201，返回请求体的回显，状态不变 |
| 用刷新令牌换新的访问令牌 | 成功 |

## 适用范围

- 结论对这个版本的 ServiceNow 和请假应用当前的访问控制规则、Business Rule 成立。请假申请表的访问控制规则或 Record Producer 的变量名变了，要重测对应的行。
- impersonate 接口（`/api/now/ui/impersonate`）和 widget 接口（`/api/now/sp/widget`）是 ServiceNow 页面自己用的接口，不在公开的 REST API 文档里，升级后要重测。
- widget 接口的请求体和返回跟着详情 widget 的服务器端脚本走，改那个 widget 时要一起看请假代理 Agent。
- 实例装上 Now Assist AI Agent Studio 或配置了大模型供应商之后，「实例上的 AI 能力」一节要重新核实。
