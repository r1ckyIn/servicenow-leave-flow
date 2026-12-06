api.controller = function ($http, $q, $window, $timeout) {
    var c = this
    var chat = null
    // 浏览器只记会话编号。对话记录在 Anthropic 的会话里，去别的页面再回来时从那里取回。
    var STORAGE_KEY = 'leave_agent_session'
    var POLL_MS = 1000
    // 一轮最多等这么多次轮询，超过就当作出错。
    var POLL_LIMIT = 150
    // 超过这个大小的文件不交给大模型读，照样暂存和提交。图片例外：缩小出一份来读。
    var IMAGE_LIMIT = 10 * 1024 * 1024
    var IMAGE_MAX_SIDE = 2576
    var UNAVAILABLE = '请假助手暂时不可用，请改用<a href="?id=x_2336017_leave_form">表单</a>提交。'
    var BUTTON_LABELS = { active: '确认', done: '已确认', failed: '没有成功', superseded: '已失效' }

    c.busy = false
    var sessionId = ''
    var guid = ''
    var readGuid = ''
    // 已经显示过的条目，和每份草稿现在的状态。
    var shown = {}
    var draftStatus = {}
    // 员工点了哪张卡片上的「确认」。点按钮和打字走同一个入口（deep-chat 的 handler），用它区分。
    var confirming = ''
    // 正在建会话的请求，和放进聊天框、已经开始暂存的文件。
    var starting = null
    var staging = {}

    try {
        sessionId = $window.sessionStorage.getItem(STORAGE_KEY) || ''
    } catch (e) {}

    function remember(id) {
        sessionId = id
        try {
            if (id) {
                $window.sessionStorage.setItem(STORAGE_KEY, id)
            } else {
                $window.sessionStorage.removeItem(STORAGE_KEY)
            }
        } catch (e) {}
    }

    function server(payload) {
        return c.server.get(payload).then(function (response) {
            var result = (response.data && response.data.result) || { ok: false, error: '' }
            if (result.guid) {
                guid = result.guid
                readGuid = result.readGuid
            }
            return result
        })
    }

    function escapeHtml(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
    }

    // 草稿卡片。deep-chat 的消息在 Shadow DOM 里，页面的样式进不去，所以样式写在元素上。
    function cardHtml(item) {
        var card = item.card
        var rows = []
        function row(label, value) {
            rows.push(
                '<tr><td style="padding:3px 16px 3px 0;color:#4a5e65;white-space:nowrap;vertical-align:top">' +
                    label +
                    '</td><td style="padding:3px 0;white-space:pre-wrap;word-break:break-word">' +
                    escapeHtml(value) +
                    '</td></tr>'
            )
        }
        if (card.action === 'submit') {
            row('请假类型', card.leave_type_label)
            row('开始日期', card.start_text)
            row('结束日期', card.end_text)
            row('请假原因', card.reason)
            row(
                '附件',
                (card.attachments || [])
                    .map(function (file) {
                        return file.name
                    })
                    .join('\n') || '无'
            )
        } else {
            row('记录编号', card.number)
            row('请假类型', card.leave_type_label)
            row('日期', card.start_text + ' 至 ' + card.end_text)
            row('状态', card.status_label)
        }
        return (
            '<div style="min-width:260px">' +
            '<div style="font-weight:600;margin-bottom:6px">' +
            (card.action === 'submit' ? '请假申请草稿' : '撤回请假申请') +
            '</div>' +
            '<table style="border-collapse:collapse;font-size:14px">' +
            rows.join('') +
            '</table>' +
            '<button type="button" class="leave-confirm" data-draft="' +
            escapeHtml(item.draftId) +
            '">' +
            BUTTON_LABELS.active +
            '</button>' +
            '</div>'
        )
    }

    function toMessage(item) {
        if (item.kind === 'draft') {
            return { role: 'ai', html: cardHtml(item) }
        }
        var text = item.text || ''
        if (item.kind === 'user' && item.files && item.files.length) {
            text += (text ? '\n\n' : '') + '附件：' + item.files.join('、')
        }
        return { role: item.kind === 'user' ? 'user' : 'ai', text: text }
    }

    // 记下每份草稿的状态，并把不能再点的卡片上的按钮改成说明文字。
    function track(items) {
        ;(items || []).forEach(function (item) {
            shown[item.id] = true
            if (item.kind === 'draft') {
                draftStatus[item.draftId] = item.status
            }
        })
        $timeout(function () {
            var buttons = chat.shadowRoot ? chat.shadowRoot.querySelectorAll('.leave-confirm') : []
            for (var i = 0; i < buttons.length; i++) {
                var status = draftStatus[buttons[i].getAttribute('data-draft')] || 'superseded'
                buttons[i].textContent = BUTTON_LABELS[status]
                buttons[i].disabled = status !== 'active'
                buttons[i].style.opacity = status === 'active' ? '1' : '0.55'
                buttons[i].style.cursor = status === 'active' ? 'pointer' : 'default'
            }
        }, 50)
    }

    // 每秒问一次服务器，直到这一轮结束。服务器每次去取会话的新事件，遇到等待执行的工具调用就执行。
    function poll(expect) {
        var tries = 0
        var errors = 0
        function once() {
            tries++
            return server({ action: 'sync', session: sessionId, expect: expect }).then(
                function (result) {
                    if (!result.ok) {
                        return $q.reject(result.error)
                    }
                    if ((result.state === 'running' || result.state === 'action') && tries < POLL_LIMIT) {
                        return $timeout(once, POLL_MS)
                    }
                    return result
                },
                function () {
                    // 偶尔一次请求失败不算出错，接着问。
                    errors++
                    return errors < 5 ? $timeout(once, POLL_MS) : $q.reject('')
                }
            )
        }
        return $timeout(once, POLL_MS)
    }

    // 这一轮新出现的回复和卡片。员工自己的消息 deep-chat 已经显示了。
    function freshMessages(result) {
        var messages = result.items
            .filter(function (item) {
                return !shown[item.id] && item.kind !== 'user'
            })
            .map(toMessage)
        // 大模型拒绝回答、会话出错、到达花费上限：显示固定的话和表单的链接，不自动重试。
        if (result.state !== 'idle') {
            messages.push({ role: 'ai', html: UNAVAILABLE })
        }
        return messages
    }

    function uploadTo(target, file, name, type) {
        return $http
            .post('/api/now/attachment/file', file, {
                params: { table_name: 'sc_cart_item', table_sys_id: target, file_name: name },
                headers: { 'Content-Type': type || 'application/octet-stream', 'X-UserToken': $window.g_ck },
                transformRequest: angular.identity,
            })
            .then(function (response) {
                return (response.data && response.data.result && response.data.result.sys_id) || $q.reject()
            })
    }

    // 把图片缩小成最长边不超过 IMAGE_MAX_SIDE 的 JPEG。浏览器解不开的格式（比如 HEIC）返回 null。
    function shrink(file) {
        if (!$window.createImageBitmap) {
            return $q.when(null)
        }
        return $q.when($window.createImageBitmap(file)).then(
            function (bitmap) {
                var scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
                var canvas = $window.document.createElement('canvas')
                canvas.width = Math.round(bitmap.width * scale)
                canvas.height = Math.round(bitmap.height * scale)
                canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
                return $q(function (resolve) {
                    canvas.toBlob(resolve, 'image/jpeg', 0.85)
                })
            },
            function () {
                return null
            }
        )
    }

    function ensureSession() {
        if (sessionId) {
            return $q.when()
        }
        if (!starting) {
            starting = server({ action: 'start' })
                .then(function (result) {
                    if (!result.ok) {
                        return $q.reject(result.error)
                    }
                    remember(result.sessionId)
                })
                .finally(function () {
                    starting = null
                })
        }
        return starting
    }

    function fileKey(file) {
        return file.name + '|' + file.size + '|' + file.lastModified
    }

    // 给大模型读的那一份。Anthropic 的 Files API 只收 multipart 请求，ServiceNow 的服务器端脚本又只能从附件里读二进制的请求体，
    // 所以整个请求体在这里拼好，暂存成一个附件，服务器原样转发。结果是 { id, boundary, type }，不读的文件是 null。
    function prepareReadCopy(file) {
        var isImage = String(file.type).indexOf('image/') === 0
        var source = file.size <= IMAGE_LIMIT ? $q.when(file) : isImage ? shrink(file) : $q.when(null)
        return source.then(function (blob) {
            if (!blob || !blob.size) {
                return null
            }
            var boundary = 'leave'
            for (var i = 0; i < 32; i++) {
                boundary += Math.floor(Math.random() * 16).toString(16)
            }
            var type = blob === file ? file.type || 'application/octet-stream' : 'image/jpeg'
            var head =
                '--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + file.name.replace(/["\r\n]/g, '_') + '"\r\nContent-Type: ' + type + '\r\n\r\n'
            var body = new Blob([head, blob, '\r\n--' + boundary + '--\r\n'])
            // 文件名不带扩展名：Attachment API 会按内容判断文件类型，和扩展名对不上就拒收（在 PDI 上实测过）。
            return uploadTo(readGuid, body, 'read-copy', 'application/octet-stream').then(function (id) {
                return { id: id, boundary: boundary, type: type }
            })
        })
    }

    // 文件一放进聊天框就暂存到 ServiceNow：和表单一样传到 sc_cart_item 加一个编号上，提交时随提交转到请假申请上。
    // 结果是 { id, copy }；没传上去时是 { failed: true }；空文件不暂存，是 { empty: true }。
    function stageOne(file) {
        if (!file.size) {
            return $q.when({ empty: true })
        }
        return ensureSession()
            .then(function () {
                return uploadTo(guid, file, file.name, file.type)
            })
            .then(function (id) {
                return prepareReadCopy(file).then(
                    function (copy) {
                        return { id: id, copy: copy }
                    },
                    function () {
                        return { id: id, copy: null }
                    }
                )
            })
            .catch(function () {
                return { failed: true }
            })
    }

    // deep-chat 在输入框的内容变化时调用。新放进来的文件立刻开始暂存。
    function onInput(body) {
        ;((body.content && body.content.files) || []).forEach(function (entry) {
            var file = entry.ref || entry
            if (file instanceof File && !staging[fileKey(file)]) {
                staging[fileKey(file)] = stageOne(file)
            }
        })
    }

    // 发消息时等这些文件都传完。放进来之后又被员工移除的文件，把暂存的那一份删掉，否则会随提交挂到请假申请上。
    function stage(files) {
        var staged = { attachments: [], copies: {}, failed: [], empty: [] }
        var mine = staging
        staging = {}
        var waits = files.map(function (file) {
            var key = fileKey(file)
            var upload = mine[key] || stageOne(file)
            delete mine[key]
            return upload.then(function (result) {
                if (result.failed || result.empty) {
                    staged[result.failed ? 'failed' : 'empty'].push(file.name)
                    return
                }
                staged.attachments.push(result.id)
                if (result.copy) {
                    staged.copies[result.id] = result.copy
                }
            })
        })
        Object.keys(mine).forEach(function (key) {
            mine[key].then(function (result) {
                remove(result.id)
                remove(result.copy && result.copy.id)
            })
        })
        return $q.all(waits).then(function () {
            return staged
        })
    }

    function remove(attachmentId) {
        if (attachmentId) {
            $http.delete('/api/now/attachment/' + attachmentId, { headers: { 'X-UserToken': $window.g_ck } })
        }
    }

    function localDate() {
        var now = new Date()
        function pad(n) {
            return (n < 10 ? '0' : '') + n
        }
        return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
    }

    function send(text, files) {
        var ready = ensureSession()
        return ready
            .then(function () {
                return stage(files)
            })
            .then(function (staged) {
                var sent = server({
                    action: 'send',
                    session: sessionId,
                    text: text,
                    // 「明天」按员工设备上的日期换算，不按 ServiceNow 实例的时区。
                    today: localDate(),
                    attachments: staged.attachments,
                    copies: staged.copies,
                    failed: staged.failed,
                    empty: staged.empty,
                })
                // 给大模型读的那一份发完就删，留下的只有要随提交挂到请假申请上的原文件。
                sent.finally(function () {
                    Object.keys(staged.copies).forEach(function (id) {
                        remove(staged.copies[id].id)
                    })
                })
                return sent
            })
    }

    // deep-chat 把员工发的每条消息交到这里。带文件时 body 是 FormData，否则是 { messages: [...] }。
    function handler(body, signals) {
        var draftId = confirming
        confirming = ''
        var text = ''
        var files = []
        if (body instanceof FormData) {
            files = body.getAll('files')
            body.forEach(function (value, key) {
                if (key.indexOf('message') === 0) {
                    try {
                        text = JSON.parse(value).text || ''
                    } catch (e) {}
                }
            })
        } else {
            var messages = (body && body.messages) || []
            text = messages.length ? messages[messages.length - 1].text || '' : ''
        }
        c.busy = true
        var request = draftId ? server({ action: 'confirm', session: sessionId, draft: draftId }) : send(text, files)
        request
            .then(function (result) {
                return result.ok ? poll(result.eventId) : $q.reject(result.error)
            })
            .then(
                function (result) {
                    var messages = freshMessages(result)
                    if (!messages.length) {
                        messages.push({ role: 'ai', html: UNAVAILABLE })
                    }
                    // 第一条替换等待的动画，其余的接在后面。
                    // onResponse 是异步的，等它把第一条放好再加后面的，否则顺序会反。
                    return $q.when(signals.onResponse(messages[0])).then(function () {
                        for (var i = 1; i < messages.length; i++) {
                            chat.addMessage(messages[i])
                        }
                        track(result.items)
                    })
                },
                function (error) {
                    signals.onResponse({ role: 'ai', html: typeof error === 'string' && error ? escapeHtml(error) : UNAVAILABLE })
                }
            )
            .finally(function () {
                c.busy = false
            })
    }

    function confirm(draftId) {
        if (c.busy || draftStatus[draftId] !== 'active') {
            return
        }
        confirming = draftId
        chat.submitUserMessage({ text: '确认' })
    }

    // deep-chat 的属性要在加消息之前一次设好：给属性赋值会让组件重新渲染并清空消息。
    function configure(items) {
        chat.history = items.map(toMessage)
        chat.introMessage = { text: '你好，我是请假助手。直接告诉我要请哪天的假、什么原因，或者问我你的请假申请到哪一步了。' }
        chat.textInput = { placeholder: { text: '例如：明天发烧，请一天病假' }, styles: { container: { width: '85%' }, text: { fontSize: '14px', padding: '8px 10px' } } }
        chat.mixedFiles = { files: { maxNumberOfFiles: 10 } }
        chat.dragAndDrop = true
        // 组件自己有默认的宽高和按根字号算的字号，这里改成占满面板、和页面一样的 14px。
        chat.chatStyle = { width: '100%', height: '560px', border: '1px solid #d7e1e5', borderRadius: '4px', fontSize: '14px' }
        chat.messageStyles = { default: { shared: { bubble: { maxWidth: '80%' } } } }
        chat.htmlClassUtilities = {
            'leave-confirm': {
                events: {
                    click: function (event) {
                        confirm(event.target.getAttribute('data-draft'))
                    },
                },
                styles: {
                    default: {
                        marginTop: '10px',
                        padding: '6px 22px',
                        border: '1px solid #00566e',
                        borderRadius: '4px',
                        backgroundColor: '#00566e',
                        color: '#ffffff',
                        fontSize: '14px',
                        cursor: 'pointer',
                    },
                },
            },
        }
        chat.onInput = onInput
        chat.connect = { handler: handler }
        track(items)
    }

    c.newChat = function () {
        if (c.busy) {
            return
        }
        var old = sessionId
        // 没有提交的暂存文件一并删掉，否则留在 ServiceNow 里没人认领。
        ;[guid, readGuid].forEach(function (target) {
            if (target) {
                $http
                    .get('/api/now/attachment', { params: { sysparm_query: 'table_name=sc_cart_item^table_sys_id=' + target, sysparm_fields: 'sys_id' }, headers: { 'X-UserToken': $window.g_ck } })
                    .then(function (response) {
                        ;((response.data && response.data.result) || []).forEach(function (row) {
                            remove(row.sys_id)
                        })
                    })
            }
        })
        remember('')
        guid = ''
        readGuid = ''
        shown = {}
        draftStatus = {}
        staging = {}
        chat.clearMessages()
        if (old) {
            // 删除上一个会话。
            server({ action: 'reset', session: old })
        }
    }

    $timeout(function () {
        chat = $window.document.getElementById('leave-agent-chat')
        if (!sessionId) {
            configure([])
            return
        }
        // 接着原来的对话：从会话记录取回已有的内容。
        c.busy = true
        server({ action: 'sync', session: sessionId, expect: '' })
            .then(
                function (result) {
                    if (!result.ok) {
                        remember('')
                        configure([])
                        return null
                    }
                    configure(result.items)
                    if (result.state === 'idle') {
                        return null
                    }
                    // 离开页面时这一轮还没结束：接着等完，把后来的回复补上。
                    return poll('').then(
                        function (later) {
                            freshMessages(later).forEach(function (message) {
                                chat.addMessage(message)
                            })
                            track(later.items)
                        },
                        function () {
                            chat.addMessage({ role: 'ai', html: UNAVAILABLE })
                        }
                    )
                },
                function () {
                    configure([])
                }
            )
            .finally(function () {
                c.busy = false
            })
    })
}
