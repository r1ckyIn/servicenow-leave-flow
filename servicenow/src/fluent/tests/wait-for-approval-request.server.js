// ATF 的等待步骤：等审批流程给当前用户提交的请假申请发出审批，最多等 60 秒。
// 审批流程在后台运行，插入请假申请的步骤返回时审批记录可能还没有建好。
// 应用的脚本里没有 sleep，所以用间隔 1 秒的循环查询。
// 查的是当前用户提交的任意一条请假申请的审批，所以用到这个步骤的测试里，测试用户在这一步之前只能提交一条。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var deadline = new GlideDateTime()
    deadline.addSeconds(60)
    while (new GlideDateTime().before(deadline)) {
        var approval = new GlideRecord('sysapproval_approver')
        approval.addQuery('sysapproval.opened_by', gs.getUserID())
        approval.addQuery('state', 'requested')
        approval.setLimit(1)
        approval.query()
        if (approval.hasNext()) {
            return true
        }
        var pause = new GlideDateTime()
        pause.addSeconds(1)
        while (new GlideDateTime().before(pause)) {}
    }
    stepResult.setOutputMessage('等了 60 秒，审批流程仍没有发出审批')
    return false
})(outputs, steps, params, stepResult, assertEqual)
