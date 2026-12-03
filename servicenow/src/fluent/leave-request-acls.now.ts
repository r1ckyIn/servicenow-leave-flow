import { Acl } from '@servicenow/sdk/core'

// 请假申请表的访问控制规则。员工和审批人都没有角色，所以规则不按角色写，按人和记录的关系写。

// 任何登录用户都可以提交请假申请。申请人和初始状态由提交时的默认值规则固定。
Acl({
    $id: Now.ID['leave-request-create'],
    type: 'record',
    table: 'x_2336017_leave_request',
    operation: 'create',
    decisionType: 'allow',
    description: '登录用户可以提交请假申请',
    script: `answer = gs.isLoggedIn();`,
})

// 申请人可以更新本人的请假申请。能改什么由「修改和撤回的规则」决定：内容不能改，状态只能撤回。
// 接口上的撤回和给本人的请假申请加附件都需要这一条。
Acl({
    $id: Now.ID['leave-request-write'],
    type: 'record',
    table: 'x_2336017_leave_request',
    operation: 'write',
    decisionType: 'allow',
    description: '申请人可以更新本人的请假申请，可改的内容由服务器端规则限制',
    script: `answer = current.opened_by == gs.getUserID();`,
})

// 可见范围：申请人本人、被指派审批这条请假申请的人、HR 请假审批组的成员。
// 管理员靠 admin 角色通过，不用写在这里。
Acl({
    $id: Now.ID['leave-request-read'],
    type: 'record',
    table: 'x_2336017_leave_request',
    operation: 'read',
    decisionType: 'allow',
    description: '申请人、这条请假申请的审批人、HR 请假审批组的成员可以看到请假申请',
    script: `answer = current.opened_by == gs.getUserID()
    || current.assigned_to == gs.getUserID()
    || gs.getUser().isMemberOf('HR 请假审批组');`,
})
