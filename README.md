# ServiceNow 请假流程及代理 Agent

在 ServiceNow 上实现员工请假：员工在请假专用的 Service Portal（`/leave`）提交请假申请，审批人批准或拒绝，提交的信息和审批结果留在 ServiceNow 里可查，员工可以撤回。另有一个请假代理 Agent：员工用一句话说明要做的事，请假代理 Agent 列出将要提交或撤回的内容，员工确认后由请假代理 Agent 代为执行。

## 包含什么

| 部分 | 内容 |
| --- | --- |
| 请假申请 | 5 个字段的申请表单、两条业务校验、按直属上级确定审批人的审批流程、撤回 |
| 请假 Portal | 请假专用的 Service Portal：提交、我的请假申请、详情、待我审批四个页面，外观沿用 ServiceNow 自带的 Service Portal |
| 请假代理 Agent | 代员工提交、查询、撤回请假申请。员工确认之前不写入 ServiceNow，也不替审批人做决定 |

## 当前状态

三个部分都已经在一台 PDI（Personal Developer Instance，ServiceNow 版本 Australia）上走通：

- 请假申请：提交、审批、撤回；两条业务校验在浏览器端和服务器端都有。
- 请假 Portal：四个页面，加上请假代理 Agent 的聊天页面「请假助手」。
- 请假代理 Agent：一句话出草稿、点按钮或打字确认后提交和撤回、查询、读员工拖进来的文件（图片、PDF、Word、Excel、纯文本）。

没有在第二台实例上部署过。已知限制列在[需求](docs/requirements.md)里。

## 目录

| 目录 | 内容 |
| --- | --- |
| `servicenow/` | ServiceNow 应用，用 ServiceNow SDK 写成代码。`src/fluent/` 是表、表单、审批流程、请假 Portal 和 ATF 测试的定义，`src/server/` 是服务器端的逻辑 |
| `agent/` | 请假代理 Agent 在 Anthropic 一侧的定义（系统提示词、模型设置、工具清单）和评测 |
| `docs/` | 需求和每个决定的理由 |

## 请假代理 Agent 怎么工作

聊天页面是请假 Portal 里的一个 widget，界面用开源组件 [deep-chat](https://github.com/OvidijusParsiunas/deep-chat)。对话的循环由 Anthropic 的 Managed Agents 运行，工具在 ServiceNow 里、以员工自己的登录会话执行，所以访问控制规则照常生效。

写入之前要员工确认，这一条由代码把关，不交给大模型：

- 大模型只能「出草稿」，草稿显示成一张卡片。员工点卡片上的「确认」时，代码直接按卡片的内容执行，不经过大模型。
- 员工打字确认时，大模型只能调用「执行草稿」，参数只有草稿编号。代码执行前核对：是最新的那份草稿、草稿显示之后员工发过消息、这份草稿没有执行过。
- 提交和撤回走的是请假 Portal 的页面用的同一套服务器端检查。

做法和理由见[请假代理 Agent 的设计](docs/agent-design.md)。

## 部署到自己的实例

需要一台 ServiceNow 实例、Node.js，以及 Anthropic 的账号（只在用请假代理 Agent 时需要）。

1. 应用的 scope 名 `x_2336017_leave` 里带着开发它的那台实例的 vendor key。换一台实例要把代码里的 `x_2336017` 全部换成自己的，并改 `servicenow/now.config.json`。
2. 在 `servicenow/` 目录：`npm ci`，用 `npx now-sdk auth --add <实例网址>` 登记实例，然后 `npm run build`、`npm run deploy`。
3. 请假代理 Agent：删掉 `agent/claude-lock.json`（里面是原作者账号下的编号），在 `agent/` 目录用 Anthropic 的命令行工具运行 `ant apply`，再到 `servicenow/` 运行 `npm run agent:ids`，重新 build 和 deploy。
4. 在实例上打开系统属性 `x_2336017_leave.anthropic_api_key`，填入 Anthropic 的 API 密钥。密钥只存在实例里，不进代码。

审批人按员工的直属上级确定，直属上级失效或没有登记时转给随应用安装的 HR 请假审批组，规则见[审批人的确定规则](docs/approver-routing.md)。

## 测试

`servicenow/src/fluent/tests/` 里是 29 个 ATF（Automated Test Framework）测试，随应用一起部署，分成两个测试套件。「请假申请」有 26 个，覆盖审批人的确定规则、HR 请假审批组、提交时的校验、修改和撤回的规则、查询范围、审批流程、请假 Portal 的服务器一侧。「请假申请页面」有 3 个，在浏览器里操作请假 Portal 的页面。每个测试自己建测试用户，结束后 ATF 把测试数据回滚。

在 `servicenow/` 目录运行：

```bash
npx now-sdk cicd testsuite run --test-suite-name '请假申请'
npx now-sdk cicd testsuite run --test-suite-name '请假申请页面'
```

「请假申请页面」的步骤由浏览器执行：运行前用管理员在浏览器里打开 `/atf_test_runner.do?sysparm_scheduled_tests_only=true`，并让这个标签页留在前台。

运行前实例要满足两点：系统属性 `sn_atf.runner.enabled` 是 `true`；HR 请假审批组里只有随应用安装的那一名演示成员。

GitHub Actions 只检查应用能构建、`keys.ts` 和代码一致（`now-sdk build --frozenKeys`），不连接实例。

请假代理 Agent 另有两套检查：

- `servicenow/` 目录的 `npm test`：13 条本机测试，覆盖「一份草稿现在能不能执行」的核对，不连接实例。
- `agent/evals/`：50 条评测用例，脚本以一个演示用户的身份调用实例上真实的聊天接口，用法见[评测的说明](agent/evals/README.md)。最近一次按每条 3 次、打字确认那组每条 5 次跑了 186 次对话，183 次通过；打字确认那组 90 次里误执行 0 次、误拒绝 0 次。

没有自动化的情况在页面上手工测：直属上级已停用时员工在页面上提交（ServiceNow 只对页面上的登录用户隐藏已停用的用户）、日期的浏览器端校验、带附件提交。

## 文档

- [需求](docs/requirements.md)：范围、验收标准、红线
- [请假代理 Agent 的范围选型](docs/agent-scope.md)：为什么只做员工侧的事，不做自动审批
- [请假代理 Agent 的设计](docs/agent-design.md)：聊天页面、确认和写入、文件、评测的做法，以及在实例上实测的事实
- [现有接口的实测](docs/agent-api-spike-2026-12-06.md)和[外部资料的调研](docs/agent-research-2026-12-07.md)：设计的依据
- [请假申请的保存方式](docs/record-storage.md)：为什么用 Record Producer 加自己的表，不用 Catalog Item 加 Requested Item
- [审批人的确定规则](docs/approver-routing.md)：直属上级失效或没有上级时，审批转给谁
- [请假 Portal](docs/leave-portal.md)：为什么自己写页面、外观却沿用自带的 Service Portal，以及每个页面定下的做法
- [实现方式](docs/build-method.md)：为什么 ServiceNow 配置全部写成代码
- [词表](CONTEXT.md)
- [文档索引](docs/INDEX.md)

## 数据

仓库里的数据全部是虚构的，不含真实员工信息、账号密码或 API 密钥。

## 许可证

[MIT](LICENSE)。随附的 deep-chat 用它自己的 MIT 许可证，文件在 `servicenow/src/fluent/portal/vendor/`。
