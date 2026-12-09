api.controller = function ($window, $timeout) {
    var c = this

    c.back =
        c.data.from === 'approvals'
            ? { page: 'x_2336017_leave_approvals', label: '待我审批' }
            : { page: 'x_2336017_leave_requests', label: '我的请假申请' }
    c.busy = false
    c.rejecting = false
    c.withdrawing = false
    c.rejectReason = ''
    // 表单提交成功后留下的一次性提示。读完就清掉，刷新页面不会再出现。
    c.notice = null
    try {
        var pending = $window.sessionStorage.getItem('leave_notice')
        $window.sessionStorage.removeItem('leave_notice')
        if (pending && c.data.detail) {
            c.notice = { error: false, text: pending }
        }
    } catch (e) {}

    // 头像里的字：人名取每个词的首字母，「请假应用」取「假」。
    c.initials = function (name) {
        if (name === '请假应用') {
            return '假'
        }
        return String(name || '')
            .split(' ')
            .map(function (word) {
                return word.charAt(0)
            })
            .join('')
            .slice(0, 2)
    }

    function run(payload, onSuccess) {
        c.busy = true
        c.notice = null
        payload.sys_id = c.data.sys_id
        return c.server.get(payload).then(
            function (response) {
                c.busy = false
                c.rejecting = false
                c.withdrawing = false
                // 不论成功失败，页面都换成服务器返回的最新内容。
                c.data.detail = response.data.detail
                var result = response.data.result
                if (result && result.ok) {
                    onSuccess()
                } else {
                    c.notice = { error: true, text: (result && result.error) || '操作没有成功。' }
                }
            },
            function () {
                c.busy = false
                c.notice = { error: true, text: '操作没有成功，请刷新页面后重试。' }
            }
        )
    }

    c.openWithdraw = function () {
        c.withdrawing = true
        $timeout(function () {
            var button = $window.document.getElementById('leave-withdraw-confirm')
            if (button) {
                button.focus()
            }
        })
    }

    c.withdraw = function () {
        run({ action: 'withdraw' }, function () {
            c.notice = { error: false, text: '请假申请已撤回。' }
        })
    }

    c.openReject = function () {
        c.rejecting = true
        $timeout(function () {
            var box = $window.document.getElementById('leave-reject-reason')
            if (box) {
                box.focus()
            }
        })
    }

    c.decide = function (decision) {
        var number = c.data.detail.row.number
        run({ action: 'decide', decision: decision, reason: decision === 'rejected' ? c.rejectReason : '' }, function () {
            // 「待我审批」读到这个标记后显示一次结果，然后清掉。
            try {
                $window.sessionStorage.setItem('leave_notice', number + (decision === 'approved' ? ' 已批准。' : ' 已拒绝。'))
            } catch (e) {}
            $window.location.href = '?id=x_2336017_leave_approvals'
        })
    }
}
