# ServiceNow 请假流程及代理 Agent

在 ServiceNow 上实现员工请假：员工在请假专用的 Service Portal（`/leave`）提交请假申请，审批人批准或拒绝，提交的信息和审批结果留在 ServiceNow 里可查，员工可以撤回。另有一个请假代理 Agent：员工用一句话说明要做的事，请假代理 Agent 列出将要提交或撤回的内容，员工确认后由请假代理 Agent 代为执行。

## 包含什么

| 部分 | 内容 |
| --- | --- |
| 请假申请 | 5 个字段的申请表单、两条业务校验、按直属上级确定审批人的审批流程、撤回 |
| 请假 Portal | 请假专用的 Service Portal：提交、我的请假申请、详情、待我审批四个页面，外观沿用 ServiceNow 自带的 Service Portal |
| 请假代理 Agent | 代员工提交、查询、撤回请假申请。员工确认之前不写入 ServiceNow，也不替审批人做决定 |

## 当前状态

请假申请的 ServiceNow 配置在 `servicenow/` 目录，用 ServiceNow SDK 写成代码。提交、审批、撤回已经在 PDI 上走通；两条业务校验的浏览器端校验和服务器端校验都已加入，服务器端的规则有一套 ATF 测试。请假 Portal 的四个页面已经加入，另有一套页面测试。请假代理 Agent 的代码还没有加入。

## 测试

`servicenow/src/fluent/tests/` 里是 28 个 ATF（Automated Test Framework）测试，随应用一起部署，分成两个测试套件。「请假申请」有 25 个，覆盖审批人的确定规则、HR 请假审批组、提交时的校验、修改和撤回的规则、查询范围、审批流程、请假 Portal 的服务器一侧。「请假申请页面」有 3 个，在浏览器里操作请假 Portal 的页面。每个测试自己建测试用户，结束后 ATF 把测试数据回滚。

在 `servicenow/` 目录运行：

```bash
npx now-sdk cicd testsuite run --test-suite-name '请假申请'
npx now-sdk cicd testsuite run --test-suite-name '请假申请页面'
```

「请假申请页面」的步骤由浏览器执行：运行前用管理员在浏览器里打开 `/atf_test_runner.do?sysparm_scheduled_tests_only=true`，并让这个标签页留在前台。

运行前实例要满足两点：系统属性 `sn_atf.runner.enabled` 是 `true`；HR 请假审批组里只有随应用安装的那一名演示成员。

GitHub Actions 只检查应用能构建、`keys.ts` 和代码一致（`now-sdk build --frozenKeys`），不连接实例。

没有自动化的情况在页面上手工测：直属上级已停用时员工在页面上提交（ServiceNow 只对页面上的登录用户隐藏已停用的用户）、日期的浏览器端校验、带附件提交。

## 文档

- [需求](docs/requirements.md)：范围、验收标准、红线
- [请假代理 Agent 的范围选型](docs/agent-scope.md)：为什么只做员工侧的事，不做自动审批
- [请假申请的保存方式](docs/record-storage.md)：为什么用 Record Producer 加自己的表，不用 Catalog Item 加 Requested Item
- [审批人的确定规则](docs/approver-routing.md)：直属上级失效或没有上级时，审批转给谁
- [请假 Portal](docs/leave-portal.md)：为什么自己写页面、外观却沿用自带的 Service Portal，以及每个页面定下的做法
- [实现方式](docs/build-method.md)：为什么 ServiceNow 配置全部写成代码
- [词表](CONTEXT.md)
- [文档索引](docs/INDEX.md)

## 数据

仓库里的数据全部是虚构的，不含真实员工信息、账号密码或 API 密钥。
