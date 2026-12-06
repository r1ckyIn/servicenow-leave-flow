// 「请假助手」页面的 widget 调用的入口。只做转发，逻辑在 src/server/agent-chat.ts。
// 不能从浏览器直接调用（clientCallable 是 false），只在 widget 的服务器端脚本和定时任务里用。
var LeaveAgent = Class.create()
LeaveAgent.prototype = {
    initialize: function () {
        this.chat = require('./src/server/agent-chat.ts')
    },
    // 提交 Record Producer。sn_sc.CatItem 只能在这里用，模块里导入的那个在实例上不可用，所以做成函数传进模块。
    submitProducer: function (producerId, body) {
        return JSON.stringify(new sn_sc.CatItem(producerId).submitProducer(body))
    },
    // 浏览器传来的值一律当作不可信：这里只整理类型，是不是本人的会话、草稿能不能执行都在 agent-chat.ts 里按会话记录核对。
    handle: function (input) {
        var session = String(input.session || '')
        if (input.action === 'start') {
            return this.chat.startSession()
        }
        if (input.action === 'sync') {
            return this.chat.syncSession(session, String(input.expect || ''), this.submitProducer)
        }
        if (input.action === 'send') {
            return this.chat.sendMessage(
                session,
                String(input.text || ''),
                String(input.today || ''),
                [].concat(input.attachments || []).map(String),
                input.copies || {},
                [].concat(input.failed || []).map(String),
                [].concat(input.empty || []).map(String)
            )
        }
        if (input.action === 'confirm') {
            return this.chat.confirmDraft(session, String(input.draft || ''), this.submitProducer)
        }
        if (input.action === 'reset') {
            return this.chat.resetSession(session)
        }
        return { ok: false, error: '不认识的动作。' }
    },
    purge: function () {
        return this.chat.purgeOldSessions()
    },

    type: 'LeaveAgent',
}
