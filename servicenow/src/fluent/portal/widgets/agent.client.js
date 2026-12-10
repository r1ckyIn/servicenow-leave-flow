api.controller = function ($scope, $http, $q, $window, $timeout, $rootScope) {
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
    // 请假 Portal 的主题色（按钮用的那一个）和边框、次要文字的颜色，和 leave.scss 一致。
    var BRAND = '#00566e'
    var BORDER = '#d7e1e5'
    var MUTED = '#4a5e65'
    // 消息栏和输入框的宽度：最宽 800px，窗口更窄时两边各留 16px。
    var COLUMN = 'min(800px, calc(100% - 32px))'
    var GUTTER = 'calc((100% - ' + COLUMN + ') / 2)'
    // 注入组件内部的样式。组件的元素在 Shadow DOM 里，页面的样式进不去。
    // 不用模板字符串：Service Portal 会把 widget 脚本里的「$」加花括号当成翻译宏删掉。
    var STYLE = [
        // 消息区占满宽度（滚动条在窗口右边），内容居中成一栏；顶部留出「新对话」按钮的位置。
        '#messages { padding: 32px ' + GUTTER + ' 24px; box-sizing: border-box; }',
        '.inner-message-container { width: 100%; }',
        // 新消息从下方轻轻弹入。
        '.outer-message-container { animation: leave-pop 200ms ease-out; }',
        // 助手一侧：头像占左边一列，和气泡同一行；名字在气泡正上方，左缘和气泡对齐。
        '.inner-message-container:has(.ai-message-text) { display: grid; grid-template-columns: 32px minmax(0, 1fr); column-gap: 8px; }',
        '.inner-message-container:has(.ai-message-text) > .avatar-container { grid-column: 1; grid-row: 2; align-self: start; margin: 4px 0 0; }',
        '.inner-message-container:has(.ai-message-text) > .name { grid-column: 2; grid-row: 1; margin: 16px 0 4px; font-size: 13px; color: ' + MUTED + '; }',
        '.inner-message-container:has(.ai-message-text) > .message-bubble { grid-column: 2; grid-row: 2; }',
        '.deep-chat-top-message > .inner-message-container:has(.ai-message-text) > .message-bubble { margin-top: 0; }',
        // 同一方连着发的几条算一组，头像和名字只放在一组的第一条旁边（deep-chat 自己是放在最后一条，用 !important 盖掉它写在元素上的样式）。
        '.message-bubble { margin-top: 4px; }',
        '.deep-chat-top-message .message-bubble { margin-top: 16px; }',
        '.avatar-container, .name { visibility: visible !important; }',
        '.outer-message-container:not(.deep-chat-top-message) .avatar-container { visibility: hidden !important; }',
        '.outer-message-container:not(.deep-chat-top-message) .name { display: none; }',
        // 头像 32px，和气泡的第一行垂直居中：气泡内边距 8px、行高 24px，第一行的中线在气泡顶下 20px，头像顶边在气泡顶下 4px。两侧一致。
        '.avatar-container { margin-top: 4px; }',
        '.deep-chat-top-message > .inner-message-container:not(:has(.ai-message-text)) > .avatar-container { margin-top: 20px; }',
        '.end-item-position { margin-inline-start: 8px; }',
        '.avatar { padding: 0; width: 32px; height: 32px; border-radius: 50%; }',
        // 卡片自己有边框和底色，外面的气泡去掉。
        '.message-bubble:has(.leave-card) { padding: 0 !important; background-color: transparent !important; }',
        '.message-bubble a { color: ' + BRAND + '; text-decoration: underline; }',
        // 员工发出的图片显示成缩略图。
        '.image-message { background-color: transparent; }',
        '.image-message img { width: auto; height: auto; max-width: 220px; max-height: 220px; object-fit: contain; border-radius: 16px; }',
        // 「正在输入」：三个跳动的圆点。
        '.leave-typing { display: flex; align-items: center; gap: 4px; height: 24px; padding: 0 4px; }',
        '.leave-typing span { width: 8px; height: 8px; border-radius: 50%; background-color: #8a9ca2; animation: leave-bounce 1.2s infinite ease-in-out; }',
        '.leave-typing span:nth-child(2) { animation-delay: 0.15s; }',
        '.leave-typing span:nth-child(3) { animation-delay: 0.3s; }',
        '@keyframes leave-pop { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }',
        '@keyframes leave-bounce { 0%, 60%, 100% { transform: translateY(0); opacity: 0.6; } 30% { transform: translateY(-5px); opacity: 1; } }',
        '@media (prefers-reduced-motion: reduce) { .outer-message-container { animation: none; } .leave-typing span { animation: none; } }',
        // 空对话的欢迎区。
        '.intro-panel { top: -32px; }',
        '.leave-intro { width: ' + COLUMN + '; text-align: center; color: #2e3d43; }',
        '.leave-intro-avatar { display: inline-block; width: 48px; height: 48px; border-radius: 50%; background: url("' + assistantAvatarSrc() + '") center / cover; }',
        '.leave-intro-title { margin: 16px 0 8px; font-size: 24px; font-weight: 500; }',
        '.leave-intro-text { margin-bottom: 24px; font-size: 15px; color: ' + MUTED + '; }',
        '.leave-intro-examples { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; max-width: 640px; margin: 0 auto; }',
        '.leave-example { padding: 12px 16px; border: 1px solid ' + BORDER + '; border-radius: 16px; background-color: #ffffff; color: #2e3d43; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }',
        '.leave-example:hover, .leave-example:focus { border-color: ' + BRAND + '; background-color: #f3f8f9; outline: none; }',
        // 输入框：高 52px 的圆角胶囊，和消息栏同宽。回形针和发送按钮都是 36px 的圆，离胶囊的边 8px（上下左右一致），文字离按钮 8px。
        // 下面 inset 里的 -8px 和 21px 是照预览页里量出来的结果定的：组件把按钮放在比 inset 字面值多 16px（左右）、少 11px（上下）的位置。
        '#input { padding-bottom: 8px; }',
        '#text-input-container { box-sizing: border-box; width: ' + COLUMN + '; margin: 4px 0 16px; border: 1px solid ' + BORDER + '; border-radius: 26px; box-shadow: 0 2px 10px rgba(56, 56, 56, 0.08); }',
        '#text-input-container:focus-within { border-color: ' + BRAND + '; }',
        '#text-input { box-sizing: border-box; min-height: 50px; padding: 13px 51px !important; line-height: 24px; }',
        '.inside-start { inset-inline-start: calc(' + GUTTER + ' - 8px); inset-block-end: 21px; }',
        '.inside-end { inset-inline-end: calc(' + GUTTER + ' - 8px); inset-block-end: 21px; }',
        '.inside-start svg { flex: none; margin: 0; position: static !important; transform: none !important; }',
        // 已放进来、还没发出的文件列在输入框上方，沿用组件自己的缩略图和文件名，只调尺寸。
        '#file-attachment-container { width: ' + COLUMN + '; left: ' + GUTTER + '; top: -68px; height: 64px; padding: 8px 12px 0; box-sizing: border-box; border-radius: 16px; background-color: #f3f8f9; }',
        '.file-attachment { width: 44px; height: 44px; margin: 0 12px 0 0; }',
        '.file-attachment:has(.border-bound-attachment) { width: 160px; background-color: #ffffff; }',
        '.border-bound-attachment { border-color: ' + BORDER + '; border-radius: 8px; }',
        '.any-file-attachment-text { padding: 0 8px; font-size: 13px; }',
        '.image-attachment { border-radius: 8px; }',
        // 等回复时发送按钮里是三个静止的白点。
        '.loading-submit-button { inset-block-end: 0; inset-inline-start: calc(-9990px - 0.4em); background-color: #ffffff; color: #ffffff; animation: none;' +
            ' box-shadow: 9990px 0 #ffffff, calc(9990px + 0.44em) 0 0 0 #ffffff, calc(9990px + 0.8em) 0 0 0 #ffffff; }',
        '#drag-and-drop { border-color: ' + BRAND + '; background-color: rgba(0, 86, 110, 0.08); border-radius: 16px; }',
    ].join('\n')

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

    // 圆形的文字头像，画成 SVG 图片：deep-chat 的头像只收图片地址。颜色和字重同详情页活动记录里的头像。
    function avatarSrc(text) {
        var svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
            '<circle cx="32" cy="32" r="32" fill="#c9d3d6"/>' +
            '<text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="Helvetica Neue, Arial, PingFang SC, Microsoft YaHei, sans-serif" font-size="23" font-weight="600" fill="#2e3d43">' +
            escapeHtml(text) +
            '</text></svg>'
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    }

    // 助手的头像：主题色圆底加一大一小两颗白色四角星。星的四条边是向内凹的曲线，控制点离中心 0.18 倍半径。
    function starPath(cx, cy, r) {
        var k = r * 0.18
        return (
            'M' + cx + ' ' + (cy - r) +
            'Q' + (cx + k) + ' ' + (cy - k) + ' ' + (cx + r) + ' ' + cy +
            'Q' + (cx + k) + ' ' + (cy + k) + ' ' + cx + ' ' + (cy + r) +
            'Q' + (cx - k) + ' ' + (cy + k) + ' ' + (cx - r) + ' ' + cy +
            'Q' + (cx - k) + ' ' + (cy - k) + ' ' + cx + ' ' + (cy - r) + 'Z'
        )
    }

    function assistantAvatarSrc() {
        var svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
            '<circle cx="32" cy="32" r="32" fill="' + BRAND + '"/>' +
            '<path d="' + starPath(28, 36, 17) + starPath(45, 19, 8) + '" fill="#fff"/></svg>'
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    }

    // 头像里的字：人名取每个词的首字母，和详情页的写法一致。
    function initials(name) {
        return String(name || '')
            .split(' ')
            .map(function (word) {
                return word.charAt(0)
            })
            .join('')
            .slice(0, 2)
    }

    function userName() {
        var user = $rootScope.user || {}
        return user.name || [user.first_name, user.last_name].join(' ').trim()
    }

    function escapeHtml(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
    }

    // 草稿卡片：白底、细边框、圆角，外面的气泡由 STYLE 去掉。deep-chat 的消息在 Shadow DOM 里，页面的样式进不去，所以样式写在元素上。
    function cardHtml(item) {
        var card = item.card
        var rows = []
        function row(label, value) {
            rows.push(
                '<tr><td style="padding:4px 16px 4px 0;color:' + MUTED + ';white-space:nowrap;vertical-align:top">' +
                    label +
                    '</td><td style="padding:4px 0;white-space:pre-wrap;word-break:break-word">' +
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
            '<div class="leave-card" style="min-width:280px;padding:16px;border:1px solid ' +
            BORDER +
            ';border-radius:16px;background-color:#ffffff;box-shadow:0 1px 4px rgba(56,56,56,0.08)">' +
            '<div style="font-weight:600;font-size:15px;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid ' +
            BORDER +
            '">' +
            (card.action === 'submit' ? '请假申请草稿' : '撤回请假申请') +
            '</div>' +
            '<table style="border-collapse:collapse;font-size:14px;color:#2e3d43">' +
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
        // 先设注入的样式：组件只在第一次渲染时用它。
        chat.auxiliaryStyle = STYLE
        chat.history = items.map(toMessage)
        chat.textInput = {
            placeholder: { text: '例如：明天发烧，请一天病假', style: { color: '#8a9ca2' } },
            styles: { container: {}, text: { fontSize: '15px' } },
        }
        chat.mixedFiles = {
            files: { maxNumberOfFiles: 10 },
            button: {
                position: 'inside-start',
                styles: {
                    container: { default: { width: '36px', height: '36px', padding: '0', boxSizing: 'border-box', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }, hover: { backgroundColor: '#eef3f5' } },
                    svg: { styles: { default: { width: '20px', height: '20px' } } },
                },
            },
        }
        chat.dragAndDrop = true
        chat.submitButtonStyles = {
            position: 'inside-end',
            submit: {
                container: {
                    default: { width: '36px', height: '36px', padding: '0', borderRadius: '50%', backgroundColor: BRAND, display: 'flex', alignItems: 'center', justifyContent: 'center' },
                    hover: { backgroundColor: '#003f51' },
                },
                svg: { styles: { default: { width: '18px', height: '18px', filter: 'brightness(0) invert(1)' } } },
            },
            loading: { container: { default: { backgroundColor: '#8a9ca2' } } },
            disabled: { container: { default: { backgroundColor: '#c9d3d6', cursor: 'default' } } },
        }
        // 组件自己有默认的宽高和按根字号算的字号，这里改成占满外层、正文 15px。
        chat.chatStyle = { width: '100%', height: '100%', border: 'none', backgroundColor: '#ffffff', fontSize: '15px' }
        chat.avatars = { ai: { src: assistantAvatarSrc() }, user: { src: avatarSrc(initials(userName())) } }
        chat.names = { ai: { text: '请假助手' }, user: { style: { display: 'none' } } }
        var bubble = { maxWidth: '78%', padding: '8px 16px', borderRadius: '16px', lineHeight: '24px' }
        chat.messageStyles = {
            default: {
                shared: { bubble: bubble },
                user: { bubble: { backgroundColor: BRAND, color: '#ffffff', borderBottomRightRadius: '4px' } },
                ai: { bubble: { backgroundColor: '#eef3f5', color: '#1f2d33', borderTopLeftRadius: '4px' } },
            },
            image: { user: { bubble: { padding: '0', backgroundColor: 'transparent' } } },
            loading: {
                message: {
                    html: '<div class="leave-typing"><span></span><span></span><span></span></div>',
                    styles: { bubble: { padding: '8px 16px', borderRadius: '16px', borderTopLeftRadius: '4px', backgroundColor: '#eef3f5' } },
                },
            },
        }
        chat.htmlClassUtilities = {
            'leave-confirm': {
                events: {
                    click: function (event) {
                        confirm(event.target.getAttribute('data-draft'))
                    },
                },
                styles: {
                    default: {
                        marginTop: '12px',
                        padding: '8px 24px',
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

    // 点欢迎区的示例句，和员工自己打这句话再发送一样。点击由 AngularJS 绑定一次（ng-click），不经 deep-chat。
    c.example = function (event) {
        if (c.busy || !chat) {
            return
        }
        chat.submitUserMessage({ text: event.currentTarget.textContent.trim() })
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

    // 聊天区从页头的底边一直到窗口底部。页头的高度不写死：每次量，窗口大小变化时重量。
    // leave.scss 里请假助手的几条规则（说明写在这里，不写在 leave.scss：中文的「//」注释行会让紧跟的规则在 Service Portal 的 SCSS 编译里丢失）：
    // .leave-agent 固定定位、占满窗口，不受外层容器内边距的影响，top 由这里设；页面自己不滚动，只有组件里的消息区滚动。
    // .leave-agent-chat 设 display: block：deep-chat 是自定义元素，默认不是块级，不设时宽度只有 100px。
    // 顶边取聊天区上方最近的可见元素（页头）的底边，而不是聊天区原本的位置：页面主体有上内边距，用原本的位置会在页头下面留一条缝。
    // 从聊天区往外一层层找前面的兄弟元素，第一层找到的就是紧挨在上方的东西；都没有时退回原本的位置。
    function topEdge(anchor) {
        var limit = anchor.getBoundingClientRect().top
        for (var node = anchor; node && node !== $window.document.body; node = node.parentElement) {
            var edge = -1
            for (var sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
                var rect = sibling.getBoundingClientRect()
                if (rect.height > 2 && rect.bottom <= limit + 1) {
                    edge = Math.max(edge, rect.bottom)
                }
            }
            if (edge >= 0) {
                return edge
            }
        }
        return limit
    }

    function fit() {
        var box = $window.document.getElementById('leave-agent')
        if (box) {
            box.style.top = Math.max(0, Math.round(topEdge(box.parentNode))) + 'px'
        }
    }
    angular.element($window).on('resize', fit)
    $scope.$on('$destroy', function () {
        angular.element($window).off('resize', fit)
    })
    fit()

    $timeout(function () {
        fit()
        // 页头的菜单项是后加载的，可能把页头撑高，过一会儿再量一次。
        $timeout(fit, 1000)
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
