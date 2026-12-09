// 以审批人的身份调用 LeavePortal。这个测试用户名下有两条待办。
// 审批流程在后台运行，审批记录可能还没有建好，所以先用间隔 1 秒的循环等角标数量到 2，最多等 60 秒。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var portal = new x_2336017_leave.LeavePortal()

    var deadline = new GlideDateTime()
    deadline.addSeconds(60)
    while (portal.pendingApprovalCount() < 2 && new GlideDateTime().before(deadline)) {
        var pause = new GlideDateTime()
        pause.addSeconds(1)
        while (new GlideDateTime().before(pause)) {}
    }

    assertEqual({ name: '两条待办时角标是 2', shouldbe: 2, value: portal.pendingApprovalCount() })
    var rows = portal.listPendingApprovals()
    assertEqual({ name: '待办列表有两条', shouldbe: 2, value: rows.length })

    assertEqual({ name: '拒绝成功', shouldbe: true, value: portal.decide(rows[0].sys_id, 'rejected', 'ATF 拒绝理由').ok })
    assertEqual({ name: '处理掉一条后角标是 1', shouldbe: 1, value: portal.pendingApprovalCount() })
    return true
})(outputs, steps, params, stepResult, assertEqual)
