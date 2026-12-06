import { gs, GlideRecord, GlideRecordSecure, GlideSysAttachment } from '@servicenow/glide'
import { CatItem } from '@servicenow/glide/sn_sc'
import { LEAVE_TYPE_LABELS, isLeaveType } from './leave-request-defaults.ts'
import { STATUS_LABELS } from './leave-status.ts'
import { findLeaveRequestErrors } from './leave-request-validation.ts'
import { findWithdrawError } from './leave-request-update-guard.ts'
import { findLeaveProducerId, getLeaveRequestDetail, withdrawLeaveRequest } from './leave-portal.ts'
import type { DraftCard } from './agent-transcript.ts'

/**
 * 请假代理 Agent 的工具在 ServiceNow 一侧的实现。全部以当前登录的员工的身份执行：
 * 读请假申请用 GlideRecordSecure，访问控制规则照常生效；提交走 Record Producer，撤回调用请假 Portal 的函数。
 * 所以请假代理 Agent 和请假 Portal 的页面受同样的服务器端检查，规则只有一处。
 */

const TABLE = 'x_2336017_leave_request'
/** 文件暂存的位置。和请假 Portal 的表单一样，文件先挂在 sc_cart_item 加一个编号上，提交时转到请假申请上。 */
const STAGING_TABLE = 'sc_cart_item'
const LIST_LIMIT = 30
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']

export interface StagedFile {
    id: string
    name: string
    size: number
    type: string
}

export interface ToolResult {
    isError: boolean
    body: { [key: string]: unknown }
}

function fail(errors: string[], extra?: { [key: string]: unknown }): ToolResult {
    const body: { [key: string]: unknown } = { ok: false, errors: errors }
    for (const key in extra || {}) {
        body[key] = (extra as { [key: string]: unknown })[key]
    }
    return { isError: true, body: body }
}

/** yyyy-MM-dd 是不是一个真实存在的日期。 */
function isRealDate(value: string): boolean {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!m) {
        return false
    }
    const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    return date.getUTCFullYear() === Number(m[1]) && date.getUTCMonth() === Number(m[2]) - 1 && date.getUTCDate() === Number(m[3])
}

export function weekdayOf(value: string): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    return m ? WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()] : ''
}

function withWeekday(value: string): string {
    return value + '（' + weekdayOf(value) + '）'
}

/** 暂存在某个位置上的文件。只有上传的人自己看得到（在 PDI 上实测过），这里不另外检查是谁传的。 */
export function listStagedFiles(guid: string): StagedFile[] {
    const files: StagedFile[] = []
    const attachment = new GlideRecord('sys_attachment')
    attachment.addQuery('table_name', STAGING_TABLE)
    attachment.addQuery('table_sys_id', guid)
    attachment.orderBy('sys_created_on')
    attachment.query()
    while (attachment.next()) {
        files.push({
            id: attachment.getUniqueValue(),
            name: String(attachment.getValue('file_name') || ''),
            size: Number(attachment.getValue('size_bytes') || 0),
            type: String(attachment.getValue('content_type') || ''),
        })
    }
    return files
}

export function deleteStagedFiles(guid: string) {
    const staged = listStagedFiles(guid)
    const files = new GlideSysAttachment()
    for (let i = 0; i < staged.length; i++) {
        files.deleteAttachment(staged[i].id)
    }
}

/** 一条请假申请给大模型看的内容。 */
function describe(gr: GlideRecord) {
    const type = String(gr.getValue('leave_type') || '')
    const status = String(gr.getValue('leave_status') || '')
    return {
        number: String(gr.getValue('number') || ''),
        leave_type: LEAVE_TYPE_LABELS[type] || type,
        start_date: withWeekday(String(gr.getValue('start_date') || '')),
        end_date: withWeekday(String(gr.getValue('end_date') || '')),
        reason: String(gr.getValue('reason') || ''),
        status: STATUS_LABELS[status] || status,
        submitted_at: gr.getDisplayValue('sys_created_on'),
    }
}

/** 按记录编号找当前员工本人的请假申请。找不到、或者不是本人的，都返回 null。 */
function findMine(number: string): GlideRecord | null {
    const gr = new GlideRecordSecure(TABLE)
    gr.addQuery('number', String(number || '').trim().toUpperCase())
    gr.addQuery('opened_by', gs.getUserID())
    gr.setLimit(1)
    gr.query()
    return gr.next() ? gr : null
}

/** 记录的完整内容：字段、审批人、附件、活动记录。提交和撤回之后用它把结果回给员工。 */
function readBack(leaveId: string) {
    const gr = new GlideRecordSecure(TABLE)
    if (!gr.get(leaveId)) {
        return null
    }
    const detail = getLeaveRequestDetail(leaveId)
    const record: { [key: string]: unknown } = describe(gr)
    if (detail) {
        record.approver = detail.row.approver
        record.attachments = detail.attachments.map((file) => file.name)
        record.activity = detail.activity.map((entry) => entry.time + ' ' + entry.who + '：' + entry.text)
        record.can_withdraw = detail.can_withdraw
    }
    return record
}

/** 工具「查询请假申请列表」：当前员工本人的请假申请，从新到旧。 */
export function listLeaveRequests(): ToolResult {
    const rows: unknown[] = []
    const gr = new GlideRecordSecure(TABLE)
    gr.addQuery('opened_by', gs.getUserID())
    gr.orderByDesc('sys_created_on')
    gr.setLimit(LIST_LIMIT)
    gr.query()
    while (gr.next()) {
        rows.push(describe(gr))
    }
    return { isError: false, body: { ok: true, leave_requests: rows, note: rows.length === LIST_LIMIT ? '只列出最近 ' + LIST_LIMIT + ' 条' : '' } }
}

/** 工具「查询一条请假申请」。 */
export function getLeaveRequest(number: string): ToolResult {
    const gr = findMine(number)
    if (!gr) {
        return fail(['没有找到记录编号是 ' + number + ' 的请假申请。员工只能查本人的请假申请，可以先用 list_leave_requests 列出来核对编号。'])
    }
    return { isError: false, body: { ok: true, leave_request: readBack(gr.getUniqueValue()) } }
}

/**
 * 工具「出请假草稿」：检查四个字段和两条业务校验，通过后返回卡片的内容。这一步不写入任何东西。
 *
 * @param guid 这次提交的文件暂存的位置
 */
export function draftLeaveRequest(input: { [key: string]: unknown }, guid: string): ToolResult {
    const type = String(input.leave_type || '')
    const start = String(input.start_date || '')
    const end = String(input.end_date || '')
    const reason = String(input.reason || '').trim()
    const errors: string[] = []
    if (!isLeaveType(type)) {
        errors.push('leave_type 只能是 annual（年假）、sick（病假）、personal（事假）。')
    }
    if (!isRealDate(start) || !isRealDate(end)) {
        errors.push('start_date 和 end_date 要是真实存在的日期，格式 yyyy-MM-dd。')
    }
    if (!reason) {
        errors.push('reason 不能为空。')
    } else if (reason.length > 1000) {
        errors.push('reason 最长 1000 个字。')
    }
    if (errors.length === 0) {
        // 和表单、接口提交用的是同一个函数。日期重叠时报错里带着已有那条请假申请的编号。
        const dateErrors = findLeaveRequestErrors(gs.getUserID(), start, end)
        for (let i = 0; i < dateErrors.length; i++) {
            errors.push(dateErrors[i])
        }
    }
    if (errors.length > 0) {
        return fail(errors, { next: '把原因告诉员工，问清楚之后再出草稿。' })
    }
    const card: DraftCard = {
        action: 'submit',
        leave_type: type,
        leave_type_label: LEAVE_TYPE_LABELS[type],
        start_date: start,
        end_date: end,
        start_text: withWeekday(start),
        end_text: withWeekday(end),
        reason: reason,
        attachments: listStagedFiles(guid).map((file) => ({ id: file.id, name: file.name })),
    }
    return { isError: false, body: { ok: true, card: card, shown: '卡片已经显示给员工，上面有「确认」按钮。' } }
}

/** 工具「出撤回草稿」：确认这条请假申请是本人的、现在能撤回，通过后返回卡片的内容。 */
export function draftWithdrawal(input: { [key: string]: unknown }): ToolResult {
    const number = String(input.number || '')
    const gr = findMine(number)
    if (!gr) {
        return fail(['没有找到记录编号是 ' + number + ' 的请假申请。可以先用 list_leave_requests 列出员工的请假申请。'])
    }
    const status = String(gr.getValue('leave_status') || '')
    const error = findWithdrawError(gr, status)
    if (error) {
        return fail([error], { leave_request: describe(gr) })
    }
    const type = String(gr.getValue('leave_type') || '')
    const start = String(gr.getValue('start_date') || '')
    const end = String(gr.getValue('end_date') || '')
    const card: DraftCard = {
        action: 'withdraw',
        sys_id: gr.getUniqueValue(),
        number: String(gr.getValue('number') || ''),
        leave_type_label: LEAVE_TYPE_LABELS[type] || type,
        start_date: start,
        end_date: end,
        start_text: withWeekday(start),
        end_text: withWeekday(end),
        status_label: STATUS_LABELS[status] || status,
    }
    return { isError: false, body: { ok: true, card: card, shown: '卡片已经显示给员工，上面有「确认」按钮。' } }
}

/** 服务器返回的提示里，中文标点是 HTML 转义过的。 */
function decodeEntities(text: string): string {
    return text
        .replace(/&#(\d+);/g, (whole, code) => String.fromCharCode(Number(code)))
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
}

/**
 * 执行一份提交草稿。写入的内容只取卡片上的，卡片存在会话记录里，浏览器和大模型都改不了。
 * 返回的 attempted 表示已经向 ServiceNow 发起过写入；尝试过的草稿不能再执行。
 */
function executeSubmit(card: DraftCard, guid: string): { [key: string]: unknown } {
    // 卡片上列的文件就是要挂到请假申请上的文件。出草稿之后暂存的文件变了，写入的就和员工看到的不一样。
    const staged = listStagedFiles(guid).map((file) => file.id).sort().join(',')
    const shown = (card.attachments || []).map((file) => file.id).sort().join(',')
    if (staged !== shown) {
        return { attempted: false, ok: false, errors: ['出草稿之后员工又发来了文件，或者暂存的文件有变化。重新出一份草稿，请员工再确认。'] }
    }
    const producerId = findLeaveProducerId()
    // 和自带的提交接口传的是同一组参数。sysparm_item_guid 是暂存文件的位置，文件随提交转到请假申请上。
    const response = new CatItem(producerId).submitProducer({
        sysparm_id: producerId,
        sysparm_action: 'execute_producer',
        sysparm_item_guid: guid,
        sysparm_no_validation: 'true',
        get_portal_messages: 'true',
        variables: {
            req_leave_type: card.leave_type,
            req_start_date: card.start_date,
            req_end_date: card.end_date,
            req_reason: card.reason,
        },
    })
    const result = JSON.parse(JSON.stringify(response)) || {}
    // 被服务器端校验拒绝时不抛错，要靠 sys_id 和 number 判断。
    if (!result.number || !result.sys_id || result.sys_id === '-1') {
        const messages: string[] = (result.$$uiNotification || []).map((n: { message: string }) => decodeEntities(String(n.message)))
        return {
            attempted: true,
            ok: false,
            errors: messages.length > 0 ? messages : ['ServiceNow 没有接受这次提交，也没有给出原因。'],
            next: '把原因告诉员工。报错里提到已有的请假申请时，把那条记录的编号告诉员工，不要再次提交。',
        }
    }
    return { attempted: true, ok: true, action: 'submit', leave_request: readBack(String(result.sys_id)) }
}

function executeWithdraw(card: DraftCard): { [key: string]: unknown } {
    const result = withdrawLeaveRequest(String(card.sys_id || ''))
    if (!result.ok) {
        return { attempted: true, ok: false, errors: [result.error], next: '把原因告诉员工。' }
    }
    return { attempted: true, ok: true, action: 'withdraw', leave_request: readBack(String(card.sys_id)) }
}

/** 执行一份草稿。调用之前要先用 findExecuteError 核对过。 */
export function executeDraft(card: DraftCard, guid: string): { [key: string]: unknown } {
    try {
        return card.action === 'submit' ? executeSubmit(card, guid) : executeWithdraw(card)
    } catch (e) {
        gs.error('请假代理 Agent：执行草稿出错，' + e)
        return {
            attempted: true,
            ok: false,
            errors: ['执行时出错，不确定有没有写入。'],
            next: '先用 list_leave_requests 查一下有没有这条请假申请，再告诉员工结果。不要直接重试。',
        }
    }
}
