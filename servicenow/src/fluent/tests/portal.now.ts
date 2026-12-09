import { Test } from '@servicenow/sdk/core'

// 请假 Portal（/leave）的服务器一侧：src/server/leave-portal.ts，经 Script Include LeavePortal 调用。
// widget 只调用这些方法，所以这里测的就是页面能做到什么、做不到什么。
// 写法上的约定和其他测试一样：每个测试自己建测试用户；往请假申请表插入时跳过访问控制规则；
// Fluent 文件里不能定义函数，每个测试的步骤完整写出。断言写在同目录的 .server.js 脚本里。

export const portalWithdrawTest = Test(
    {
        $id: Now.ID['test-portal-withdraw'],
        name: 'Portal：日期校验、撤回和活动记录',
        description:
            '员工提交一条请假申请后，以申请人的身份调用 LeavePortal：断言同一段日期的校验报重叠、结束日期早于开始日期报错；撤回成功，详情里的状态是已撤回，活动记录有撤回说明，并且再次撤回被拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-portal-withdraw-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-portal-withdraw-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-portal-withdraw-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-withdraw-script'],
            script: Now.include('./portal-withdraw.server.js'),
        })
        atf.server.recordValidation({
            $id: Now.ID['t-portal-withdraw-check'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=withdrawn`,
        })
    }
)

export const portalRejectTest = Test(
    {
        $id: Now.ID['test-portal-reject'],
        name: 'Portal：审批人拒绝并填写理由',
        description:
            '员工提交请假申请，直属上级调用 LeavePortal 拒绝并填写理由：断言待办里有这条、拒绝成功、再次审批被拒绝；审批流程把状态改成已拒绝后，申请人看到的活动记录里有拒绝理由和中文的审批结果，没有 ServiceNow 自动写的英文句子。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-portal-reject-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-portal-reject-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-portal-reject-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-reject-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-portal-reject-as-manager'], user: manager.user })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-reject-decide'],
            script: Now.include('./portal-reject-decide.server.js'),
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-reject-wait-result'],
            script: Now.include('./wait-for-approval-result.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-portal-reject-as-employee-again'], user: employee.user })
        atf.server.recordValidation({
            $id: Now.ID['t-portal-reject-check-rejected'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=rejected`,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-reject-check-activity'],
            script: Now.include('./portal-reject-check.server.js'),
        })
    }
)

export const portalNoBypassTest = Test(
    {
        $id: Now.ID['test-portal-no-bypass'],
        name: 'Portal：别人的请假申请读不到、撤回不了、审批不了',
        description:
            '员工提交请假申请后，另一名员工调用 LeavePortal：断言详情读不到、撤回和审批都被拒绝、不算审批人、自己的列表是空的，并且这条请假申请仍然是待审批。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-portal-no-bypass-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const other = atf.server.createUser({
            $id: Now.ID['t-portal-no-bypass-user-other'],
            firstName: 'ATF',
            lastName: 'Other Employee',
            fieldValues: { manager: manager.user },
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-portal-no-bypass-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-portal-no-bypass-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-no-bypass-wait-requested'],
            script: Now.include('./wait-for-approval-request.server.js'),
        })
        atf.server.impersonate({ $id: Now.ID['t-portal-no-bypass-as-other'], user: other.user })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-no-bypass-script'],
            script: Now.include('./portal-no-bypass.server.js'),
        })
        // 另一名员工按查询规则查不到这条记录，所以切回申请人再核对状态。
        atf.server.impersonate({ $id: Now.ID['t-portal-no-bypass-as-employee-again'], user: employee.user })
        atf.server.recordValidation({
            $id: Now.ID['t-portal-no-bypass-check'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
            enforceSecurity: false,
        })
    }
)

export const portalPendingCountTest = Test(
    {
        $id: Now.ID['test-portal-pending-count'],
        name: 'Portal：页头「待我审批」的角标数量',
        description:
            '同一名员工提交两条日期不重叠的请假申请，直属上级调用 LeavePortal：断言待办数量是 2，处理掉一条后是 1。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-portal-pending-count-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-portal-pending-count-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-portal-pending-count-insert-leave-1'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-portal-pending-count-insert-leave-2'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-10', end_date: '2031-03-11', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.impersonate({ $id: Now.ID['t-portal-pending-count-as-manager'], user: manager.user })
        atf.server.runServerSideScript({
            $id: Now.ID['t-portal-pending-count-script'],
            script: Now.include('./portal-pending-count.server.js'),
        })
    }
)
