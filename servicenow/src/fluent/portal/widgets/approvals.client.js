api.controller = function ($window) {
    var c = this

    // 审批页面处理完一条后留下的一次性提示。读完就清掉，刷新页面不会再出现。
    c.notice = ''
    try {
        c.notice = $window.sessionStorage.getItem('leave_notice') || ''
        $window.sessionStorage.removeItem('leave_notice')
    } catch (e) {}
}
