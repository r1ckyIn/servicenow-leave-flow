import { Test } from '@servicenow/sdk/core'

// 审批流程把批准或拒绝的结果写回状态，以及已批准、已拒绝之后的撤回规则。
// 审批流程在后台运行，所以插入之后、批准或拒绝之后各有一个等待的步骤，脚本在同目录的两个 .server.js 文件里。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const approvedThenWithdrawnTest = Test(
    {
        $id: Now.ID['test-flow-approve-withdraw'],
        name: '审批流程：批准后在开始日期之前撤回',
        description:
            '员工提交一条开始日期在将来的请假申请，直属上级批准审批记录，断言审批流程把状态改成已批准；再由申请人把状态改成已撤回，断言撤回成功。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-flow-approve-withdraw-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-flow-approve-withdraw-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-flow-approve-withdraw-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-approve-withdraw-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-approve-withdraw-as-manager'], user: manager.user })
        const approval = atf.server.recordQuery({
            $id: Now.ID['t-flow-approve-withdraw-find-approval'],
            table: 'sysapproval_approver',
            fieldValues: `sysapproval=${leave.record_id}^state=requested^approver=${manager.user}`,
        })
        // 审批人在审批记录上批准或拒绝，和在 Service Portal 的审批页面上点按钮是同一个改动。
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-approve-withdraw-decide'],
            table: 'sysapproval_approver',
            recordId: approval.first_record,
            fieldValues: { state: 'approved' },
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-approve-withdraw-wait-result'],
            script: Now.include('./wait-for-approval-result.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-approve-withdraw-as-employee-again'], user: employee.user })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-approve-withdraw-check-approved'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=approved^state=3`,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-approve-withdraw-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-approve-withdraw-check-withdrawn'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=withdrawn^state=7^active=false`,
        })
    }
)

export const approvedStartedCannotWithdrawTest = Test(
    {
        $id: Now.ID['test-flow-approve-started'],
        name: '审批流程：批准后开始日期已到不能撤回',
        description:
            '员工补提交一条开始日期已经过去的请假申请，直属上级批准，断言状态变成已批准；再由申请人把状态改成已撤回，断言更新被拒绝，状态仍是已批准。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-flow-approve-started-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-flow-approve-started-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-flow-approve-started-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2026-01-05', end_date: '2026-01-06', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-approve-started-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-approve-started-as-manager'], user: manager.user })
        const approval = atf.server.recordQuery({
            $id: Now.ID['t-flow-approve-started-find-approval'],
            table: 'sysapproval_approver',
            fieldValues: `sysapproval=${leave.record_id}^state=requested^approver=${manager.user}`,
        })
        // 审批人在审批记录上批准或拒绝，和在 Service Portal 的审批页面上点按钮是同一个改动。
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-approve-started-decide'],
            table: 'sysapproval_approver',
            recordId: approval.first_record,
            fieldValues: { state: 'approved' },
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-approve-started-wait-result'],
            script: Now.include('./wait-for-approval-result.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-approve-started-as-employee-again'], user: employee.user })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-approve-started-check-approved'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=approved^state=3`,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-approve-started-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            assert: 'record_not_updated',
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-approve-started-check-still-approved'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=approved`,
        })
    }
)

export const rejectedTest = Test(
    {
        $id: Now.ID['test-flow-reject'],
        name: '审批流程：拒绝后状态变成已拒绝，不能撤回',
        description:
            '员工提交请假申请，直属上级拒绝审批记录，断言审批流程把状态改成已拒绝；再由申请人把状态改成已撤回，断言更新被拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-flow-reject-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-flow-reject-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-flow-reject-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-reject-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-reject-as-manager'], user: manager.user })
        const approval = atf.server.recordQuery({
            $id: Now.ID['t-flow-reject-find-approval'],
            table: 'sysapproval_approver',
            fieldValues: `sysapproval=${leave.record_id}^state=requested^approver=${manager.user}`,
        })
        // 审批人在审批记录上批准或拒绝，和在 Service Portal 的审批页面上点按钮是同一个改动。
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-reject-decide'],
            table: 'sysapproval_approver',
            recordId: approval.first_record,
            fieldValues: { state: 'rejected' },
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-reject-wait-result'],
            script: Now.include('./wait-for-approval-result.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-flow-reject-as-employee-again'], user: employee.user })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-reject-check-rejected'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=rejected^state=4`,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-reject-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            assert: 'record_not_updated',
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-reject-check-still-rejected'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=rejected`,
        })
    }
)

export const withdrawnBeforeFlowStartsTest = Test(
    {
        $id: Now.ID['test-flow-withdrawn-before-start'],
        name: '审批流程：提交后立刻撤回，不再发审批',
        description:
            '员工提交请假申请后不等审批流程启动就把状态改成已撤回，再等 10 秒让审批流程跑完，断言审批状态仍是已取消，并且没有等待中的审批记录。审批流程发审批之前会重新读一次状态，已经不是待审批就结束。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-flow-withdrawn-before-start-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-flow-withdrawn-before-start-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-flow-withdrawn-before-start-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-flow-withdrawn-before-start-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-flow-withdrawn-before-start-wait'],
            script: Now.include('./wait-for-flow-to-start.server.js'),
        })
        atf.server.recordValidation({
            $id: Now.ID['t-flow-withdrawn-before-start-check-withdrawn'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=withdrawn^state=7^approval=cancelled`,
        })
        atf.server.recordQuery({
            $id: Now.ID['t-flow-withdrawn-before-start-no-pending-approval'],
            table: 'sysapproval_approver',
            fieldValues: `sysapproval=${leave.record_id}^state=requested`,
            assert: 'no_records_match_query',
        })
    }
)
