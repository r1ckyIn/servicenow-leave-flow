import { gs, GlideRecord, GlideRecordSecure, GlideAggregate, GlideDate } from '@servicenow/glide'
import { HR_GROUP_NAME } from './approver-routing.ts'
import { STATUS_LABELS } from './leave-status.ts'
import { LEAVE_TYPE_LABELS } from './leave-request-defaults.ts'
import { checkLeaveDatesForCurrentUser } from './leave-request-client-check.ts'
import { findWithdrawError } from './leave-request-update-guard.ts'

/**
 * 请假 Portal（/leave）的服务器一侧。四个页面的 widget 只调用这里的函数。
 * 这里不放业务规则：能不能看由请假申请表的访问控制规则和查询规则决定，
 * 能不能提交、撤回、改状态由请假申请表上的 Business Rule 决定。
 * 读请假申请一律用 GlideRecordSecure，访问控制规则照常生效。
 */

const TABLE = 'x_2336017_leave_request'
const APP_NAME = '请假应用'
const LIST_LIMIT = 200
/** 页头下拉里最多列几条待办。 */
const MENU_LIMIT = 10

/**
 * ServiceNow 自动写进活动记录的英文句子，都以 system 的身份写入。页面不显示它们，改由审批记录生成中文条目。
 * 只按整句匹配、只看 system 写的记录，人写的评论里碰巧有这些词时不受影响。
 */
const PLATFORM_SENTENCE = /^.+ requested to approve task$|^.+ (approved|rejected) the task( by impersonating .+)?$/

export interface LeaveRow {
    sys_id: string
    number: string
    title: string
    status: string
    status_label: string
    applicant: string
    approver: string
    created: string
}

export interface ActivityEntry {
    who: string
    text: string
    time: string
}

export interface ActionResult {
    ok: boolean
    error: string
}

/** 日期时间按当前用户的格式和时区显示，去掉秒。 */
function shortTime(displayed: string): string {
    return displayed.replace(/(\d{1,2}:\d{2}):\d{2}/, '$1')
}

function approverName(gr: GlideRecord): string {
    // 没有角色的用户读不到用户组，所以转给 HR 请假审批组时直接写组名。
    return gr.getDisplayValue('assigned_to') || (gr.getValue('hr_approvers') ? HR_GROUP_NAME : '')
}

function toRow(gr: GlideRecord): LeaveRow {
    const status = String(gr.getValue('leave_status') || '')
    return {
        sys_id: gr.getUniqueValue(),
        number: String(gr.getValue('number') || ''),
        title: String(gr.getValue('short_description') || ''),
        status: status,
        status_label: STATUS_LABELS[status] || status,
        applicant: gr.getDisplayValue('opened_by'),
        approver: approverName(gr),
        created: shortTime(gr.getDisplayValue('sys_created_on')),
    }
}

/** 等待当前用户处理的、请假申请的审批记录。 */
function myPendingApprovals(limit: number): GlideRecord {
    const approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('approver', gs.getUserID())
    approval.addQuery('state', 'requested')
    approval.addQuery('source_table', TABLE)
    approval.orderBy('sys_created_on')
    approval.setLimit(limit)
    return approval
}

/** 等待当前用户审批的请假申请有几条。页头上的角标用这个数，不受列表条数上限的影响。 */
export function countMyPendingApprovals(): number {
    const count = new GlideAggregate('sysapproval_approver')
    count.addQuery('approver', '=', gs.getUserID())
    count.addQuery('state', '=', 'requested')
    count.addQuery('source_table', '=', TABLE)
    count.addAggregate('COUNT', 'sys_id')
    count.query()
    return count.next() ? Number(count.getAggregate('COUNT', 'sys_id')) : 0
}

/**
 * 导航上的「待我审批」对谁显示：名下有过请假申请的审批记录（不论状态），或者是 HR 请假审批组的成员。
 */
export function isLeaveApprover(): boolean {
    if (gs.getUser().isMemberOf(HR_GROUP_NAME)) {
        return true
    }
    const approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('approver', gs.getUserID())
    approval.addQuery('source_table', TABLE)
    approval.setLimit(1)
    approval.query()
    return approval.hasNext()
}

/** 当前用户提交的请假申请，从新到旧。 */
export function listMyLeaveRequests(): LeaveRow[] {
    const rows: LeaveRow[] = []
    const gr = new GlideRecordSecure(TABLE)
    gr.addQuery('opened_by', gs.getUserID())
    gr.orderByDesc('sys_created_on')
    gr.setLimit(LIST_LIMIT)
    gr.query()
    while (gr.next()) {
        rows.push(toRow(gr))
    }
    return rows
}

/**
 * 等待当前用户审批的请假申请，先提交的在前。
 *
 * @param forMenu 是 true 时只取页头下拉用的前几条
 */
export function listMyPendingApprovals(forMenu: boolean): LeaveRow[] {
    const rows: LeaveRow[] = []
    const approval = myPendingApprovals(forMenu ? MENU_LIMIT : LIST_LIMIT)
    approval.query()
    while (approval.next()) {
        const gr = new GlideRecordSecure(TABLE)
        if (gr.get(String(approval.getValue('sysapproval')))) {
            rows.push(toRow(gr))
        }
    }
    return rows
}

/** 这条请假申请上等待当前用户处理的审批记录。没有就返回 null。 */
function findMyPendingApproval(leaveId: string): GlideRecord | null {
    const approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('sysapproval', leaveId)
    approval.addQuery('approver', gs.getUserID())
    approval.addQuery('state', 'requested')
    // 只认请假申请的审批记录，别的表上的审批不能从这里处理。
    approval.addQuery('source_table', TABLE)
    approval.setLimit(1)
    approval.query()
    return approval.next() ? approval : null
}

/**
 * 活动记录：由请假申请和审批记录生成的中文条目，加上请假应用自己写的中文记录，从新到旧。
 * 时间只精确到秒，同一秒的条目按事情发生的先后排：提交、审批流程写的转审说明、发出审批、
 * 人写的记录（撤回说明、拒绝理由）、审批结果。
 */
function buildActivity(gr: GlideRecord): ActivityEntry[] {
    const leaveId = gr.getUniqueValue()
    const entries: { at: string; rank: number; entry: ActivityEntry }[] = []
    const add = (at: string, rank: number, who: string, text: string, time: string) => {
        entries.push({ at: at, rank: rank, entry: { who: who, text: text, time: shortTime(time) } })
    }

    add(
        String(gr.getValue('sys_created_on')),
        0,
        gr.getDisplayValue('opened_by'),
        '提交了请假申请。',
        gr.getDisplayValue('sys_created_on')
    )

    const journal = new GlideRecord('sys_journal_field')
    journal.addQuery('name', TABLE)
    journal.addQuery('element_id', leaveId)
    journal.addQuery('element', 'comments')
    journal.setLimit(LIST_LIMIT)
    journal.query()
    while (journal.next()) {
        const text = String(journal.getValue('value') || '')
        const author = String(journal.getValue('sys_created_by') || '')
        if (author === 'system' && PLATFORM_SENTENCE.test(text)) {
            continue
        }
        add(
            String(journal.getValue('sys_created_on')),
            author === 'system' ? 1 : 3,
            author === 'system' ? APP_NAME : userDisplayName(author),
            text,
            journal.getDisplayValue('sys_created_on')
        )
    }

    const sentTo: string[] = []
    let sentAt = ''
    let sentTime = ''
    const approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('sysapproval', leaveId)
    approval.orderBy('sys_created_on')
    approval.setLimit(LIST_LIMIT)
    approval.query()
    while (approval.next()) {
        const name = approval.getDisplayValue('approver')
        sentTo.push(name)
        if (!sentAt) {
            sentAt = String(approval.getValue('sys_created_on'))
            sentTime = approval.getDisplayValue('sys_created_on')
        }
        const state = String(approval.getValue('state') || '')
        if (state === 'approved' || state === 'rejected') {
            add(
                String(approval.getValue('sys_updated_on')),
                4,
                name,
                state === 'approved' ? '批准了请假申请。' : '拒绝了请假申请。',
                approval.getDisplayValue('sys_updated_on')
            )
        }
    }
    if (sentTo.length > 0) {
        add(sentAt, 2, APP_NAME, '审批已发给 ' + sentTo.join('、') + '。', sentTime)
    }

    entries.sort((a, b) => (a.at === b.at ? b.rank - a.rank : a.at < b.at ? 1 : -1))
    return entries.map((e) => e.entry)
}

function userDisplayName(userName: string): string {
    const user = new GlideRecord('sys_user')
    return user.get('user_name', userName) ? user.getDisplayValue('name') : userName
}

function listAttachments(leaveId: string): { sys_id: string; name: string }[] {
    const files: { sys_id: string; name: string }[] = []
    const attachment = new GlideRecord('sys_attachment')
    attachment.addQuery('table_name', TABLE)
    attachment.addQuery('table_sys_id', leaveId)
    attachment.orderBy('sys_created_on')
    attachment.setLimit(LIST_LIMIT)
    attachment.query()
    while (attachment.next()) {
        files.push({ sys_id: attachment.getUniqueValue(), name: String(attachment.getValue('file_name') || '') })
    }
    return files
}

/**
 * 一条请假申请的详情。当前用户按访问控制规则读不到这条记录时返回 null，
 * 不区分「不存在」和「没有权限」，页面因此不会泄露记录是否存在。
 */
export function getLeaveRequestDetail(leaveId: string) {
    const gr = new GlideRecordSecure(TABLE)
    if (!leaveId || !gr.get(leaveId)) {
        return null
    }
    const status = String(gr.getValue('leave_status') || '')
    return {
        row: toRow(gr),
        reason: String(gr.getValue('reason') || ''),
        attachments: listAttachments(leaveId),
        activity: buildActivity(gr),
        can_withdraw: findWithdrawError(gr, status) === '',
        can_approve: findMyPendingApproval(leaveId) !== null,
    }
}

/**
 * 撤回请假申请。能不能撤回由请假申请表上的「修改和撤回的规则」决定，这里先问一次原因，用来显示给申请人。
 */
export function withdrawLeaveRequest(leaveId: string): ActionResult {
    const gr = new GlideRecordSecure(TABLE)
    if (!leaveId || !gr.get(leaveId)) {
        return { ok: false, error: '没有找到这条请假申请，或者你没有权限查看。' }
    }
    const error = findWithdrawError(gr, String(gr.getValue('leave_status') || ''))
    if (error) {
        return { ok: false, error: error }
    }
    // 提交之后任何人都没有写权限，所以更新不能经过访问控制规则；规则由 Business Rule 把关。
    const record = new GlideRecord(TABLE)
    record.get(leaveId)
    record.setValue('leave_status', 'withdrawn')
    return record.update() ? { ok: true, error: '' } : { ok: false, error: '撤回没有成功。' }
}

/**
 * 批准或拒绝请假申请。只处理等待当前用户处理的那条审批记录，所以不是这条请假申请的审批人、
 * 或者审批已经结束时什么也改不了。审批记录改完后，审批流程把结果写回请假申请的状态。
 *
 * @param decision approved 或 rejected
 * @param reason 拒绝理由，选填。只在拒绝时用，填了就写成请假申请的一条活动记录
 */
export function decideLeaveApproval(leaveId: string, decision: string, reason: string): ActionResult {
    if (decision !== 'approved' && decision !== 'rejected') {
        return { ok: false, error: '审批结果只能是批准或拒绝。' }
    }
    const approval = leaveId ? findMyPendingApproval(leaveId) : null
    if (!approval) {
        return { ok: false, error: '审批没有成功。这条请假申请已经不在等待你审批，页面已更新为最新内容。' }
    }
    approval.setValue('state', decision)
    if (!approval.update()) {
        return { ok: false, error: '审批没有成功。' }
    }
    const text = String(reason || '').trim()
    if (decision === 'rejected' && text) {
        // 拒绝成功之后才写理由，审批没有成功时请假申请上不会留下一条拒绝理由。
        // 拒绝理由写成请假申请自己的一条活动记录，自带的页面和这里的详情页都能看到。
        // 写在审批记录上的评论不会出现在请假申请的活动记录里（在 PDI 上实测过）。
        // 只加评论、不改别的字段，「修改和撤回的规则」放行。journal 类型的字段要用属性赋值。
        const leave = new GlideRecord(TABLE)
        if (leave.get(leaveId)) {
            ;(leave as unknown as { comments: string }).comments = '拒绝理由：' + text
            leave.update()
        }
    }
    return { ok: true, error: '' }
}

/**
 * 表单的两条浏览器端校验。页面传来的日期是 yyyy-MM-dd，这里换成当前用户的显示格式，
 * 再交给现有的 checkLeaveDatesForCurrentUser，规则只有一处。
 */
export function checkLeaveDates(startDate: string, endDate: string): string[] {
    const toDisplayed = (value: string) => {
        const date = new GlideDate()
        date.setValue(value)
        return /^\d{4}-\d{2}-\d{2}$/.test(value) && date.getByFormat('yyyy-MM-dd') === value ? date.getDisplayValue() : ''
    }
    if (!startDate || !endDate) {
        return []
    }
    const start = toDisplayed(startDate)
    const end = toDisplayed(endDate)
    if (!start || !end) {
        return ['日期无法识别，请重新选择。']
    }
    return JSON.parse(checkLeaveDatesForCurrentUser(start, end)).errors
}

/** 表单提交用的 Record Producer。提交仍然走 Service Catalog 的接口。 */
export function findLeaveProducerId(): string {
    const producer = new GlideRecord('sc_cat_item_producer')
    producer.addQuery('table_name', TABLE)
    producer.addQuery('active', true)
    producer.setLimit(1)
    producer.query()
    return producer.next() ? producer.getUniqueValue() : ''
}

export const LEAVE_TYPES = Object.keys(LEAVE_TYPE_LABELS).map((value) => ({ value: value, label: LEAVE_TYPE_LABELS[value] }))
