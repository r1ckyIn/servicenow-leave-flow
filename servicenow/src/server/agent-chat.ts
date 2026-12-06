import { gs, GlideRecord, GlideSysAttachment, GlideDateTime, GlideDigest } from '@servicenow/glide'
import { AGENT_ID, AGENT_VERSION, ENVIRONMENT_ID } from './agent-ids.ts'
import { callApi, errorText, isOk, uploadAttachment } from './agent-anthropic.ts'
import { analyze, contextBlock, findExecuteError, notificationBlock, DRAFT_TOOLS, EXECUTE_TOOL } from './agent-transcript.ts'
import type { ContentBlock, DisplayItem, MessageFile, SessionEvent, SessionState, Transcript } from './agent-transcript.ts'
import { deleteStagedFiles, draftLeaveRequest, draftWithdrawal, executeDraft, getLeaveRequest, listLeaveRequests, listStagedFiles, weekdayOf } from './agent-tools.ts'
import type { ToolResult } from './agent-tools.ts'

/**
 * 「请假助手」页面的服务器一侧。循环由 Anthropic 的 Managed Agents 运行，这里只做四件事：
 * 转发员工的消息，取会话的新事件，执行请假代理 Agent 调用的工具，核对确认。
 *
 * 每个函数都在员工的浏览器发来的请求里执行，身份是员工的登录会话。
 * ServiceNow 里不存对话，对话保存在 Anthropic 的会话里。
 */

/** 每个会话的花费上限，美分。到了上限会话暂停，页面让员工改用表单。 */
const BUDGET_CENTS = '200'
/** 内容能直接放进消息里的文件类型。其余类型放进会话的沙箱，由请假代理 Agent 自己转换。 */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const DOCUMENT_TYPES = ['application/pdf', 'text/plain']
/** 超过这个大小的文件不读内容，照样作为附件提交。图片由浏览器缩小出一份副本来读。 */
const READ_LIMIT_BYTES = 10 * 1024 * 1024
const SESSION_CACHE = 'x_2336017_leave.agent_sessions'
const UNAVAILABLE = '请假助手暂时不可用。'

export interface ChatResult {
    ok: boolean
    error: string
    sessionId?: string
    /** 刚发出的消息的事件编号。页面带着它轮询，直到这条消息被处理完 */
    eventId?: string
    items?: DisplayItem[]
    state?: SessionState
    /** 文件暂存的位置。页面把文件传到 sc_cart_item 加这个编号上 */
    guid?: string
    /** 读大图片用的缩小副本暂存的位置 */
    readGuid?: string
}

function failed(error: string): ChatResult {
    return { ok: false, error: error }
}

function md5(text: string): string {
    return String(new GlideDigest().getMD5Hex(text)).toLowerCase()
}

/**
 * 文件暂存的位置。提交成功后请假申请的 sys_id 就是这个编号，所以每次提交要换一个：
 * 用会话编号和已经提交成功的次数算出来，浏览器不参与。
 */
function stagingGuid(sessionId: string, submitCount: number): string {
    return md5(sessionId + '#' + submitCount)
}

function readCopyGuid(sessionId: string): string {
    return md5(sessionId + '#read')
}

/**
 * 这个会话是不是当前员工的。会话的 metadata 里记着员工的用户编号，建会话时写入。
 * 核对过的会话编号记在员工的登录会话里（服务器端），同一次登录不用每次请求都去问 Anthropic。
 */
function ownsSession(sessionId: string): boolean {
    if (!/^sesn_[A-Za-z0-9]+$/.test(sessionId)) {
        return false
    }
    const session = gs.getSession()
    const known = String(session.getClientData(SESSION_CACHE) || '').split(',')
    if (known.indexOf(sessionId) >= 0) {
        return true
    }
    const result = callApi('get', '/v1/sessions/' + sessionId)
    if (!isOk(result) || !result.body.metadata || result.body.metadata.user !== gs.getUserID()) {
        return false
    }
    known.push(sessionId)
    session.putClientData(SESSION_CACHE, known.filter((id) => id).join(','))
    return true
}

/** 会话的全部事件，从旧到新。取不到返回 null。 */
function listEvents(sessionId: string): SessionEvent[] | null {
    let events: SessionEvent[] = []
    let page = ''
    for (let i = 0; i < 20; i++) {
        const result = callApi('get', '/v1/sessions/' + sessionId + '/events?limit=1000&order=asc' + (page ? '&page=' + page : ''))
        if (!isOk(result)) {
            gs.error('请假代理 Agent：取会话事件失败，' + errorText(result))
            return null
        }
        events = events.concat(result.body.data || [])
        page = String(result.body.next_page || '')
        if (!page) {
            break
        }
    }
    return events
}

function sendEvents(sessionId: string, events: unknown[]): { ok: boolean; firstId: string } {
    const result = callApi('post', '/v1/sessions/' + sessionId + '/events', { events: events })
    if (!isOk(result)) {
        gs.error('请假代理 Agent：向会话发事件失败，' + errorText(result))
        return { ok: false, firstId: '' }
    }
    const data = result.body.data || []
    return { ok: true, firstId: data.length > 0 ? String(data[0].id || '') : '' }
}

function view(sessionId: string, t: Transcript): ChatResult {
    return {
        ok: true,
        error: '',
        sessionId: sessionId,
        items: t.items,
        state: t.state,
        guid: stagingGuid(sessionId, t.submitCount),
        readGuid: readCopyGuid(sessionId),
    }
}

/** 建一个会话。员工发第一条消息时才建。 */
export function startSession(): ChatResult {
    const result = callApi('post', '/v1/sessions', {
        agent: { type: 'agent', id: AGENT_ID, version: AGENT_VERSION },
        environment_id: ENVIRONMENT_ID,
        title: '请假助手',
        // 只记用户编号，用来核对会话是谁的。姓名这类信息不放进去。
        metadata: { user: gs.getUserID() },
        budget: { type: 'limit', max_list_cost: { amount: BUDGET_CENTS, currency: 'USD' } },
    })
    if (!isOk(result) || !result.body.id) {
        gs.error('请假代理 Agent：建会话失败，' + errorText(result))
        return failed(UNAVAILABLE)
    }
    const sessionId = String(result.body.id)
    return view(sessionId, analyze([], ''))
}

/** 执行请假代理 Agent 调用的一个工具。 */
function runTool(use: SessionEvent, t: Transcript, guid: string): ToolResult {
    const input = use.input || {}
    if (use.name === 'list_leave_requests') {
        return listLeaveRequests()
    }
    if (use.name === 'get_leave_request') {
        return getLeaveRequest(String(input.number || ''))
    }
    if (use.name === 'draft_leave_request') {
        return draftLeaveRequest(input, guid)
    }
    if (use.name === 'draft_withdrawal') {
        return draftWithdrawal(input)
    }
    if (use.name === EXECUTE_TOOL) {
        // 打字确认。大模型只给出草稿编号，能不能执行由这里按会话记录核对，写入的内容取会话记录里的草稿。
        const draftId = String(input.draft_id || '')
        const error = findExecuteError(t, draftId, 'typed')
        if (error) {
            return { isError: true, body: { attempted: false, ok: false, errors: [error] } }
        }
        const draft = t.drafts[draftId]
        const body = executeDraft(draft.card, guid)
        // 同一批里再有一次执行同一份草稿的调用时，这里已经能拦下。
        draft.attempted = !!body.attempted
        draft.succeeded = !!body.ok
        return { isError: !body.ok, body: body }
    }
    return { isError: true, body: { ok: false, errors: ['没有这个工具：' + use.name] } }
}

/**
 * 取会话的新事件。请假代理 Agent 在等工具结果时，在这里执行工具并把结果送回会话。
 * 页面每秒调用一次，直到这一轮结束。
 *
 * @param expectId 页面刚发出的那条消息的事件编号
 */
export function syncSession(sessionId: string, expectId: string): ChatResult {
    if (!ownsSession(sessionId)) {
        return failed('这个对话已经不存在了，请点「新对话」。')
    }
    const events = listEvents(sessionId)
    if (!events) {
        return failed(UNAVAILABLE)
    }
    const t = analyze(events, expectId)
    const guid = stagingGuid(sessionId, t.submitCount)
    if (t.state === 'action') {
        const results: unknown[] = []
        for (let i = 0; i < t.pending.length; i++) {
            const use = t.pending[i]
            const result = runTool(use, t, guid)
            if (DRAFT_TOOLS.indexOf(String(use.name)) >= 0 && !result.isError) {
                // 草稿编号就是这次工具调用的事件编号。
                result.body.draft_id = use.id
            }
            results.push({
                type: 'user.custom_tool_result',
                custom_tool_use_id: use.id,
                is_error: result.isError,
                content: [{ type: 'text', text: JSON.stringify(result.body) }],
            })
        }
        if (!sendEvents(sessionId, results).ok) {
            return failed(UNAVAILABLE)
        }
        t.state = 'running'
    }
    return view(sessionId, t)
}

/**
 * 把员工这次发来的一个暂存文件交给大模型读，返回消息里要加的内容和 context 里的说明。
 * 图片、PDF、纯文本上传到 Anthropic 后在消息里引用；其余类型挂进会话的沙箱。
 * 消息里只放文件编号、不放文件内容：事件列表会原样带回消息，放内容的话每次轮询都要把文件取回来一遍。
 */
function readFile(sessionId: string, attachment: GlideRecord, copy: GlideRecord | null): { file: MessageFile; block: ContentBlock | null } {
    const name = String(attachment.getValue('file_name') || '')
    const type = String(attachment.getValue('content_type') || '').toLowerCase()
    const unread = { file: { name: name, how: 'unread' as const }, block: null }
    // 太大的图片读浏览器缩小出来的副本，原图照样暂存和提交。
    const source = copy || attachment
    if (Number(source.getValue('size_bytes') || 0) > READ_LIMIT_BYTES) {
        return unread
    }
    const sourceType = copy ? String(copy.getValue('content_type') || '').toLowerCase() : type
    const fileId = uploadAttachment(source)
    if (!fileId) {
        return unread
    }
    if (IMAGE_TYPES.indexOf(sourceType) >= 0) {
        return { file: { name: name, how: 'attached' }, block: { type: 'image', source: { type: 'file', file_id: fileId } } }
    }
    if (DOCUMENT_TYPES.indexOf(sourceType) >= 0) {
        return { file: { name: name, how: 'attached' }, block: { type: 'document', source: { type: 'file', file_id: fileId } } }
    }
    // 沙箱里的路径不用原文件名，文件名里的空格和中文会让命令行难写。
    const extension = /\.[A-Za-z0-9]{1,8}$/.exec(name)
    const mountPath = '/' + attachment.getUniqueValue() + (extension ? extension[0].toLowerCase() : '')
    const added = callApi('post', '/v1/sessions/' + sessionId + '/resources', { type: 'file', file_id: fileId, mount_path: mountPath })
    // 挂进会话时 Anthropic 复制了一份，跟着会话一起删除；上传的那一份现在就可以删。
    callApi('delete', '/v1/files/' + fileId)
    if (!isOk(added)) {
        gs.error('请假代理 Agent：文件挂进会话失败，' + errorText(added))
        return unread
    }
    return { file: { name: name, how: 'sandbox', path: '/mnt/session/uploads' + mountPath }, block: null }
}

function getAttachment(id: string, guid: string): GlideRecord | null {
    const attachment = new GlideRecord('sys_attachment')
    // 只认暂存在这个会话自己的位置上的文件，浏览器不能借这里读别的附件。
    if (!/^[0-9a-f]{32}$/.test(id) || !attachment.get(id) || attachment.getValue('table_name') !== 'sc_cart_item' || attachment.getValue('table_sys_id') !== guid) {
        return null
    }
    return attachment
}

/**
 * 把员工的一条消息发进会话。
 *
 * @param today 员工设备上的当前日期，yyyy-MM-dd。「明天」按它换算
 * @param attachmentIds 这次新暂存的文件
 * @param copies 读大图片用的缩小副本：原图的附件编号对应副本的附件编号
 * @param failedNames 没能传到 ServiceNow 的文件名
 */
export function sendMessage(sessionId: string, text: string, today: string, attachmentIds: string[], copies: { [id: string]: string }, failedNames: string[]): ChatResult {
    if (!ownsSession(sessionId)) {
        return failed('这个对话已经不存在了，请点「新对话」。')
    }
    const events = listEvents(sessionId)
    if (!events) {
        return failed(UNAVAILABLE)
    }
    const t = analyze(events, '')
    if (t.state !== 'idle') {
        return failed(t.state === 'running' || t.state === 'action' ? '请等上一条回复结束再发。' : UNAVAILABLE)
    }
    const guid = stagingGuid(sessionId, t.submitCount)
    const date = /^\d{4}-\d{2}-\d{2}$/.test(today) && weekdayOf(today) ? today : new GlideDateTime().getLocalDate().getByFormat('yyyy-MM-dd')
    const files: MessageFile[] = []
    const blocks: ContentBlock[] = []
    const store = new GlideSysAttachment()
    for (let i = 0; i < attachmentIds.length; i++) {
        const attachment = getAttachment(String(attachmentIds[i]), guid)
        if (!attachment) {
            continue
        }
        if (Number(attachment.getValue('size_bytes') || 0) === 0) {
            // 空文件不收，否则会随提交挂到请假申请上。
            files.push({ name: String(attachment.getValue('file_name') || ''), how: 'empty' })
            store.deleteAttachment(attachment.getUniqueValue())
            continue
        }
        const copy = getAttachment(String((copies || {})[attachment.getUniqueValue()] || ''), readCopyGuid(sessionId))
        const read = readFile(sessionId, attachment, copy)
        if (copy) {
            store.deleteAttachment(copy.getUniqueValue())
        }
        files.push(read.file)
        if (read.block) {
            blocks.push(read.block)
        }
    }
    for (let n = 0; n < (failedNames || []).length; n++) {
        files.push({ name: String(failedNames[n]), how: 'upload_failed' })
    }
    const content: ContentBlock[] = [{ type: 'text', text: contextBlock({ today: date, weekday: weekdayOf(date), files: files }) }]
    const sent = sendEvents(sessionId, [
        { type: 'user.message', content: content.concat(blocks, [{ type: 'text', text: String(text || '').trim() || '（员工只发了文件，没有写字）' }]) },
    ])
    if (!sent.ok) {
        return failed(UNAVAILABLE)
    }
    return { ok: true, error: '', sessionId: sessionId, eventId: sent.firstId }
}

/**
 * 员工点了卡片上的「确认」。草稿从会话记录里取出来直接执行，不经过大模型；
 * 执行结果作为一条通知发进会话，由请假代理 Agent 把记录编号和记录内容回给员工。
 */
export function confirmDraft(sessionId: string, draftId: string): ChatResult {
    if (!ownsSession(sessionId)) {
        return failed('这个对话已经不存在了，请点「新对话」。')
    }
    const events = listEvents(sessionId)
    if (!events) {
        return failed(UNAVAILABLE)
    }
    const t = analyze(events, '')
    const error = findExecuteError(t, draftId, 'button')
    if (error) {
        return failed(error.indexOf('草稿编号') >= 0 ? '这张卡片已经失效。' : error)
    }
    const result = executeDraft(t.drafts[draftId].card, stagingGuid(sessionId, t.submitCount))
    const sent = sendEvents(sessionId, [{ type: 'user.message', content: [{ type: 'text', text: notificationBlock(draftId, result) }] }])
    if (!sent.ok) {
        // 写入已经做了，只是没能告诉请假代理 Agent。把结果直接告诉员工。
        const record = result.leave_request as { number?: string } | undefined
        return failed(result.ok ? '已经办好（' + ((record && record.number) || '') + '），但请假助手暂时不可用，请到「我的请假申请」查看。' : UNAVAILABLE)
    }
    return { ok: true, error: '', sessionId: sessionId, eventId: sent.firstId }
}

/** 删除一个会话，连同消息里引用的、上传到 Anthropic 的文件。 */
function deleteSession(sessionId: string): boolean {
    const events = listEvents(sessionId)
    const deleted = callApi('delete', '/v1/sessions/' + sessionId)
    if (!isOk(deleted)) {
        return false
    }
    const fileIds = events ? analyze(events, '').fileIds : []
    for (let i = 0; i < fileIds.length; i++) {
        callApi('delete', '/v1/files/' + fileIds[i])
    }
    return true
}

/** 员工点了「新对话」：删除上一个会话，没有提交的暂存文件一并删掉。 */
export function resetSession(sessionId: string): ChatResult {
    if (!ownsSession(sessionId)) {
        return { ok: true, error: '' }
    }
    const events = listEvents(sessionId)
    if (events) {
        deleteStagedFiles(stagingGuid(sessionId, analyze(events, '').submitCount))
        deleteStagedFiles(readCopyGuid(sessionId))
    }
    // 删不掉（比如还在处理）就留给每天的清理任务。
    deleteSession(sessionId)
    return { ok: true, error: '' }
}

/**
 * 每天运行一次：删除创建超过 24 小时的会话。含健康信息的对话在 Anthropic 最多留一天。
 * 返回删掉了几个。
 */
export function purgeOldSessions(): number {
    const cutoff = new GlideDateTime()
    cutoff.addSeconds(-24 * 60 * 60)
    const before = encodeURIComponent(String(cutoff.getValue()).replace(' ', 'T') + 'Z')
    let count = 0
    let page = ''
    for (let i = 0; i < 20; i++) {
        const result = callApi('get', '/v1/sessions?limit=100&agent_id=' + AGENT_ID + '&created_at%5Blt%5D=' + before + (page ? '&page=' + page : ''))
        if (!isOk(result)) {
            gs.error('请假代理 Agent：列出会话失败，' + errorText(result))
            break
        }
        const sessions = result.body.data || []
        for (let s = 0; s < sessions.length; s++) {
            if (deleteSession(String(sessions[s].id))) {
                count++
            }
        }
        page = String(result.body.next_page || '')
        if (!page) {
            break
        }
    }
    gs.info('请假代理 Agent：删除了 ' + count + ' 个超过 24 小时的会话')
    return count
}
