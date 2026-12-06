// 以另一名员工的身份调用 LeavePortal，对象是同一个直属上级名下别人提交的那条请假申请。
// 请假申请表的查询规则不让这名员工查到别人的记录，所以从审批记录上取这条请假申请的 sys_id。
;(function (outputs, steps, params, stepResult, assertEqual) {
    // scoped app 里的 gs.getUser() 没有 getManagerID()，从用户记录上读直属上级。
    var me = new GlideRecord('sys_user')
    me.get(gs.getUserID())
    var approval = new GlideRecord('sysapproval_approver')
    approval.addQuery('approver', me.getValue('manager'))
    approval.addQuery('state', 'requested')
    approval.addQuery('source_table', 'x_2336017_leave_request')
    approval.setLimit(1)
    approval.query()
    if (!approval.next()) {
        stepResult.setOutputMessage('没有找到别人那条请假申请的审批记录')
        return false
    }
    var leaveId = String(approval.getValue('sysapproval'))
    var portal = new x_2336017_leave.LeavePortal()

    assertEqual({ name: '详情读不到', shouldbe: true, value: portal.getDetail(leaveId) === null })
    assertEqual({ name: '撤回被拒绝', shouldbe: false, value: portal.withdraw(leaveId).ok })
    assertEqual({ name: '批准被拒绝', shouldbe: false, value: portal.decide(leaveId, 'approved', '').ok })
    assertEqual({ name: '拒绝被拒绝', shouldbe: false, value: portal.decide(leaveId, 'rejected', 'ATF').ok })
    assertEqual({ name: '不算审批人', shouldbe: false, value: portal.isApprover() })
    assertEqual({ name: '自己的列表是空的', shouldbe: 0, value: portal.listMine().length })
    assertEqual({ name: '待办是空的', shouldbe: 0, value: portal.listPendingApprovals().length })
    return true
})(outputs, steps, params, stepResult, assertEqual)
