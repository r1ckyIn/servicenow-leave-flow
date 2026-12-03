import { GlideRecord } from '@servicenow/glide'

export const HR_GROUP_NAME = 'HR 请假审批组'

export interface ApproverDecision {
    /** 审批人的 sys_id。审批转给 HR 请假审批组时为空。 */
    userId: string
    /** HR 请假审批组的 sys_id。审批落在某一个人身上时为空。 */
    groupId: string
    /** 审批没有落到直属上级时的说明。落到直属上级时为空。 */
    note: string
    /** 配置缺失时的报错。正常为空。 */
    error: string
}

function loadUser(userId: string): GlideRecord | null {
    if (!userId) {
        return null
    }
    const user = new GlideRecord('sys_user')
    return user.get(userId) ? user : null
}

/** 失效：这名用户已停用，或者这名用户就是申请人本人。 */
function isValidApprover(user: GlideRecord, applicantId: string): boolean {
    const active = String(user.getValue('active'))
    return (active === '1' || active === 'true') && user.getUniqueValue() !== applicantId
}

function findHrGroupId(): string {
    const group = new GlideRecord('sys_user_group')
    group.addQuery('name', HR_GROUP_NAME)
    group.addQuery('active', true)
    group.setLimit(1)
    group.query()
    return group.next() ? group.getUniqueValue() : ''
}

function toHrGroup(note: string): ApproverDecision {
    const groupId = findHrGroupId()
    if (!groupId) {
        return { userId: '', groupId: '', note: '', error: '系统配置缺失：找不到' + HR_GROUP_NAME + '，请联系管理员。' }
    }
    return { userId: '', groupId: groupId, note: note, error: '' }
}

/**
 * 按审批人的确定规则得出审批人。规则见 docs/approver-routing.md：
 * 1. 直属上级有效，审批人就是直属上级。
 * 2. 直属上级失效，看直属上级自己的直属上级，只向上找这一层。
 * 3. 没有直属上级，或者两层都失效，转给 HR 请假审批组。
 */
export function resolveApprover(applicantId: string): ApproverDecision {
    const applicant = loadUser(applicantId)
    const manager = applicant ? loadUser(String(applicant.getValue('manager') || '')) : null

    if (!manager) {
        return toHrGroup('没有登记直属上级，审批转给 ' + HR_GROUP_NAME + '。')
    }
    if (isValidApprover(manager, applicantId)) {
        return { userId: manager.getUniqueValue(), groupId: '', note: '', error: '' }
    }

    const managerIsApplicant = manager.getUniqueValue() === applicantId
    const managerProblem = managerIsApplicant
        ? '直属上级登记的是申请人本人'
        : '直属上级 ' + String(manager.getValue('name')) + ' 已停用'

    const upperManager = loadUser(String(manager.getValue('manager') || ''))
    if (upperManager && isValidApprover(upperManager, applicantId)) {
        return {
            userId: upperManager.getUniqueValue(),
            groupId: '',
            note: managerProblem + '，审批转给上级的上级 ' + String(upperManager.getValue('name')) + '。',
            error: '',
        }
    }
    return toHrGroup(managerProblem + '，上级的上级也无法审批，审批转给 ' + HR_GROUP_NAME + '。')
}
