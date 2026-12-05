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

// 请假申请提交之后，任何人都没有写权限。
// ServiceNow 判断一个人能不能增加、改名、删除某条记录的附件，看的就是这个人对这条记录有没有写权限，
// 而附件表不允许别的应用加规则。所以「提交后附件不能增删」只能靠不给写权限来实现。
// 撤回不受影响：Service Portal 上的「撤回」按钮在服务器端执行，不经过这条规则。
// 还没有保存的新记录放行：新建记录时，每个字段能不能填看的是这条写规则。能不能新建由上面的 create 规则决定。
Acl({
    $id: Now.ID['leave-request-write'],
    type: 'record',
    table: 'x_2336017_leave_request',
    operation: 'write',
    decisionType: 'allow',
    description: '只有还没有保存的新记录可以写。提交之后任何人都没有写权限，附件因此不能增删',
    script: `answer = current.isNewRecord() || current.sys_created_on.nil();`,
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
