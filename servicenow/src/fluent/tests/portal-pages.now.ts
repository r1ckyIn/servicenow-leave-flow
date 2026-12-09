import { Test, TestSuite } from '@servicenow/sdk/core'

// 请假 Portal（/leave）的页面测试，用 ATF 的自定义页面测试写。
// 脚本在浏览器里的 client test runner 中运行：跑之前要用管理员在浏览器里打开
//   /atf_test_runner.do?sysparm_scheduled_tests_only=true
// 并保持这个标签页在前台，否则测试会一直等待。所以页面测试单独放一个测试套件，不进「请假申请」套件：
//   npx now-sdk cicd testsuite run --test-suite-name '请假申请页面'
// 写法上的约定和服务器端的测试一样：每个测试自己建没有角色的测试用户；往请假申请表插入时跳过访问控制规则。
// 脚本放在同目录的 .script.js 文件里。脚本不引用前面步骤生成的记录，而是像用户一样从列表点进详情页。

// 第一个测试的 $id 带 trial，是因为它最初是验证这条路能不能跑通的试验测试，后来原地改成了正式测试。
export const pageListAndFormTest = Test(
    {
        $id: Now.ID['test-page-trial'],
        name: '页面：没有请假申请时的列表，表单必填项没填时不提交',
        description:
            '以没有角色的测试用户打开 /leave 首页，断言显示「你还没有提交过请假申请。」；再打开表单页面直接点「提交」，断言四个必填项各出现一条提示，并且没有生成请假申请。',
        failOnServerError: true,
    },
    (atf) => {
        const employee = atf.server.createUser({
            $id: Now.ID['t-page-trial-user-employee'],
            firstName: 'ATF',
            lastName: 'Page Employee',
            impersonate: true,
        })
        atf.uiTestScript.runTest({
            $id: Now.ID['t-page-trial-open-form'],
            script: Now.include('./portal-pages-list-and-form.script.js'),
        })
        atf.server.recordQuery({
            $id: Now.ID['t-page-form-no-record'],
            table: 'x_2336017_leave_request',
            fieldValues: `opened_by=${employee.user}`,
            assert: 'no_records_match_query',
            enforceSecurity: false,
        })
    }
)

export const pageWithdrawTest = Test(
    {
        $id: Now.ID['test-page-withdraw'],
        name: '页面：详情页显示请假申请，点「撤回」再点「确认撤回」后状态变成已撤回',
        description:
            '员工提交一条请假申请后打开 /leave，从列表点进详情页，断言页面显示标题和「待审批」；点「撤回」，断言确认区域出现、状态标签仍是「待审批」；再点「确认撤回」，断言页面提示「请假申请已撤回。」、状态标签变成「已撤回」，并且记录的状态是已撤回。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-page-withdraw-user-manager'],
            firstName: 'ATF',
            lastName: 'Page Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-page-withdraw-user-employee'],
            firstName: 'ATF',
            lastName: 'Page Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-page-withdraw-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 页面测试' },
            enforceSecurity: false,
        })
        atf.uiTestScript.runTest({
            $id: Now.ID['t-page-withdraw-click'],
            script: Now.include('./portal-pages-withdraw.script.js'),
        })
        atf.server.recordValidation({
            $id: Now.ID['t-page-withdraw-check'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=withdrawn`,
        })
    }
)

export const pageRejectTest = Test(
    {
        $id: Now.ID['test-page-reject'],
        name: '页面：审批人在审批页面拒绝并填写理由',
        description:
            '员工提交请假申请，直属上级打开 /leave 的「待我审批」，从列表点进审批页面，点「拒绝」，填写理由后点「确认拒绝」；再打开「待我审批」，断言待办已经清空，并且记录的状态变成已拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-page-reject-user-manager'],
            firstName: 'ATF',
            lastName: 'Page Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-page-reject-user-employee'],
            firstName: 'ATF',
            lastName: 'Page Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-page-reject-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'sick', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 页面测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-page-reject-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-page-reject-as-manager'], user: manager.user })
        atf.uiTestScript.runTest({
            $id: Now.ID['t-page-reject-click'],
            script: Now.include('./portal-pages-reject.script.js'),
        })
        atf.uiTestScript.runTest({
            $id: Now.ID['t-page-reject-check-list'],
            script: Now.include('./portal-pages-reject-check.script.js'),
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-page-reject-wait-result'],
            script: Now.include('./wait-for-approval-result.server.js'),
        })
        atf.server.recordValidation({
            $id: Now.ID['t-page-reject-check'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=rejected`,
            enforceSecurity: false,
        })
    }
)

export const leavePortalPageSuite = TestSuite({
    $id: Now.ID['leave-portal-page-test-suite'],
    name: '请假申请页面',
    description: '请假 Portal（/leave）的页面测试。运行时要有一个打开着 client test runner 的浏览器',
    tests: [pageListAndFormTest, pageWithdrawTest, pageRejectTest],
})
