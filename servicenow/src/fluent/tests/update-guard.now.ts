import { Test } from '@servicenow/sdk/core'

// 修改和撤回的规则。代码在 src/server/leave-request-update-guard.ts，写规则在 leave-request-acls.now.ts。
// 已批准之后的撤回要先让审批流程跑完，放在 approval-flow.now.ts。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const withdrawPendingTest = Test(
    {
        $id: Now.ID['test-guard-withdraw-pending'],
        name: '修改和撤回：申请人撤回待审批的请假申请',
        description:
            '员工提交请假申请，等审批发给直属上级后把状态改成已撤回，断言状态变成已撤回，Task 表的 state 变成 7，记录不再 active，审批状态变成已取消，并且没有还在等待的审批记录。审批记录由请假应用的规则和 ServiceNow 自带的规则「Moot Approvals Upon Cancellation」中先执行的那一条取消，这里断言的是两条规则合起来的结果。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-guard-withdraw-pending-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-guard-withdraw-pending-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-guard-withdraw-pending-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        // 先等审批流程把审批发出去再撤回。审批流程在后台运行，不等的话撤回可能发生在审批发出之前，
        // 这个测试要测的是「审批已经发出、审批人还没处理」时的撤回。
        atf.server.runServerSideScript({
            $id: Now.ID['t-guard-withdraw-pending-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-guard-withdraw-pending-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-guard-withdraw-pending-check-withdrawn'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=withdrawn^state=7^active=false^approval=cancelled`,
        })
        // 审批人的待办里不再有这条请假申请：没有还在等待的审批记录。
        atf.server.recordQuery({
            $id: Now.ID['t-guard-withdraw-pending-no-pending-approval'],
            table: 'sysapproval_approver',
            fieldValues: `sysapproval=${leave.record_id}^state=requested`,
            assert: 'no_records_match_query',
        })
    }
)

export const contentLockedTest = Test(
    {
        $id: Now.ID['test-guard-content-locked'],
        name: '修改和撤回：提交后改日期被拒绝',
        description:
            '员工提交请假申请后修改结束日期，断言更新被「修改和撤回的规则」拒绝，结束日期没有变。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-guard-content-locked-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-guard-content-locked-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-guard-content-locked-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-guard-content-locked-update-change-end-date'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { end_date: '2031-03-10' },
            assert: 'record_not_updated',
            enforceSecurity: false,
        })
        // ATF 的校验步骤对日期字段的等值比较不可靠，这里比对按日期生成的摘要；结束日期一旦改动，更新会整条被拒绝。
        atf.server.recordValidation({
            $id: Now.ID['t-guard-content-locked-check-unchanged'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `short_descriptionLIKE至 2031-03-04^leave_status=pending`,
        })
    }
)

export const noDirectApproveTest = Test(
    {
        $id: Now.ID['test-guard-no-self-approve'],
        name: '修改和撤回：直接把状态改成已批准被拒绝',
        description:
            '员工提交请假申请后直接把状态改成已批准，断言更新被拒绝，状态仍是待审批。只有审批流程可以把状态改成已批准。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-guard-no-self-approve-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-guard-no-self-approve-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-guard-no-self-approve-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-guard-no-self-approve-update-approve-directly'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'approved' },
            assert: 'record_not_updated',
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-guard-no-self-approve-check-still-pending'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending^state=1`,
        })
    }
)

export const othersCannotWithdrawTest = Test(
    {
        $id: Now.ID['test-guard-others-cannot-withdraw'],
        name: '修改和撤回：别人撤回被拒绝',
        description:
            '员工提交请假申请后，由审批人把状态改成已撤回，断言更新被拒绝，状态仍是待审批。只有申请人本人可以撤回。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-guard-others-cannot-withdraw-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-guard-others-cannot-withdraw-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-guard-others-cannot-withdraw-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.impersonate({ $id: Now.ID['t-guard-others-cannot-withdraw-as-manager'], user: manager.user })
        atf.server.recordUpdate({
            $id: Now.ID['t-guard-others-cannot-withdraw-update-withdraw-by-manager'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            assert: 'record_not_updated',
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-guard-others-cannot-withdraw-check-still-pending'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending^state=1`,
        })
    }
)

export const noWriteAccessTest = Test(
    {
        $id: Now.ID['test-guard-no-write-access'],
        name: '修改和撤回：提交后任何人都没有写权限',
        description:
            '员工提交请假申请后，在检查访问控制规则的模式下由申请人本人撤回，断言更新被拒绝。提交之后写规则对任何人都不放行，附件因此不能增删；Service Portal 上的撤回在服务器端执行，不经过这条规则。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-guard-no-write-access-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-guard-no-write-access-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-guard-no-write-access-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-guard-no-write-access-update-withdraw-with-acl'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            assert: 'record_not_updated',
        })
        atf.server.recordValidation({
            $id: Now.ID['t-guard-no-write-access-check-still-pending'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
        })
    }
)
