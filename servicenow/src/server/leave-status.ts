import { GlideRecord } from '@servicenow/glide'

/** 请假申请的四种状态和页面上显示的文字。存储值和 leave_status 字段的下拉选项一致。 */
export const STATUS_LABELS: Record<string, string> = {
    pending: '待审批',
    approved: '已批准',
    rejected: '已拒绝',
    withdrawn: '已撤回',
}

/** 占用日期的状态。占用日期的请假申请参与日期重叠校验。 */
export const OCCUPYING_STATUSES = 'pending,approved'

/**
 * 请假申请的状态对应到 Task 表自带的 state 字段的值。
 * Service Portal 的「Requests」列表显示的是 state 字段，并且按 state 区分处理中和已结束，
 * 所以每次状态变化都把 state 一起改掉。state 的文字在 leave-request-table.now.ts 里改成了中文。
 */
const STATUS_TO_TASK_STATE: Record<string, string> = {
    pending: '1',
    approved: '3',
    rejected: '4',
    withdrawn: '7',
}

export function syncTaskState(current: GlideRecord) {
    const taskState = STATUS_TO_TASK_STATE[String(current.getValue('leave_status') || '')]
    if (taskState) {
        current.setValue('state', taskState)
    }
}
