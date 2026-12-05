// ATF 的等待步骤：固定等 10 秒，让后台的审批流程有时间启动并跑到发审批的那一步。
// 用在「提交后立刻撤回」的测试里：这种情况下审批流程不应该发审批，所以没有可以等的记录，只能等时间。
// 审批流程通常在提交后一两秒内启动。应用的脚本里没有 sleep，所以用循环等。
;(function (outputs, steps, params, stepResult, assertEqual) {
    var deadline = new GlideDateTime()
    deadline.addSeconds(10)
    while (new GlideDateTime().before(deadline)) {}
    return true
})(outputs, steps, params, stepResult, assertEqual)
