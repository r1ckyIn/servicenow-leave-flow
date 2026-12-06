api.controller = function ($http, $q, $window, $timeout) {
    var c = this
    var FIELDS = ['type', 'start', 'end', 'reason']

    c.form = { type: '', start: null, end: null, reason: '' }
    c.files = []
    c.tried = false
    c.submitting = false
    c.dateErrors = []
    c.serverErrors = []

    // 日期输入框给出的是 Date，接口和校验要 yyyy-MM-dd。
    function toDateString(value) {
        if (!value) {
            return ''
        }
        function pad(n) {
            return (n < 10 ? '0' : '') + n
        }
        return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate())
    }

    function isEmpty(field) {
        var value = c.form[field]
        return field === 'reason' ? !String(value || '').trim() : !value
    }

    c.missing = function (field) {
        return c.tried && isEmpty(field)
    }

    // 标红：必填项没填，或者日期没有通过校验。
    c.invalid = function (field) {
        return c.missing(field) || ((field === 'start' || field === 'end') && c.dateErrors.length > 0)
    }

    // 两个日期都填了就问服务器：结束日期不早于开始日期，日期不和本人已有的请假申请重叠。
    c.checkDates = function () {
        var start = toDateString(c.form.start)
        var end = toDateString(c.form.end)
        if (!start || !end) {
            c.dateErrors = []
            return $q.when([])
        }
        return c.server.get({ action: 'checkDates', start: start, end: end }).then(function (response) {
            // 等待期间日期又被改了的话，这次的结果作废。
            if (start === toDateString(c.form.start) && end === toDateString(c.form.end)) {
                c.dateErrors = response.data.errors || []
            }
            return c.dateErrors
        })
    }

    // 每个文件记下传上去之后的 sys_id。提交失败后再提交时，已经传过的文件不重传。
    c.addFiles = function (fileList) {
        if (c.submitting) {
            return
        }
        for (var i = 0; i < fileList.length; i++) {
            c.files.push({ file: fileList[i], sysId: '' })
        }
    }

    // 移除已经传上去的文件时，把服务器上的那一份也删掉，否则它会随提交挂到请假申请上。
    c.removeFile = function (index) {
        var removed = c.files.splice(index, 1)[0]
        if (removed && removed.sysId) {
            $http.delete('/api/now/attachment/' + removed.sysId, { headers: { 'X-UserToken': $window.g_ck } })
        }
    }

    function focusField(id) {
        $timeout(function () {
            var element = $window.document.getElementById(id)
            if (element) {
                element.scrollIntoView({ block: 'center', behavior: 'smooth' })
                element.focus({ preventScroll: true })
            }
        })
    }

    // 服务器返回的提示里，中文标点是 HTML 转义过的，显示前解码。
    function decode(text) {
        var box = $window.document.createElement('textarea')
        box.innerHTML = String(text || '')
        return box.value
    }

    function newGuid() {
        var guid = ''
        for (var i = 0; i < 32; i++) {
            guid += Math.floor(Math.random() * 16).toString(16)
        }
        return guid
    }

    // 附件和自带表单的做法一样：先传到 sc_cart_item 加一个 GUID 上，提交时带上 GUID，文件随提交转到请假申请上。
    // 一张表单只用一个 GUID，提交失败后再提交时沿用，不留下没人认领的附件。
    var guid = newGuid()

    function uploadFiles() {
        return c.files.reduce(function (chain, item) {
            return chain.then(function () {
                if (item.sysId) {
                    return null
                }
                return $http
                    .post('/api/now/attachment/file', item.file, {
                        params: { table_name: 'sc_cart_item', table_sys_id: guid, file_name: item.file.name },
                        headers: { 'Content-Type': item.file.type || 'application/octet-stream', 'X-UserToken': $window.g_ck },
                        transformRequest: angular.identity,
                    })
                    .then(function (response) {
                        item.sysId = (response.data && response.data.result && response.data.result.sys_id) || ''
                    })
            })
        }, $q.when())
    }

    function fail(messages) {
        c.submitting = false
        c.serverErrors = messages
        $window.scrollTo(0, 0)
    }

    c.submit = function () {
        if (c.submitting) {
            return
        }
        c.tried = true
        c.serverErrors = []
        var firstMissing = FIELDS.filter(isEmpty)[0]
        if (firstMissing) {
            focusField('leave-' + firstMissing)
            return
        }
        c.submitting = true
        c.checkDates()
            .then(function (errors) {
                if (errors.length) {
                    c.submitting = false
                    focusField('leave-start')
                    return $q.reject('dates')
                }
                return uploadFiles().then(function () {
                    var body = {
                        variables: {
                            req_leave_type: c.form.type,
                            req_start_date: toDateString(c.form.start),
                            req_end_date: toDateString(c.form.end),
                            req_reason: String(c.form.reason).trim(),
                        },
                        get_portal_messages: 'true',
                        sysparm_no_validation: 'true',
                    }
                    if (c.files.length) {
                        body.sysparm_item_guid = guid
                    }
                    return $http.post('/api/sn_sc/v1/servicecatalog/items/' + c.data.producer + '/submit_producer', body, {
                        headers: { 'X-UserToken': $window.g_ck },
                    })
                })
            })
            .then(
                function (response) {
                    var result = (response.data && response.data.result) || {}
                    // 被服务器端校验拒绝时接口仍然返回 200，要靠 sys_id 和 number 判断。
                    if (!result.number || !result.sys_id || result.sys_id === '-1') {
                        var messages = (result.$$uiNotification || []).map(function (n) {
                            return decode(n.message)
                        })
                        fail(messages.length ? messages : ['服务器没有给出原因，请稍后重试。'])
                        return
                    }
                    // 详情页读到这个标记后显示一次「已提交」，然后清掉，刷新页面不会再出现。
                    try {
                        $window.sessionStorage.setItem('leave_notice', '请假申请 ' + result.number + ' 已提交。')
                    } catch (e) {}
                    $window.location.href = '?id=x_2336017_leave_detail&sys_id=' + result.sys_id
                },
                function (error) {
                    if (error !== 'dates') {
                        fail(['提交时出错，请稍后重试。'])
                    }
                }
            )
    }
}
