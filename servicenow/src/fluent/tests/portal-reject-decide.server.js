// 以审批人的身份调用 LeavePortal。这个测试用户名下只有一条待办。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var portal = new x_2336017_leave.LeavePortal()

    assertEqual({ name: '有审批记录的人算审批人', shouldbe: true, value: portal.isApprover() })
    var rows = portal.listPendingApprovals()
    assertEqual({ name: '待办里有一条', shouldbe: 1, value: rows.length })

    var detail = portal.getDetail(rows[0].sys_id)
    assertEqual({ name: '审批人可以审批', shouldbe: true, value: detail.can_approve })
    assertEqual({ name: '审批人不能撤回', shouldbe: false, value: detail.can_withdraw })
    assertEqual({ name: '审批人撤回被拒绝', shouldbe: false, value: portal.withdraw(rows[0].sys_id).ok })
    assertEqual({ name: '审批结果只能是批准或拒绝', shouldbe: false, value: portal.decide(rows[0].sys_id, 'cancelled', '').ok })

    assertEqual({ name: '拒绝成功', shouldbe: true, value: portal.decide(rows[0].sys_id, 'rejected', 'ATF 拒绝理由').ok })
    assertEqual({ name: '再次审批被拒绝', shouldbe: false, value: portal.decide(rows[0].sys_id, 'approved', '').ok })
    assertEqual({ name: '待办清空', shouldbe: 0, value: portal.listPendingApprovals().length })
    return true
})(outputs, steps, params, stepResult, assertEqual)
