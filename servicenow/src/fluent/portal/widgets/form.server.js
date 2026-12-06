(function () {
    var portal = new x_2336017_leave.LeavePortal()

    // 浏览器端校验的服务器一侧：两条业务校验，申请人取当前登录的用户。
    if (input && input.action === 'checkDates') {
        data.errors = portal.checkDates(input.start, input.end)
        return
    }

    data.errors = []
    data.types = portal.leaveTypes()
    // 提交仍然走 Record Producer，服务器端的默认值、校验和审批流程照常执行。
    data.producer = portal.producerId()
})()
