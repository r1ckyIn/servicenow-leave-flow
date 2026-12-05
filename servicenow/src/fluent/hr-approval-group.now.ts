import { Record } from '@servicenow/sdk/core'

// HR 请假审批组。找不到有效上级的请假申请转给这个用户组，组内任意一人批准或拒绝。
// 组名要和 src/server/approver-routing.ts 里的 HR_GROUP_NAME 一致，审批人的确定规则按组名查找。
export const hrApprovalGroup = Record({
    $id: Now.ID['hr-leave-approval-group'],
    table: 'sys_user_group',
    data: {
        name: 'HR 请假审批组',
        description: '审批找不到有效上级的请假申请，并且可以查看全部请假申请',
        active: true,
    },
})

// 演示数据：把 PDI 自带的演示用户 Rebekah Lindboe 放进 HR 请假审批组。
// sys_id 用 now-sdk query sys_user -q 'user_name=rebekah.lindboe' 从实例查出。
Record({
    $id: Now.ID['hr-leave-approval-group-member-rebekah'],
    $meta: { installMethod: 'demo' },
    table: 'sys_user_grmember',
    data: {
        group: hrApprovalGroup,
        user: 'd6826bf03710200044e0bfc8bcbe5d9e',
    },
})
