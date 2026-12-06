// 请假 Portal 的 widget 和菜单调用的入口。只做转发，逻辑在 src/server/leave-portal.ts。
// 不能从浏览器直接调用（clientCallable 是 false），只在服务器端的 widget 脚本和菜单脚本里用。
var LeavePortal = Class.create()
LeavePortal.prototype = {
    initialize: function () {
        this.portal = require('./src/server/leave-portal.ts')
    },
    isApprover: function () {
        return this.portal.isLeaveApprover()
    },
    listMine: function () {
        return this.portal.listMyLeaveRequests()
    },
    listPendingApprovals: function () {
        return this.portal.listMyPendingApprovals(false)
    },
    listPendingApprovalsForMenu: function () {
        return this.portal.listMyPendingApprovals(true)
    },
    pendingApprovalCount: function () {
        return this.portal.countMyPendingApprovals()
    },
    getDetail: function (leaveId) {
        return this.portal.getLeaveRequestDetail(String(leaveId || ''))
    },
    withdraw: function (leaveId) {
        return this.portal.withdrawLeaveRequest(String(leaveId || ''))
    },
    decide: function (leaveId, decision, reason) {
        return this.portal.decideLeaveApproval(String(leaveId || ''), String(decision || ''), String(reason || ''))
    },
    checkDates: function (startDate, endDate) {
        return this.portal.checkLeaveDates(String(startDate || ''), String(endDate || ''))
    },
    producerId: function () {
        return this.portal.findLeaveProducerId()
    },
    leaveTypes: function () {
        return this.portal.LEAVE_TYPES
    },

    type: 'LeavePortal',
}
