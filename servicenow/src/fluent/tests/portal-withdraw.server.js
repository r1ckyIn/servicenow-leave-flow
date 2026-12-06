// 以申请人的身份调用 LeavePortal。这个测试用户只提交了一条请假申请：2031-03-03 至 2031-03-04。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var portal = new x_2336017_leave.LeavePortal()

    var rows = portal.listMine()
    assertEqual({ name: '列表里有一条', shouldbe: 1, value: rows.length })
    assertEqual({ name: '状态是待审批', shouldbe: '待审批', value: rows[0].status_label })
    assertEqual({ name: '申请人不算审批人', shouldbe: false, value: portal.isApprover() })

    assertEqual({ name: '同一段日期报重叠', shouldbe: 1, value: portal.checkDates('2031-03-04', '2031-03-05').length })
    assertEqual({
        name: '结束日期早于开始日期报错',
        shouldbe: '结束日期不能早于开始日期。',
        value: portal.checkDates('2031-05-09', '2031-05-07')[0],
    })
    assertEqual({ name: '不重叠的日期没有报错', shouldbe: 0, value: portal.checkDates('2031-05-07', '2031-05-09').length })

    var before = portal.getDetail(rows[0].sys_id)
    assertEqual({ name: '待审批时可以撤回', shouldbe: true, value: before.can_withdraw })
    assertEqual({ name: '申请人不能审批', shouldbe: false, value: before.can_approve })
    assertEqual({ name: '申请人审批被拒绝', shouldbe: false, value: portal.decide(rows[0].sys_id, 'approved', '').ok })

    assertEqual({ name: '撤回成功', shouldbe: true, value: portal.withdraw(rows[0].sys_id).ok })

    var after = portal.getDetail(rows[0].sys_id)
    assertEqual({ name: '状态是已撤回', shouldbe: '已撤回', value: after.row.status_label })
    assertEqual({ name: '已撤回的不能再撤回', shouldbe: false, value: after.can_withdraw })
    assertEqual({
        name: '活动记录最新一条是撤回说明',
        shouldbe: '申请人撤回了请假申请。撤回前的状态：待审批。',
        value: after.activity[0].text,
    })
    assertEqual({
        name: '活动记录最早一条是提交',
        shouldbe: '提交了请假申请。',
        value: after.activity[after.activity.length - 1].text,
    })
    assertEqual({ name: '再次撤回被拒绝', shouldbe: false, value: portal.withdraw(rows[0].sys_id).ok })
    assertEqual({ name: '撤回后这段日期可以重新提交', shouldbe: 0, value: portal.checkDates('2031-03-03', '2031-03-04').length })
    return true
})(outputs, steps, params, stepResult, assertEqual)
