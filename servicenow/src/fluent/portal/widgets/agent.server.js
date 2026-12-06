(function () {
    // 页面的每个动作都转给 LeaveAgent，逻辑在 src/server/agent-chat.ts。
    if (input && input.action) {
        data.result = new x_2336017_leave.LeaveAgent().handle(input)
    }
})()
