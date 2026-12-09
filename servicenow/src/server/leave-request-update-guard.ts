import { gs, GlideRecord, GlideDateTime } from '@servicenow/glide'
import { STATUS_LABELS, syncTaskState } from './leave-status.ts'

/**
 * 提交后不能修改的字段：申请内容，提交时由服务器端规则写入的申请人、摘要和审批人，
 * 以及记录所在的表（改 sys_class_name 会把记录移出请假申请表）。
 */
const LOCKED_FIELDS = [
    'leave_type',
    'start_date',
    'end_date',
    'reason',
    'opened_by',
    'short_description',
    'assigned_to',
    'assignment_group',
    'hr_approvers',
    'routing_note',
    'sys_class_name',
]

/**
 * 跟着请假申请的状态一起变的字段，只由服务器端规则改，调用方不能直接改。
 * 这条规则执行时（before，order 100），本次更新里跟着状态变的那一步还没有发生，所以这里看到的变化都来自调用方。
 */
const DERIVED_FIELDS = ['state', 'active']

function hasChanged(current: GlideRecord, previous: GlideRecord, field: string): boolean {
    return String(current.getValue(field) || '') !== String(previous.getValue(field) || '')
}

/** 审批流程以 system 用户的身份运行。 */
function isApprovalFlow(): boolean {
    return gs.getUserName() === 'system'
}

/** 往活动记录里写一句话。journal 类型的字段要用属性赋值，setValue 不会生成活动记录。 */
function addComment(current: GlideRecord, text: string) {
    ;(current as unknown as { comments: string }).comments = text
}

/**
 * 检查当前登录的用户能不能撤回这条请假申请。能撤回返回空字符串，不能撤回返回原因。
 * 只有申请人本人可以撤回：待审批的随时可以撤回，已批准的只能在开始日期之前撤回。
 * 请假 Portal 在撤回之前也调用这里，用来把原因显示给申请人；真正的拦截仍然是下面的更新规则。
 *
 * @param current 请假申请
 * @param from 撤回之前的状态
 */
export function findWithdrawError(current: GlideRecord, from: string): string {
    if (gs.getUserID() !== String(current.getValue('opened_by'))) {
        return '只有申请人本人可以撤回请假申请。'
    }
    if (from === 'pending') {
        return ''
    }
    if (from === 'approved') {
        // 今天按当前登录用户的时区算：用户记录上设了时区用用户的，没设用实例的时区。
        const today = new GlideDateTime().getLocalDate().getByFormat('yyyy-MM-dd')
        const startDate = String(current.getValue('start_date'))
        return startDate > today
            ? ''
            : '已批准的请假申请只能在开始日期之前撤回。这条请假申请的开始日期是 ' + startDate + '。'
    }
    return '这条请假申请的状态是' + (STATUS_LABELS[from] || from) + '，不能撤回。'
}

/**
 * 检查一次更新是否合规。合规返回空字符串，不合规返回原因。
 * - 内容提交后不能修改。提交时确定的摘要和审批人也不能改。
 * - 跟着状态走的 state 和 active 不能直接改。
 * - 待审批改成已批准或已拒绝，只有审批流程可以做。
 * - 撤回只有申请人本人可以做：待审批的随时可以撤回，已批准的只能在开始日期之前撤回。
 * - 其他的状态变化一律拒绝。
 */
function findUpdateError(current: GlideRecord, previous: GlideRecord, from: string, to: string): string {
    for (const field of LOCKED_FIELDS) {
        if (hasChanged(current, previous, field)) {
            return '请假申请提交后内容不能修改。要改日期或请假类型，请撤回后重新提交。'
        }
    }
    for (const field of DERIVED_FIELDS) {
        if (hasChanged(current, previous, field)) {
            return '请假申请的状态只能由审批流程和撤回改变，不能直接修改 state 或 active 字段。'
        }
    }
    if (from === to) {
        return ''
    }
    if (to === 'approved' || to === 'rejected') {
        return from === 'pending' && isApprovalFlow() ? '' : '只有审批流程可以把待审批的请假申请改成已批准或已拒绝。'
    }
    if (to === 'withdrawn') {
        return findWithdrawError(current, from)
    }
    return '请假申请的状态不能改成' + (STATUS_LABELS[to] || to) + '。'
}

/** 请假申请更新之前执行。Service Portal 上的撤回和接口发来的更新都经过这里。 */
export function guardLeaveRequestUpdate(current: GlideRecord, previous: GlideRecord) {
    const from = String(previous.getValue('leave_status') || '')
    const to = String(current.getValue('leave_status') || '')

    const error = findUpdateError(current, previous, from, to)
    if (error) {
        gs.addErrorMessage(error)
        current.setAbortAction(true)
        return
    }
    if (from === to) {
        return
    }

    syncTaskState(current)
    if (to === 'withdrawn') {
        addComment(current, '申请人撤回了请假申请。撤回前的状态：' + (STATUS_LABELS[from] || from) + '。')
        if (from === 'pending') {
            current.setValue('approval', 'cancelled')
        }
    }
}

/**
 * 请假申请更新之后执行。待审批的请假申请被撤回时，把还在等待的审批记录取消，
 * 审批人的待办里不再出现这条请假申请，审批流程随之结束。
 * 撤回会让记录变成 inactive，ServiceNow 自带的规则「Moot Approvals Upon Cancellation」这时也会把
 * 等待中的审批改成 No Longer Required。两条规则的 order 相同，执行顺序不固定：自带规则先执行时，
 * 这里查不到等待中的审批，什么也不做。
 */
export function cancelApprovalsOnWithdraw(current: GlideRecord, previous: GlideRecord) {
    const from = String(previous.getValue('leave_status') || '')
    const to = String(current.getValue('leave_status') || '')
    if (to !== 'withdrawn' || from !== 'pending') {
        return
    }
    const approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('sysapproval', current.getUniqueValue())
    approval.addQuery('state', 'requested')
    approval.query()
    while (approval.next()) {
        approval.setValue('state', 'cancelled')
        approval.update()
    }
}
