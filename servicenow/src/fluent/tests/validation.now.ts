import { Test } from '@servicenow/sdk/core'

// 提交时的校验：必填项、请假类型，以及两条业务校验。代码在 src/server/leave-request-validation.ts。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const missingReasonTest = Test(
    {
        $id: Now.ID['test-valid-missing-reason'],
        name: '提交时的校验：缺少请假原因被拒绝',
        description:
            '员工提交一条没有请假原因的请假申请，断言插入被拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-missing-reason-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-missing-reason-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-missing-reason-insert-rejected'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
    }
)

export const missingDateTest = Test(
    {
        $id: Now.ID['test-valid-missing-date'],
        name: '提交时的校验：缺少结束日期被拒绝',
        description:
            '员工提交一条没有结束日期的请假申请，断言插入被拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-missing-date-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-missing-date-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-missing-date-insert-rejected'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', reason: 'ATF 测试' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
    }
)

export const invalidLeaveTypeTest = Test(
    {
        $id: Now.ID['test-valid-bad-type'],
        name: '提交时的校验：请假类型无效被拒绝',
        description:
            '员工提交一条请假类型不在年假、病假、事假之内的请假申请，断言插入被拒绝。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-bad-type-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-bad-type-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-bad-type-insert-rejected'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'unknown', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
    }
)

export const endBeforeStartTest = Test(
    {
        $id: Now.ID['test-valid-end-before-start'],
        name: '提交时的校验：结束日期早于开始日期被拒绝',
        description:
            '员工提交一条结束日期早于开始日期的请假申请，断言插入被拒绝；同一天开始和结束的请假申请可以插入。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-end-before-start-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-end-before-start-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-end-before-start-insert-rejected'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-05', end_date: '2031-03-04', reason: 'ATF 测试' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
        const sameDay = atf.server.recordInsert({
            $id: Now.ID['t-valid-end-before-start-insert-sameday'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-05', end_date: '2031-03-05', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-valid-end-before-start-check-same-day'],
            table: 'x_2336017_leave_request',
            recordId: sameDay.record_id,
            fieldValues: `leave_status=pending`,
        })
    }
)

export const overlapTest = Test(
    {
        $id: Now.ID['test-valid-overlap'],
        name: '提交时的校验：日期重叠被拒绝',
        description:
            '员工先提交 3 月 3 日至 5 日的请假申请，再提交 3 月 5 日至 6 日的，断言第二条因为有一天相同被拒绝；紧接着的 3 月 6 日至 7 日可以插入。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-overlap-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-overlap-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-overlap-insert-first'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-05', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordInsert({
            $id: Now.ID['t-valid-overlap-insert-overlapping'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-05', end_date: '2031-03-06', reason: 'ATF 测试' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
        const adjacent = atf.server.recordInsert({
            $id: Now.ID['t-valid-overlap-insert-adjacent'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-06', end_date: '2031-03-07', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-valid-overlap-check-adjacent'],
            table: 'x_2336017_leave_request',
            recordId: adjacent.record_id,
            fieldValues: `leave_status=pending`,
        })
    }
)

export const overlapWithdrawnTest = Test(
    {
        $id: Now.ID['test-valid-overlap-withdrawn'],
        name: '提交时的校验：和已撤回的请假申请重叠时允许',
        description:
            '员工提交一条请假申请后撤回，再提交同样日期的请假申请，断言第二条可以插入，因为已撤回的请假申请不占用日期。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-valid-overlap-withdrawn-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-valid-overlap-withdrawn-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const first = atf.server.recordInsert({
            $id: Now.ID['t-valid-overlap-withdrawn-insert-first'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-05', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordUpdate({
            $id: Now.ID['t-valid-overlap-withdrawn-update-withdraw'],
            table: 'x_2336017_leave_request',
            recordId: first.record_id,
            fieldValues: { leave_status: 'withdrawn' },
            enforceSecurity: false,
        })
        const second = atf.server.recordInsert({
            $id: Now.ID['t-valid-overlap-withdrawn-insert-second'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-05', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-valid-overlap-withdrawn-check-second'],
            table: 'x_2336017_leave_request',
            recordId: second.record_id,
            fieldValues: `leave_status=pending`,
        })
    }
)
