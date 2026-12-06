<!-- 由 docs-vault sync 生成，不要手改 -->

# 现行文档索引

## 需求

- [requirements](requirements.md)：员工在请假 Portal 或通过请假代理 Agent 提交、查询、撤回请假申请，审批人批准或拒绝，结果可查

## 决策

- [agent-design](agent-design.md)：请假代理 Agent 是请假 Portal 里的聊天页面，循环由 Managed Agents 运行，工具在 ServiceNow 里执行，写入前要员工确认
- [agent-scope](agent-scope.md)：请假代理 Agent 只做员工侧的事：代员工提交、查询、撤回请假申请，员工确认后才写入 ServiceNow；不做审批决定
- [approver-routing](approver-routing.md)：审批人是申请人的直属上级；直属上级失效时找上级的上级，再失效或没有上级时转给 HR 请假审批组
- [build-method](build-method.md)：ServiceNow 配置全部用 ServiceNow SDK 写成代码，放在 servicenow/ 目录，用命令行部署到 PDI，浏览器只做验收
- [leave-portal](leave-portal.md)：请假申请的页面放在请假 Portal（/leave）上，自己写 widget 改功能，外观沿用自带 Service Portal 的主题和页头
- [record-storage](record-storage.md)：请假申请存进继承 Task 表的请假申请表，表单用 Record Producer，不用 Catalog Item 加 Requested Item

## 调研

- [agent-api-spike-2026-12-06](agent-api-spike-2026-12-06.md)：员工的登录会话下，现有接口够提交、给出拒绝原因、查询、撤回；换成 OAuth 令牌后拿不到拒绝原因，也撤回不了
- [agent-research-2026-12-07](agent-research-2026-12-07.md)：外部资料对请假代理 Agent 的框架、模型速度、路由、成本、评测和聊天前端的结论：单模型直连、先开缓存、代码判分、deep-chat 是唯一功能齐全的现成组件
