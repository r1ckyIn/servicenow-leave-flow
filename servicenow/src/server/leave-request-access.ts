import { gs, GlideRecord } from '@servicenow/glide'
import { HR_GROUP_NAME } from './approver-routing.ts'

/**
 * 请假申请表的查询规则，每次查询之前执行。
 * 访问控制规则是逐行判断的：没有权限的行从结果里去掉，但页面会显示去掉了几行，
 * 没有权限的员工可以从行数推断别的员工有没有某种请假申请。
 * 这里在查询时就把条件加上，没有权限的行不会被查出来，也就没有行数可看。
 * 范围和读规则一致：申请人本人、被指派审批的人能查到；HR 请假审批组的成员、管理员、审批流程不受限制。
 */
export function restrictLeaveRequestQuery(current: GlideRecord) {
    if (gs.getUserName() === 'system' || gs.hasRole('admin') || gs.getUser().isMemberOf(HR_GROUP_NAME)) {
        return
    }
    const userId = gs.getUserID()
    current.addQuery('opened_by', userId).addOrCondition('assigned_to', userId)
}
