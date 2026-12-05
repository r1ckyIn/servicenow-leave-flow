import { gs, GlideRecord } from '@servicenow/glide'
import { resolveApprover } from './approver-routing.ts'
import { syncTaskState } from './leave-status.ts'

/** 请假类型的存储值和页面上显示的文字。和 leave_type 字段的下拉选项一致。 */
export const LEAVE_TYPE_LABELS: Record<string, string> = {
    annual: '年假',
    sick: '病假',
    personal: '事假',
}

/** 一个值是不是有效的请假类型。不直接用 LEAVE_TYPE_LABELS[value] 判断，constructor 这类对象自带的属性名会被当成有效值。 */
export function isLeaveType(value: string): boolean {
    return Object.keys(LEAVE_TYPE_LABELS).includes(value)
}

/**
 * 请假申请插入之前执行。Service Portal 提交和接口提交都经过这里。
 * - 申请人一律记为当前登录的用户，调用方传入的值不算数。
 * - 状态一律从待审批开始，调用方不能直接插入一条已批准的请假申请。跟着状态走的 state 和 active 同样从头开始。
 * - 摘要按「请假类型 开始日期 至 结束日期」生成，审批页面和列表显示的就是这一行。
 * - 审批人在这里确定一次：落在某一个人身上时写进 assigned_to；转给 HR 请假审批组时，
 *   组写进 assignment_group，收到审批的组员写进 hr_approvers。审批流程照着发审批。
 */
export function setLeaveRequestDefaults(current: GlideRecord) {
    const applicantId = gs.getUserID()
    current.setValue('opened_by', applicantId)
    current.setValue('leave_status', 'pending')
    current.setValue('active', true)
    syncTaskState(current)

    const leaveType = String(current.getValue('leave_type') || '')
    const typeLabel = isLeaveType(leaveType) ? LEAVE_TYPE_LABELS[leaveType] : leaveType
    const startDate = current.getValue('start_date')
    const endDate = current.getValue('end_date')
    current.setValue('short_description', typeLabel + ' ' + startDate + ' 至 ' + endDate)

    const decision = resolveApprover(applicantId)
    if (decision.error) {
        gs.addErrorMessage(decision.error)
        current.setAbortAction(true)
        return
    }
    current.setValue('assigned_to', decision.userId)
    current.setValue('assignment_group', decision.groupId)
    current.setValue('hr_approvers', decision.hrApproverIds)
    current.setValue('routing_note', decision.note)
}
