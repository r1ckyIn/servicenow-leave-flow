import { Test } from '@servicenow/sdk/core'
import { hrApprovalGroup } from '../hr-approval-group.now'

// HR 请假审批组的两种特殊情况：申请人是组员；组里没有其他成员。
// 写法上的约定：
// - 每个测试自己建测试用户，不用实例上已有的用户。测试结束后 ATF 会把测试中建的数据全部回滚。
// - 往请假申请表插入和更新时跳过访问控制规则（enforceSecurity: false）。ATF 在检查访问控制规则的模式下
//   用 initialize() 准备新记录，这样准备的记录不算新记录，字段值会被丢掉（在 PDI 上实测过）。
//   这些测试测的是 Business Rule，访问控制规则由「提交后没有写权限」和「查询范围」两个测试单独覆盖。
// - Fluent 文件里不能定义函数，所以每个测试的步骤都完整写出。

export const hrApplicantExcludedTest = Test(
    {
        $id: Now.ID['test-hr-self-excluded'],
        name: 'HR 请假审批组：申请人是组员时本人收不到审批',
        description:
            'HR 请假审批组的成员没有上级，提交请假申请时，断言 HR 审批人里有组里的另一名测试成员，没有申请人本人。',
        failOnServerError: true,
    },
    (atf) => {
        const otherMember = atf.server.createUser({
            $id: Now.ID['t-hr-self-excluded-user-othermember'],
            firstName: 'ATF',
            lastName: 'HR Other',
            groups: [hrApprovalGroup],
            impersonate: false,
        })
        const employee = atf.server.createUser({
            $id: Now.ID['t-hr-self-excluded-user-employee'],
            firstName: 'ATF',
            lastName: 'HR Applicant',
            groups: [hrApprovalGroup],
            impersonate: true,
        })
        // ATF 的校验步骤不支持跨表条件（assignment_group.name），所以先查出 HR 请假审批组的 sys_id。
        const hrGroup = atf.server.recordQuery({
            $id: Now.ID['t-hr-self-excluded-find-hr-group'],
            table: 'sys_user_group',
            fieldValues: 'name=HR 请假审批组',
        })
        const leave = atf.server.recordInsert({
            $id: Now.ID['t-hr-self-excluded-insert-leave'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            enforceSecurity: false,
        })
        atf.server.recordValidation({
            $id: Now.ID['t-hr-self-excluded-check-routing'],
            table: 'x_2336017_leave_request',
            recordId: leave.record_id,
            fieldValues: `assignment_group=${hrGroup.first_record}^hr_approversLIKE${otherMember.user}^hr_approversNOT LIKE${employee.user}`,
        })
    }
)

export const hrNoOtherMemberTest = Test(
    {
        $id: Now.ID['test-hr-no-other-member'],
        name: 'HR 请假审批组：组里没有其他成员时提交被拒绝',
        description:
            '先把 HR 请假审批组里原有的那名演示成员移出（测试结束后回滚），组里只剩申请人本人，断言申请人提交请假申请被拒绝。前提是组里原本只有随应用安装的一名演示成员。',
        failOnServerError: true,
    },
    (atf) => {
        const employee = atf.server.createUser({
            $id: Now.ID['t-hr-no-other-member-user-employee'],
            firstName: 'ATF',
            lastName: 'HR Applicant',
            groups: [hrApprovalGroup],
            impersonate: false,
        })
        const otherMembership = atf.server.recordQuery({
            $id: Now.ID['t-hr-no-other-member-find-other-member'],
            table: 'sys_user_grmember',
            fieldValues: `group.name=HR 请假审批组^user!=${employee.user}`,
        })
        atf.server.recordDelete({
            $id: Now.ID['t-hr-no-other-member-remove-other-member'],
            table: 'sys_user_grmember',
            recordId: otherMembership.first_record,
            enforceSecurity: false,
        })
        atf.server.impersonate({ $id: Now.ID['t-hr-no-other-member-as-employee'], user: employee.user })
        atf.server.recordInsert({
            $id: Now.ID['t-hr-no-other-member-insert-rejected'],
            table: 'x_2336017_leave_request',
            fieldValues: { leave_type: 'annual', start_date: '2031-03-03', end_date: '2031-03-04', reason: 'ATF 测试' },
            assert: 'record_not_inserted',
            enforceSecurity: false,
        })
    }
)
