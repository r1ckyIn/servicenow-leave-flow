import { TestSuite } from '@servicenow/sdk/core'
import { routeToManagerTest, routeToUpperManagerTest, routeBothInvalidTest, routeNoManagerTest } from './approver-routing.now'
import { hrApplicantExcludedTest, hrNoOtherMemberTest } from './hr-approval-group.now'
import { missingReasonTest, missingDateTest, invalidLeaveTypeTest, endBeforeStartTest, overlapTest, overlapWithdrawnTest } from './validation.now'
import { withdrawPendingTest, contentLockedTest, noDirectApproveTest, othersCannotWithdrawTest, noWriteAccessTest } from './update-guard.now'
import { queryScopeTest } from './query-scope.now'
import { portalWithdrawTest, portalRejectTest, portalNoBypassTest, portalPendingCountTest } from './portal.now'
import { approvedThenWithdrawnTest, approvedStartedCannotWithdrawTest, rejectedTest, withdrawnBeforeFlowStartsTest } from './approval-flow.now'

// 请假申请的全部 ATF 测试。在 servicenow/ 目录用下面的命令运行：
//   npx now-sdk cicd testsuite run --test-suite-name '请假申请'
// 运行前实例的系统属性 sn_atf.runner.enabled 要是 true。
export const leaveRequestSuite = TestSuite({
    $id: Now.ID['leave-request-test-suite'],
    name: '请假申请',
    description: '请假申请的服务器端规则：审批人的确定、HR 请假审批组、提交时的校验、修改和撤回、查询范围、审批流程、请假 Portal 的服务器一侧',
    tests: [
        routeToManagerTest,
        routeToUpperManagerTest,
        routeBothInvalidTest,
        routeNoManagerTest,
        hrApplicantExcludedTest,
        hrNoOtherMemberTest,
        missingReasonTest,
        missingDateTest,
        invalidLeaveTypeTest,
        endBeforeStartTest,
        overlapTest,
        overlapWithdrawnTest,
        withdrawPendingTest,
        contentLockedTest,
        noDirectApproveTest,
        othersCannotWithdrawTest,
        noWriteAccessTest,
        queryScopeTest,
        approvedThenWithdrawnTest,
        approvedStartedCannotWithdrawTest,
        rejectedTest,
        withdrawnBeforeFlowStartsTest,
        portalWithdrawTest,
        portalRejectTest,
        portalNoBypassTest,
        portalPendingCountTest,
    ],
})
