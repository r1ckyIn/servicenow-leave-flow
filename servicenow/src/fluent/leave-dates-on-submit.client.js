// 在 Service Portal 上点提交时执行：先问服务器，没有问题再真正提交。
// onSubmit 必须立刻返回，等不了服务器的回答。所以第一次先返回 false 拦住提交，
// 服务器答复没有问题后记下检查过的日期再提交一次，第二次看到日期没变就放行。
function onSubmit() {
    var start = g_form.getValue('req_start_date')
    var end = g_form.getValue('req_end_date')
    if (!start || !end) {
        // 日期没填由表单的必填检查处理。
        return true
    }
    var dates = start + '|' + end
    if (g_scratchpad.leaveDatesChecked === dates) {
        // 只放行一次。这次提交被别的检查拦下的话，下次点提交要重新问服务器。
        g_scratchpad.leaveDatesChecked = ''
        return true
    }
    if (g_scratchpad.leaveDatesChecking) {
        // 上一次点提交还在等服务器答复，不重复发请求，避免连点两次提交两份。
        return false
    }
    g_scratchpad.leaveDatesChecking = true
    // 记下这次点的是哪个按钮，重新提交时用同一个。
    var actionName = g_form.getActionName()
    var ajax = new GlideAjax('x_2336017_leave.LeaveRequestAjax')
    ajax.addParam('sysparm_name', 'checkDates')
    ajax.addParam('sysparm_start_date', start)
    ajax.addParam('sysparm_end_date', end)
    ajax.getXMLAnswer(function (answer) {
        g_scratchpad.leaveDatesChecking = false
        // 服务器没有答复或答复读不懂时放行，由服务器端校验把关。
        var errors = []
        try {
            errors = JSON.parse(answer).errors || []
        } catch (e) {
            errors = []
        }
        g_form.hideFieldMsg('req_end_date', true)
        if (errors.length > 0) {
            for (var i = 0; i < errors.length; i++) {
                g_form.showFieldMsg('req_end_date', errors[i], 'error', true)
            }
            return
        }
        g_scratchpad.leaveDatesChecked = dates
        g_form.submit(actionName)
    })
    return false
}
