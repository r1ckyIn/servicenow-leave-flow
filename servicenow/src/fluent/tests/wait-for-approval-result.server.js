// ATF 的等待步骤：等审批流程把批准或拒绝的结果写回请假申请的状态，最多等 60 秒。
// 以审批人的身份运行，查的是指派给当前用户、状态已经不是待审批的请假申请。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var deadline = new GlideDateTime()
    deadline.addSeconds(60)
    while (new GlideDateTime().before(deadline)) {
        var leave = new GlideRecord('x_2336017_leave_request')
        leave.addQuery('assigned_to', gs.getUserID())
        leave.addQuery('leave_status', 'IN', 'approved,rejected')
        leave.setLimit(1)
        leave.query()
        if (leave.hasNext()) {
            return true
        }
        var pause = new GlideDateTime()
        pause.addSeconds(1)
        while (new GlideDateTime().before(pause)) {}
    }
    stepResult.setOutputMessage('等了 60 秒，审批流程仍没有把结果写回请假申请')
    return false
})(outputs, steps, params, stepResult, assertEqual)
