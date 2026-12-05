import { Test } from '@servicenow/sdk/core'
import { hrApprovalGroup } from '../hr-approval-group.now'

// 审批人的确定规则的 4 种情况。规则见 docs/approver-routing.md，代码在 src/server/approver-routing.ts。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const routeToManagerTest = Test(
    {
        $id: Now.ID['test-route-manager'],
        name: '审批人：直属上级有效',
        description:
            '员工的直属上级有效时提交请假申请，断言审批人是直属上级，审批组、HR 审批人和转审说明都为空。',
        failOnServerError: true,
    },
    (atf) => {
        const manager = atf.server.createUser({
            $id: Now.ID['t-route-manager-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-route-manager-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-route-manager-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-route-manager-check-routing'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `assigned_to=${manager.user}^assignment_groupISEMPTY^hr_approversISEMPTY^routing_noteISEMPTY^leave_status=pending^state=1^opened_by=${employee.user}`,
        })
    }
)

export const routeToUpperManagerTest = Test(
    {
        $id: Now.ID['test-route-upper'],
        name: '审批人：直属上级已停用，转给上级的上级',
        description:
            '员工的直属上级已停用、上级的上级有效时提交请假申请，断言审批人是上级的上级，转审说明写明直属上级已停用。',
        failOnServerError: true,
    },
    (atf) => {
        const upper = atf.server.createUser({
            $id: Now.ID['t-route-upper-user-upper'],
            firstName: 'ATF',
            lastName: 'Upper',
            impersonate: false,
        })
        const manager = atf.server.createUser({
            $id: Now.ID['t-route-upper-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            fieldValues: { manager: upper.user, active: false },
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-route-upper-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-route-upper-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-route-upper-check-routing'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `assigned_to=${upper.user}^assignment_groupISEMPTY^routing_noteLIKE已停用^routing_noteLIKE上级的上级`,
        })
    }
)

export const routeBothInvalidTest = Test(
    {
        $id: Now.ID['test-route-both-invalid'],
        name: '审批人：两层上级都失效，转给 HR 请假审批组',
        description:
            '员工的直属上级和上级的上级都已停用时提交请假申请，断言审批转给 HR 请假审批组，HR 审批人里有组里的测试成员，转审说明写明原因。',
        failOnServerError: true,
    },
    (atf) => {
        const hrMember = atf.server.createUser({
            $id: Now.ID['t-route-both-invalid-user-hrmember'],
            firstName: 'ATF',
            lastName: 'HR',
            groups: [hrApprovalGroup],
            impersonate: false,
        })
        const upper = atf.server.createUser({
            $id: Now.ID['t-route-both-invalid-user-upper'],
            firstName: 'ATF',
            lastName: 'Upper',
            fieldValues: { active: false },
            impersonate: false,
        })
        const manager = atf.server.createUser({
            $id: Now.ID['t-route-both-invalid-user-manager'],
            firstName: 'ATF',
            lastName: 'Manager',
            fieldValues: { manager: upper.user, active: false },
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-route-both-invalid-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            fieldValues: { manager: manager.user },
            impersonate: true,
        })
        // ATF 的校验步骤不支持跨表条件（assignment_group.name），所以先查出 HR 请假审批组的 sys_id。
        const hrGroup = atf.server.recordQuery({
            $id: Now.ID['t-route-both-invalid-find-hr-group'],
            table: 'sys_user_group',
            fieldValues: 'name=HR 请假审批组',
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-route-both-invalid-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-route-both-invalid-check-routing'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `assigned_toISEMPTY^assignment_group=${hrGroup.first_record}^hr_approversLIKE${hrMember.user}^routing_noteLIKE上级的上级也无法审批`,
        })
    }
)

export const routeNoManagerTest = Test(
    {
        $id: Now.ID['test-route-no-manager'],
        name: '审批人：没有上级，转给 HR 请假审批组',
        description:
            '员工没有登记直属上级时提交请假申请，断言审批转给 HR 请假审批组，HR 审批人里有组里的测试成员，转审说明写明没有登记直属上级。',
        failOnServerError: true,
    },
    (atf) => {
        const hrMember = atf.server.createUser({
            $id: Now.ID['t-route-no-manager-user-hrmember'],
            firstName: 'ATF',
            lastName: 'HR',
            groups: [hrApprovalGroup],
            impersonate: false,
        })
        atf.server.createUser({
            $id: Now.ID['t-route-no-manager-user-employee'],
            firstName: 'ATF',
            lastName: 'Employee',
            impersonate: true,
        })
        // ATF 的校验步骤不支持跨表条件（assignment_group.name），所以先查出 HR 请假审批组的 sys_id。
        const hrGroup = atf.server.recordQuery({
            $id: Now.ID['t-route-no-manager-find-hr-group'],
            table: 'sys_user_group',
            fieldValues: 'name=HR 请假审批组',
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-route-no-manager-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-route-no-manager-check-routing'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `assigned_toISEMPTY^assignment_group=${hrGroup.first_record}^hr_approversLIKE${hrMember.user}^routing_noteLIKE没有登记直属上级`,
        })
    }
)
