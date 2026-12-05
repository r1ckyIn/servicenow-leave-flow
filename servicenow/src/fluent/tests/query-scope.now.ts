import { Test } from '@servicenow/sdk/core'
import { hrApprovalGroup } from '../hr-approval-group.now'

// 查询范围：读规则加上查询规则。代码在 leave-request-acls.now.ts 和 src/server/leave-request-access.ts。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const queryScopeTest = Test(
    {
        $id: Now.ID['test-scope-visibility'],
        name: '查询范围：员工、审批人、HR 请假审批组的成员',
        description:
            '员工提交请假申请后，分别以另一名员工、审批人、HR 请假审批组的成员的身份按访问控制规则读这条记录，断言另一名员工读不到，申请人、审批人和 HR 请假审批组的成员读得到。',
        failOnServerError: true,
    },
    (atf) => {
        const hrMember = atf.server.createUser({
            $id: Now.ID['t-scope-visibility-user-hrmember'],
            firstName: 'ATF',
            lastName: 'HR',
            groups: [hrApprovalGroup],
            impersonate: false,
        })
        const manager = atf.server.createUser({
            $id: Now.ID['t-scope-visibility-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const other = atf.server.createUser({
            $id: Now.ID['t-scope-visibility-user-other'],
            firstName: 'ATF',
            lastName: 'Other Employee',
            fieldValues: { manager: manager.user },
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-scope-visibility-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-scope-visibility-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-scope-visibility-check-applicant'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
        })
        atf.server.impersonate({ $id: Now.ID['t-scope-visibility-as-other'], user: other.user })
        atf.server.recordValidation({
            $id: Now.ID['t-scope-visibility-check-other-employee'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
            assert: 'record_not_found',
        })
        atf.server.impersonate({ $id: Now.ID['t-scope-visibility-as-manager'], user: manager.user })
        atf.server.recordValidation({
            $id: Now.ID['t-scope-visibility-check-approver'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
        })
        atf.server.impersonate({ $id: Now.ID['t-scope-visibility-as-hr'], user: hrMember.user })
        atf.server.recordValidation({
            $id: Now.ID['t-scope-visibility-check-hr-member'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `leave_status=pending`,
        })
    }
)
