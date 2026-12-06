(function () {
    var portal = new x_2336017_leave.LeavePortal()
    var leaveId = String((input && input.sys_id) || $sp.getParameter('sys_id') || '')

    // 撤回和审批都在服务器端执行，规则由请假申请表上的 Business Rule 和审批记录把关。
    data.result = null
    if (input && input.action === 'withdraw') {
        data.result = portal.withdraw(leaveId)
    } else if (input && input.action === 'decide') {
        data.result = portal.decide(leaveId, input.decision, input.reason)
    }

    data.sys_id = leaveId
    // 读不到（不存在或没有权限）时是 null，页面显示同一句话。
    data.detail = portal.getDetail(leaveId)
    data.from = $sp.getParameter('from') === 'approvals' ? 'approvals' : 'list'
})()
