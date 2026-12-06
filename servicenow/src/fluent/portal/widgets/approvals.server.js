(function () {
    // 只列等待当前用户处理的请假申请。
    data.rows = new x_2336017_leave.LeavePortal().listPendingApprovals()
})()
