/**
 * 读 Managed Agents 的会话记录（事件列表），得出聊天页面要显示的内容、每份草稿的状态、以及一份草稿现在能不能执行。
 *
 * 会话记录是唯一的依据：草稿的内容、草稿显示之后员工有没有说过话、草稿有没有执行过，都从事件里读，
 * 不接受浏览器传来的说法，也不看大模型的说法。
 *
 * 这个文件不调用 ServiceNow 的接口，所以能在本机用 `npm test` 测。
 */

export interface SessionEvent {
    id: string
    type: string
    processed_at?: string | null
    content?: ContentBlock[]
    name?: string
    input?: { [key: string]: unknown }
    custom_tool_use_id?: string
    is_error?: boolean
    stop_reason?: { type: string; event_ids?: string[] }
}

export interface ContentBlock {
    type: string
    text?: string
    source?: { type: string; file_id?: string }
}

/** 员工这条消息带的一个文件，写在消息开头的 context 里给大模型看。 */
export interface MessageFile {
    name: string
    /** attached：内容在消息里；sandbox：放在沙箱的 path 上；unread：没有读；empty、upload_failed：没有收下 */
    how: 'attached' | 'sandbox' | 'unread' | 'empty' | 'upload_failed'
    path?: string
}

export interface MessageContext {
    today: string
    weekday: string
    files: MessageFile[]
}

/** 草稿卡片上的内容。提交和撤回各一种。 */
export interface DraftCard {
    action: 'submit' | 'withdraw'
    /** 提交：请假类型的存储值 */
    leave_type?: string
    leave_type_label: string
    start_date: string
    end_date: string
    /** 带星期的日期，卡片上显示这个 */
    start_text: string
    end_text: string
    reason?: string
    /** 提交：出草稿时暂存着的文件。执行时暂存的文件和这里不一样就拒绝 */
    attachments?: { id: string; name: string }[]
    /** 撤回：要撤回的那条请假申请 */
    sys_id?: string
    number?: string
    status_label?: string
}

export type DraftStatus = 'active' | 'done' | 'failed' | 'superseded'

export interface Draft {
    id: string
    card: DraftCard
    /** 卡片显示给员工的位置：出草稿的工具结果在事件列表里的下标 */
    shownAt: number
    /** 已经尝试过执行。不论成功失败，尝试过的草稿不能再执行 */
    attempted: boolean
    succeeded: boolean
}

export interface DisplayItem {
    id: string
    kind: 'user' | 'agent' | 'draft'
    text?: string
    files?: string[]
    draftId?: string
    card?: DraftCard
    status?: DraftStatus
}

/**
 * running：请假代理 Agent 还在处理；action：在等工具结果；idle：这一轮结束了；
 * refusal、budget、error、terminated：不能继续，页面显示固定的话和表单的链接。
 */
export type SessionState = 'running' | 'action' | 'idle' | 'refusal' | 'budget' | 'error' | 'terminated'

export interface Transcript {
    items: DisplayItem[]
    drafts: { [id: string]: Draft }
    latestDraftId: string
    state: SessionState
    /** 等待执行的工具调用 */
    pending: SessionEvent[]
    /** 员工说话的位置（事件下标），用来判断草稿显示之后员工有没有发过消息 */
    employeeMessageAt: number[]
    /** 消息里引用的、上传到 Anthropic 的文件。删除会话时一并删除 */
    fileIds: string[]
    /** 这个会话里提交成功了几次。每次提交用一个新的暂存位置 */
    submitCount: number
}

export const DRAFT_TOOLS = ['draft_leave_request', 'draft_withdrawal']
export const EXECUTE_TOOL = 'execute_draft'

const CONTEXT_OPEN = '<context>'
const CONTEXT_CLOSE = '</context>'
const NOTE_OPEN = '<notification>'
const NOTE_CLOSE = '</notification>'

/**
 * 员工的消息的第一段：员工设备的日期和这次带的文件。这一段由服务器生成，员工打的字放在后面的段里，
 * 所以员工在输入框里写 <context> 或 <notification> 冒充不了。
 */
export function contextBlock(context: MessageContext): string {
    return CONTEXT_OPEN + JSON.stringify(context) + CONTEXT_CLOSE
}

/** 点按钮确认之后发进会话的通知：哪份草稿、执行结果。 */
export function notificationBlock(draftId: string, result: unknown): string {
    return NOTE_OPEN + JSON.stringify({ event: 'employee_clicked_confirm', draft_id: draftId, result: result }) + NOTE_CLOSE
}

function parseJson(text: string): any {
    try {
        return JSON.parse(text)
    } catch (e) {
        return null
    }
}

function firstText(event: SessionEvent): string {
    const blocks = event.content || []
    return blocks.length > 0 && blocks[0].type === 'text' ? String(blocks[0].text || '') : ''
}

function between(text: string, open: string, close: string): any {
    if (text.indexOf(open) !== 0 || text.lastIndexOf(close) !== text.length - close.length) {
        return null
    }
    return parseJson(text.substring(open.length, text.length - close.length))
}

function joinText(blocks: ContentBlock[]): string {
    const parts: string[] = []
    for (let i = 0; i < blocks.length; i++) {
        if (blocks[i].type === 'text' && blocks[i].text) {
            parts.push(String(blocks[i].text))
        }
    }
    return parts.join('\n').trim()
}

/** 工具结果的正文。请假应用送回的工具结果都是一段 JSON 文字。 */
function resultBody(event: SessionEvent): any {
    return parseJson(firstText(event)) || {}
}

/**
 * @param events 会话的全部事件，从旧到新
 * @param expectId 刚发出的那条消息的事件编号。事件列表里还没有它，或者它排在最后一次空闲之后，都算还在处理
 */
export function analyze(events: SessionEvent[], expectId: string): Transcript {
    const t: Transcript = {
        items: [],
        drafts: {},
        latestDraftId: '',
        state: 'idle',
        pending: [],
        employeeMessageAt: [],
        fileIds: [],
        submitCount: 0,
    }
    const toolUses: { [id: string]: SessionEvent } = {}
    const answered: { [id: string]: boolean } = {}
    let sawExpected = !expectId
    // 最后一次状态事件之后有没有发进会话、还没被处理的消息。
    let messageAfterStatus = false
    // 请假代理 Agent 最近说的一句话在 items 里的位置。紧接着调用工具时，这句话是它调用前写给自己的备注，不显示给员工。
    let lastSaid = -1

    const recordAttempt = (draftId: string, result: any) => {
        const draft = t.drafts[draftId]
        if (!draft || !result || !result.attempted) {
            return
        }
        draft.attempted = true
        draft.succeeded = !!result.ok
        if (result.ok && draft.card.action === 'submit') {
            t.submitCount++
        }
    }

    for (let i = 0; i < events.length; i++) {
        const event = events[i]
        if (event.id === expectId) {
            sawExpected = true
        }
        // 自定义工具和沙箱里的工具都算。
        if (/^agent\..*tool_use$/.test(event.type) && lastSaid >= 0) {
            t.items.splice(lastSaid, 1)
        }
        if (event.type !== 'agent.message' && event.type.indexOf('span.') !== 0 && event.type !== 'agent.thinking') {
            lastSaid = -1
        }
        if (event.type === 'user.message') {
            messageAfterStatus = true
            const blocks = event.content || []
            for (let b = 0; b < blocks.length; b++) {
                const source = blocks[b].source
                if (source && source.type === 'file' && source.file_id) {
                    t.fileIds.push(source.file_id)
                }
            }
            const head = firstText(event)
            const note = between(head, NOTE_OPEN, NOTE_CLOSE)
            if (note) {
                recordAttempt(String(note.draft_id || ''), note.result)
                t.items.push({ id: event.id, kind: 'user', text: '确认' })
                continue
            }
            const context = between(head, CONTEXT_OPEN, CONTEXT_CLOSE) as MessageContext | null
            if (context) {
                const names: string[] = []
                const files = context.files || []
                for (let f = 0; f < files.length; f++) {
                    if (files[f].how !== 'empty' && files[f].how !== 'upload_failed') {
                        names.push(files[f].name)
                    }
                }
                t.employeeMessageAt.push(i)
                t.items.push({ id: event.id, kind: 'user', text: joinText(blocks.slice(1)), files: names })
            }
        } else if (event.type === 'agent.message') {
            const text = joinText(event.content || [])
            if (text) {
                lastSaid = t.items.length
                t.items.push({ id: event.id, kind: 'agent', text: text })
            }
        } else if (event.type === 'agent.custom_tool_use') {
            toolUses[event.id] = event
        } else if (event.type === 'user.custom_tool_result') {
            const useId = String(event.custom_tool_use_id || '')
            const use = toolUses[useId]
            answered[useId] = true
            if (!use) {
                continue
            }
            const body = resultBody(event)
            if (DRAFT_TOOLS.indexOf(String(use.name)) >= 0 && !event.is_error && body.ok && body.card) {
                t.drafts[useId] = { id: useId, card: body.card, shownAt: i, attempted: false, succeeded: false }
                t.latestDraftId = useId
                t.items.push({ id: useId, kind: 'draft', draftId: useId, card: body.card })
            } else if (use.name === EXECUTE_TOOL) {
                recordAttempt(String((use.input || {}).draft_id || ''), body)
            }
        } else if (event.type === 'session.status_running' || event.type === 'session.status_rescheduled') {
            t.state = 'running'
            messageAfterStatus = false
        } else if (event.type === 'session.status_terminated') {
            t.state = 'terminated'
            messageAfterStatus = false
        } else if (event.type === 'session.status_idle') {
            const reason = (event.stop_reason && event.stop_reason.type) || ''
            t.state =
                reason === 'end_turn'
                    ? 'idle'
                    : reason === 'requires_action'
                      ? 'action'
                      : reason === 'refusal'
                        ? 'refusal'
                        : reason === 'budget_reached'
                          ? 'budget'
                          : 'error'
            messageAfterStatus = false
        }
    }

    if (t.state === 'action') {
        for (const id in toolUses) {
            if (!answered[id]) {
                t.pending.push(toolUses[id])
            }
        }
        // 结果都送回去了，新的状态事件还没出来。
        if (t.pending.length === 0) {
            t.state = 'running'
        }
    }
    if (t.state === 'idle' && (messageAfterStatus || !sawExpected)) {
        t.state = 'running'
    }

    for (let n = 0; n < t.items.length; n++) {
        const item = t.items[n]
        if (item.kind === 'draft') {
            item.status = draftStatus(t, String(item.draftId))
        }
    }
    return t
}

export function draftStatus(t: Transcript, draftId: string): DraftStatus {
    const draft = t.drafts[draftId]
    if (draft.attempted) {
        return draft.succeeded ? 'done' : 'failed'
    }
    return draftId === t.latestDraftId ? 'active' : 'superseded'
}

/**
 * 一份草稿现在能不能执行。能就返回空字符串，不能就返回原因。
 *
 * 两种确认共同的条件：草稿存在；是最近一次显示给员工的那份（没有被新草稿取代）；没有执行过。
 * 打字确认多一条：草稿显示之后员工发过消息。大模型在出草稿的同一轮里就调用执行，会被这一条拦下。
 * 点按钮确认多一条：会话这一轮已经结束，否则通知发不进会话。
 *
 * @param via typed：大模型调用了「执行草稿」；button：员工点了卡片上的「确认」
 */
export function findExecuteError(t: Transcript, draftId: string, via: 'typed' | 'button'): string {
    const draft = t.drafts[draftId]
    if (!draft) {
        return '没有这份草稿。草稿编号要用出草稿的工具返回的 draft_id。'
    }
    if (draft.attempted) {
        return draft.succeeded
            ? '这份草稿已经执行过，不能再执行。'
            : '这份草稿执行过一次但没有成功，不能再执行。要重试就重新出一份草稿，请员工再确认。'
    }
    if (draftId !== t.latestDraftId) {
        return '这份草稿已经被新的草稿取代，不能执行。员工确认的应当是最新的那张卡片。'
    }
    if (via === 'button') {
        return t.state === 'idle' ? '' : '请等请假助手回复完再点「确认」。'
    }
    for (let i = 0; i < t.employeeMessageAt.length; i++) {
        if (t.employeeMessageAt[i] > draft.shownAt) {
            return ''
        }
    }
    return '草稿显示之后员工还没有回复，不能执行。先请员工核对卡片，等员工明确确认后再调用。'
}
