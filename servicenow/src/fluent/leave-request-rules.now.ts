import { BusinessRule } from '@servicenow/sdk/core'
import { setLeaveRequestDefaults } from '../server/leave-request-defaults'
import { validateLeaveRequestOnInsert } from '../server/leave-request-validation'
import { guardLeaveRequestUpdate, cancelApprovalsOnWithdraw } from '../server/leave-request-update-guard'
import { restrictLeaveRequestQuery } from '../server/leave-request-access'

// 请假申请表上的服务器端规则。Service Portal 提交和接口提交都经过这里。

// 插入之前，第一步：固定申请人和初始状态，生成摘要，确定审批人。
BusinessRule({
    $id: Now.ID['leave-request-set-defaults'],
    name: '请假申请：提交时的默认值',
    table: 'x_2336017_leave_request',
    when: 'before',
    action: ['insert'],
    order: 50,
    script: setLeaveRequestDefaults,
})

// 插入之前，第二步：两条业务校验。不通过就拒绝插入并给出原因。
BusinessRule({
    $id: Now.ID['leave-request-validate'],
    name: '请假申请：提交时的校验',
    table: 'x_2336017_leave_request',
    when: 'before',
    action: ['insert'],
    order: 100,
    script: validateLeaveRequestOnInsert,
})

// 更新之前：内容不能改；状态只能由审批流程和撤回规则改变。
BusinessRule({
    $id: Now.ID['leave-request-guard-update'],
    name: '请假申请：修改和撤回的规则',
    table: 'x_2336017_leave_request',
    when: 'before',
    action: ['update'],
    order: 100,
    script: guardLeaveRequestUpdate,
})

// 更新之后：待审批的请假申请被撤回时，取消还在等待的审批。
// ServiceNow 自带的规则「Moot Approvals Upon Cancellation」在记录变成 inactive 时也会处理这些审批，这一条是兜底。
BusinessRule({
    $id: Now.ID['leave-request-cancel-approvals'],
    name: '请假申请：撤回时取消审批',
    table: 'x_2336017_leave_request',
    when: 'after',
    action: ['update'],
    order: 100,
    script: cancelApprovalsOnWithdraw,
})

// 查询之前：没有权限的人查不到别人的请假申请，页面上也不会出现「有几行被隐藏」的提示。
BusinessRule({
    $id: Now.ID['leave-request-restrict-query'],
    name: '请假申请：查询范围',
    table: 'x_2336017_leave_request',
    when: 'before',
    action: ['query'],
    order: 100,
    script: restrictLeaveRequestQuery,
})
