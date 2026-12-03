# CLAUDE.md

在 ServiceNow 上实现员工请假申请与审批，外加一个代员工提交、查询、撤回请假申请的请假代理 Agent。范围和验收标准见[需求](docs/requirements.md)，术语见[词表](CONTEXT.md)。

## 约定

- 文档用中文。ServiceNow 的术语用英文原名，写法以 `CONTEXT.md` 为准。
- `README.md` 写给 GitHub 上 ServiceNow 和流程自动化领域的从业者，只写对读者有用的内容。
- 文档里不留待定项。没定的事先和用户定下来再写；用户决定推迟的事不写进文档。
- 只用虚构数据。真实员工信息、账号密码、API 密钥、PDI 网址不进版本库。
- 不预建空目录，目录在第一个文件出现时再建。
- ServiceNow 的配置只改 `servicenow/` 里的代码，再用 `now-sdk install` 部署；不在 PDI 界面里直接改配置。理由见[实现方式](docs/build-method.md)。

## 文档

文档库由 docs-vault 插件管理：现行文档在 `docs/`，索引是 `docs/INDEX.md`（生成的），历史记录在 `docs/history/`。规则见 docs-vault:writing-docs skill，改完以 `docs-vault check` 通过为准。
