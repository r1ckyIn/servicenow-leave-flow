// 浏览器端校验通过 GlideAjax 调用的入口。只做转发，规则在 src/server/leave-request-client-check.ts。
var LeaveRequestAjax = Class.create()
LeaveRequestAjax.prototype = Object.extendsObject(global.AbstractAjaxProcessor, {
    checkDates: function () {
        var check = require('./src/server/leave-request-client-check.ts')
        return check.checkLeaveDatesForCurrentUser(
            String(this.getParameter('sysparm_start_date') || ''),
            String(this.getParameter('sysparm_end_date') || '')
        )
    },

    type: 'LeaveRequestAjax',
})
