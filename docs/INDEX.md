<!-- 由 docs-vault sync 生成，不要手改 -->

# 现行文档索引

## 需求

- [requirements](requirements.md)：员工在请假 Portal 或通过请假代理 Agent 提交、查询、撤回请假申请，审批人批准或拒绝，结果可查

## 决策

- [agent-scope](agent-scope.md)：请假代理 Agent 只做员工侧的事：代员工提交、查询、撤回请假申请，员工确认后才写入 ServiceNow；不做审批决定
- [approver-routing](approver-routing.md)：审批人是申请人的直属上级；直属上级失效时找上级的上级，再失效或没有上级时转给 HR 请假审批组
- [build-method](build-method.md)：ServiceNow 配置全部用 ServiceNow SDK 写成代码，放在 servicenow/ 目录，用命令行部署到 PDI，浏览器只做验收
- [leave-portal](leave-portal.md)：请假申请的页面放在请假 Portal（/leave）上，自己写 widget 改功能，外观沿用自带 Service Portal 的主题和页头
- [record-storage](record-storage.md)：请假申请存进继承 Task 表的请假申请表，表单用 Record Producer，不用 Catalog Item 加 Requested Item

## 调研

- [agent-api-spike-2026-12-06](agent-api-spike-2026-12-06.md)：员工身份下自带接口能带附件提交、给出拒绝原因、查询，不能撤回；PDI 上没有 AI Agent Studio 和大模型
