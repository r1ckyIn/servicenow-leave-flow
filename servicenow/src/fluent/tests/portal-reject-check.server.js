// 以申请人的身份看被拒绝的请假申请。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var portal = new x_2336017_leave.LeavePortal()
    var rows = portal.listMine()
    var detail = portal.getDetail(rows[0].sys_id)
    var texts = []
    for (var i = 0; i < detail.activity.length; i++) {
        texts.push(detail.activity[i].text)
    }
    var all = texts.join('\n')

    assertEqual({ name: '状态是已拒绝', shouldbe: '已拒绝', value: detail.row.status_label })
    assertEqual({ name: '有拒绝理由', shouldbe: true, value: texts.indexOf('拒绝理由：ATF 拒绝理由') > -1 })
    assertEqual({ name: '有中文的审批结果', shouldbe: true, value: texts.indexOf('拒绝了请假申请。') > -1 })
    assertEqual({ name: '有发出审批的条目', shouldbe: true, value: all.indexOf('审批已发给 ATF Manager。') > -1 })
    assertEqual({ name: '没有自动写的英文句子', shouldbe: false, value: /approve task|the task/.test(all) })
    assertEqual({ name: '已拒绝的不能撤回', shouldbe: false, value: detail.can_withdraw })
    assertEqual({ name: '撤回被拒绝', shouldbe: false, value: portal.withdraw(rows[0].sys_id).ok })
    return true
})(outputs, steps, params, stepResult, assertEqual)
