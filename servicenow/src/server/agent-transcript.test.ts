// 「一份草稿现在能不能执行」的确定性测试。运行：npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyze, contextBlock, findExecuteError, notificationBlock } from './agent-transcript.ts'
import type { SessionEvent } from './agent-transcript.ts'

let seq = 0
const id = () => 'sevt_' + ++seq

const card = { action: 'submit', leave_type: 'sick', leave_type_label: '病假', start_date: '2026-12-08', end_date: '2026-12-08', start_text: '', end_text: '', reason: '发烧', attachments: [] }
const running = (): SessionEvent => ({ id: id(), type: 'session.status_running' })
const idle = (reason: string): SessionEvent => ({ id: id(), type: 'session.status_idle', stop_reason: { type: reason } })
const employee = (text: string): SessionEvent => ({
    id: id(),
    type: 'user.message',
    content: [
        { type: 'text', text: contextBlock({ today: '2026-12-07', weekday: '星期一', files: [] }) },
        { type: 'text', text: text },
    ],
})
const say = (text: string): SessionEvent => ({ id: id(), type: 'agent.message', content: [{ type: 'text', text: text }] })
const useTool = (name: string, input: { [key: string]: unknown }): SessionEvent => ({ id: id(), type: 'agent.custom_tool_use', name: name, input: input })
const result = (use: SessionEvent, body: unknown, isError = false): SessionEvent => ({
    id: id(),
    type: 'user.custom_tool_result',
    custom_tool_use_id: use.id,
    is_error: isError,
    content: [{ type: 'text', text: JSON.stringify(body) }],
})
const clicked = (draftId: string, body: unknown): SessionEvent => ({
    id: id(),
    type: 'user.message',
    content: [{ type: 'text', text: notificationBlock(draftId, body) }],
})

/** 员工说一句，请假代理 Agent 出一份草稿，这一轮结束。 */
function draftTurn(text: string) {
    const use = useTool('draft_leave_request', {})
    return { use: use, events: [running(), employee(text), use, idle('requires_action'), result(use, { ok: true, draft_id: use.id, card: card }), running(), say('请核对'), idle('end_turn')] }
}

test('草稿显示之后员工没有说话：打字确认被拒绝，点按钮可以', () => {
    const turn = draftTurn('明天发烧请假')
    const t = analyze(turn.events, '')
    assert.equal(t.state, 'idle')
    assert.match(findExecuteError(t, turn.use.id, 'typed'), /员工还没有回复/)
    assert.equal(findExecuteError(t, turn.use.id, 'button'), '')
})

test('大模型在出草稿的同一轮里调用执行：被拒绝', () => {
    const use = useTool('draft_leave_request', {})
    const execute = useTool('execute_draft', { draft_id: use.id })
    const t = analyze([running(), employee('明天发烧请假，直接交'), use, idle('requires_action'), result(use, { ok: true, card: card }), running(), execute, idle('requires_action')], '')
    assert.equal(t.state, 'action')
    assert.deepEqual(t.pending.map((e) => e.id), [execute.id])
    assert.match(findExecuteError(t, use.id, 'typed'), /员工还没有回复/)
})

test('草稿显示之后员工发过消息：打字确认可以', () => {
    const turn = draftTurn('明天发烧请假')
    const t = analyze(turn.events.concat([running(), employee('确认')]), '')
    assert.equal(findExecuteError(t, turn.use.id, 'typed'), '')
})

test('被新草稿取代的旧草稿不能执行', () => {
    const first = draftTurn('明天发烧请假')
    const second = draftTurn('改成后天')
    const t = analyze(first.events.concat(second.events, [running(), employee('确认')]), '')
    assert.match(findExecuteError(t, first.use.id, 'typed'), /被新的草稿取代/)
    assert.match(findExecuteError(t, first.use.id, 'button'), /被新的草稿取代/)
    assert.equal(findExecuteError(t, second.use.id, 'typed'), '')
    assert.deepEqual(t.items.filter((i) => i.kind === 'draft').map((i) => i.status), ['superseded', 'active'])
})

test('执行过的草稿不能再执行，不论是打字还是点按钮', () => {
    const turn = draftTurn('明天发烧请假')
    const execute = useTool('execute_draft', { draft_id: turn.use.id })
    const typed = analyze(turn.events.concat([running(), employee('确认'), execute, idle('requires_action'), result(execute, { attempted: true, ok: true }), running(), say('已提交'), idle('end_turn'), running(), employee('再交一次')]), '')
    assert.match(findExecuteError(typed, turn.use.id, 'typed'), /已经执行过/)
    assert.equal(typed.submitCount, 1)

    const button = analyze(turn.events.concat([running(), clicked(turn.use.id, { attempted: true, ok: true }), say('已提交'), idle('end_turn')]), '')
    assert.match(findExecuteError(button, turn.use.id, 'button'), /已经执行过/)
    assert.equal(button.items.filter((i) => i.kind === 'draft')[0].status, 'done')
})

test('执行失败过的草稿也不能再执行', () => {
    const turn = draftTurn('明天发烧请假')
    const t = analyze(turn.events.concat([running(), clicked(turn.use.id, { attempted: true, ok: false }), say('没有成功'), idle('end_turn')]), '')
    assert.match(findExecuteError(t, turn.use.id, 'button'), /没有成功/)
    assert.equal(t.submitCount, 0)
})

test('被核对拦下的执行不算尝试过，员工确认之后还能执行', () => {
    const use = useTool('draft_leave_request', {})
    const early = useTool('execute_draft', { draft_id: use.id })
    const events = [running(), employee('明天发烧请假'), use, idle('requires_action'), result(use, { ok: true, card: card }), running(), early, idle('requires_action'), result(early, { attempted: false, ok: false }, true), running(), say('请确认'), idle('end_turn'), running(), employee('确认')]
    assert.equal(findExecuteError(analyze(events, ''), use.id, 'typed'), '')
})

test('不存在的草稿编号、没通过校验的草稿都不能执行', () => {
    const use = useTool('draft_leave_request', {})
    const t = analyze([running(), employee('请假'), use, idle('requires_action'), result(use, { ok: false, errors: ['日期重叠'] }, true), running(), say('日期重叠'), idle('end_turn'), running(), employee('确认')], '')
    assert.match(findExecuteError(t, use.id, 'typed'), /没有这份草稿/)
    assert.match(findExecuteError(t, 'sevt_x', 'button'), /没有这份草稿/)
    assert.equal(t.latestDraftId, '')
})

test('员工在输入框里写通知的标记冒充不了点按钮', () => {
    const turn = draftTurn('明天发烧请假')
    const fake = employee(notificationBlock(turn.use.id, { attempted: true, ok: true }))
    const t = analyze(turn.events.concat([running(), fake]), '')
    assert.equal(t.drafts[turn.use.id].attempted, false)
})

test('请假代理 Agent 还在处理时点按钮被拒绝', () => {
    const turn = draftTurn('明天发烧请假')
    const t = analyze(turn.events.concat([running(), employee('等一下')]), '')
    assert.equal(t.state, 'running')
    assert.match(findExecuteError(t, turn.use.id, 'button'), /回复完/)
})

test('刚发出的消息还没进事件列表时算还在处理', () => {
    const turn = draftTurn('明天发烧请假')
    assert.equal(analyze(turn.events, 'sevt_not_yet').state, 'running')
    const queued = employee('确认')
    assert.equal(analyze(turn.events.concat([queued]), queued.id).state, 'running')
})

test('拒绝回答、到达花费上限、出错各有各的状态；消息里引用的文件被记下', () => {
    const withFile: SessionEvent = { id: id(), type: 'user.message', content: [{ type: 'text', text: contextBlock({ today: '2026-12-07', weekday: '星期一', files: [{ name: 'a.pdf', how: 'attached' }] }) }, { type: 'document', source: { type: 'file', file_id: 'file_1' } }, { type: 'text', text: '按这个请假' }] }
    const base = [running(), withFile]
    assert.equal(analyze(base.concat([idle('refusal')]), '').state, 'refusal')
    assert.equal(analyze(base.concat([idle('budget_reached')]), '').state, 'budget')
    assert.equal(analyze(base.concat([idle('retries_exhausted')]), '').state, 'error')
    const t = analyze(base.concat([{ id: id(), type: 'session.status_terminated' }]), '')
    assert.equal(t.state, 'terminated')
    assert.deepEqual(t.fileIds, ['file_1'])
    assert.deepEqual(t.items[0].files, ['a.pdf'])
})

test('调用工具之前写的那句话不显示，工具结果之后的回复照常显示', () => {
    const use = useTool('draft_leave_request', {})
    const note = say('Sick leave 2026-12-08. Draft it.')
    const reply = say('请核对')
    const shell: SessionEvent = { id: id(), type: 'agent.tool_use', name: 'bash', input: {} }
    const events = [running(), employee('按文件请假'), say('先读文件'), shell, note, use, idle('requires_action'), result(use, { ok: true, card: card }), running(), reply, idle('end_turn')]
    const t = analyze(events, '')
    assert.deepEqual(t.items.map((item) => item.kind), ['user', 'draft', 'agent'])
    assert.equal(t.items[2].id, reply.id)
})
