import { GlideRecord } from '@servicenow/glide'

export const HR_GROUP_NAME = 'HR 请假审批组'

export interface ApproverDecision {
    /** 审批人的 sys_id。审批转给 HR 请假审批组时为空。 */
    userId: string
    /** HR 请假审批组的 sys_id。审批落在某一个人身上时为空。 */
    groupId: string
    /**
     * 审批转给 HR 请假审批组时，收到审批的组员的 sys_id，用逗号分隔，不包含申请人本人。
     * 审批落在某一个人身上时为空。
     */
    hrApproverIds: string
    /** 审批没有落到直属上级时的说明。落到直属上级时为空。 */
    note: string
    /** 配置缺失时的报错。正常为空。 */
    error: string
}

/**
 * 按 sys_id 读一名用户，读不到时返回 null。
 * sys_user 表自带的查询规则「user query」会给没有管理员角色的登录用户的每次查询加上 active=true，
 * 所以员工在 Service Portal 提交时，这里读不到已停用的用户。接口提交不是交互会话，不受这条规则影响。
 */
function loadUser(userId: string): GlideRecord | null {
    if (!userId) {
        return null
    }
    const user = new GlideRecord('sys_user')
    return user.get(userId) ? user : null
}

/**
 * 读某名用户的直属上级，读不到时返回 null。
 * 这名用户本人可能已停用，直接读会被「user query」挡住（见 loadUser），所以不先读这名用户，
 * 而是用子查询去找这名用户的 Manager 字段指向的人。查询规则只作用在要找的这个人身上。
 */
function loadManagerOf(userId: string): GlideRecord | null {
    const manager = new GlideRecord('sys_user')
    manager.addJoinQuery('sys_user', 'sys_id', 'manager').addCondition('sys_id', userId)
    manager.setLimit(1)
    manager.query()
    return manager.next() ? manager : null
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

/**
 * HR 请假审批组里能审批这条请假申请的成员：没有停用，并且不是申请人本人。
 * 审批只发给这些人。申请人本人是组员时不会收到自己这条请假申请的审批。
 * 一个都没有时，审批流程发不出审批，请假申请会一直停在待审批，所以提交时就拒绝。
 */
function findOtherActiveMembers(groupId: string, applicantId: string): string[] {
    const member = new GlideRecord('sys_user_grmember')
    member.addQuery('group', groupId)
    member.addQuery('user.active', true)
    member.addQuery('user', '!=', applicantId)
    member.query()
    const userIds: string[] = []
    while (member.next()) {
        userIds.push(String(member.getValue('user')))
    }
    return userIds
}

function toHrGroup(note: string, applicantId: string): ApproverDecision {
    const groupId = findHrGroupId()
    if (!groupId) {
        return {
            userId: '',
            groupId: '',
            hrApproverIds: '',
            note: '',
            error: '系统配置缺失：找不到' + HR_GROUP_NAME + '，请联系管理员。',
        }
    }
    const memberIds = findOtherActiveMembers(groupId, applicantId)
    if (memberIds.length === 0) {
        return {
            userId: '',
            groupId: '',
            hrApproverIds: '',
            note: '',
            error: '系统配置缺失：' + HR_GROUP_NAME + '里没有可以审批这条请假申请的成员，请联系管理员。',
        }
    }
    return { userId: '', groupId: groupId, hrApproverIds: memberIds.join(','), note: note, error: '' }
}

/**
 * 按审批人的确定规则得出审批人。规则见 docs/approver-routing.md：
 * 1. 直属上级有效，审批人就是直属上级。
 * 2. 直属上级失效，看直属上级自己的直属上级，只向上找这一层。
 * 3. 没有直属上级，或者两层都失效，转给 HR 请假审批组。审批发给组里除申请人以外的成员。
 */
export function resolveApprover(applicantId: string): ApproverDecision {
    const applicant = loadUser(applicantId)
    const managerId = applicant ? String(applicant.getValue('manager') || '') : ''
    if (!managerId) {
        return toHrGroup('没有登记直属上级，审批转给 ' + HR_GROUP_NAME + '。', applicantId)
    }

    // 登记了直属上级却读不到，说明直属上级已停用（见 loadUser），按失效处理，这时拿不到直属上级的名字。
    const manager = loadUser(managerId)
    if (manager && isValidApprover(manager, applicantId)) {
        return { userId: managerId, groupId: '', hrApproverIds: '', note: '', error: '' }
    }

    let managerProblem = '直属上级已停用'
    if (managerId === applicantId) {
        managerProblem = '直属上级登记的是申请人本人'
    } else if (manager) {
        managerProblem = '直属上级 ' + String(manager.getValue('name')) + ' 已停用'
    }

    const upperManager = loadManagerOf(managerId)
    if (upperManager && isValidApprover(upperManager, applicantId)) {
        return {
            userId: upperManager.getUniqueValue(),
            groupId: '',
            hrApproverIds: '',
            note: managerProblem + '，审批转给上级的上级 ' + String(upperManager.getValue('name')) + '。',
            error: '',
        }
    }
    return toHrGroup(managerProblem + '，上级的上级也无法审批，审批转给 ' + HR_GROUP_NAME + '。', applicantId)
}
