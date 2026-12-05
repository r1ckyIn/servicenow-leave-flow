// 开始日期或结束日期一改就执行：两个日期都填好后问服务器，有问题就在结束日期下面显示提示。
function onChange(control, oldValue, newValue, isLoading) {
    if (isLoading) {
        return
    }
    var start = g_form.getValue('req_start_date')
    var end = g_form.getValue('req_end_date')
    g_form.hideFieldMsg('req_end_date', true)
    if (!start || !end) {
        return
    }
    var ajax = new GlideAjax('x_2336017_leave.LeaveRequestAjax')
    ajax.addParam('sysparm_name', 'checkDates')
    ajax.addParam('sysparm_start_date', start)
    ajax.addParam('sysparm_end_date', end)
    ajax.getXMLAnswer(function (answer) {
        // 等待期间日期又改了的话，这次的结果已经过时，丢掉。
        if (g_form.getValue('req_start_date') !== start || g_form.getValue('req_end_date') !== end) {
            return
        }
        // 服务器没有答复或答复读不懂时不提示，由服务器端校验把关。
        var errors = []
        try {
            errors = JSON.parse(answer).errors || []
        } catch (e) {
            errors = []
        }
        g_form.hideFieldMsg('req_end_date', true)
        for (var i = 0; i < errors.length; i++) {
            g_form.showFieldMsg('req_end_date', errors[i], 'error')
        }
    })
}
