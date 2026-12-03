import { gs, GlideRecord } from '@servicenow/glide'
import { resolveApprover } from './approver-routing.ts'
import { syncTaskState } from './leave-status.ts'

const LEAVE_TYPE_LABELS: Record<string, string> = {
    annual: '年假',
    sick: '病假',
    personal: '事假',
}

/**
 * 请假申请插入之前执行。Service Portal 提交和接口提交都经过这里。
 * - 申请人一律记为当前登录的用户，调用方传入的值不算数。
 * - 状态一律从待审批开始，调用方不能直接插入一条已批准的请假申请。
 * - 摘要按「请假类型 开始日期 至 结束日期」生成，审批页面和列表显示的就是这一行。
 * - 审批人在这里确定一次，写进 assigned_to 或 assignment_group，审批流程照着发审批。
 */
export function setLeaveRequestDefaults(current: GlideRecord) {
    const applicantId = gs.getUserID()
    current.setValue('opened_by', applicantId)
    current.setValue('leave_status', 'pending')
    syncTaskState(current)

    const leaveType = String(current.getValue('leave_type') || '')
    const typeLabel = LEAVE_TYPE_LABELS[leaveType] || leaveType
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
    current.setValue('routing_note', decision.note)
}
