import { CrossScopePrivilege } from '@servicenow/sdk/core'

// 请假应用访问 ServiceNow 自带的表和接口时需要的跨 scope 许可。
// 请假应用在自己的 scope（x_2336017_leave）里运行，这些表和接口属于 global scope。
// 不写在这里的话，要靠实例在运行时自动放行并记录；实例设成不自动放行时，下面的访问会被拒绝。
// 清单对照 PDI 上 sys_scope_privilege 表里实际生成的记录整理：
//   now-sdk query sys_scope_privilege -q 'source_scope.scope=x_2336017_leave' -f target_name,target_type,operation,status
// 一种操作一条。ATF 测试需要的两条单独放在 tests/atf-cross-scope-privileges.now.ts。
// PDI 上原有的记录是实例自动生成的，keys.ts 里这些条目的 sys_id 改成了和 PDI 上的记录一致，部署时更新原有记录，不产生重复。

// 审批人的确定规则读申请人、直属上级、上级的上级。
CrossScopePrivilege({
    $id: Now.ID['xscope-sys-user-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sys_user',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 审批人的确定规则按组名找 HR 请假审批组。
CrossScopePrivilege({
    $id: Now.ID['xscope-sys-user-group-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sys_user_group',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 审批人的确定规则找 HR 请假审批组里除申请人以外的成员。
CrossScopePrivilege({
    $id: Now.ID['xscope-sys-user-grmember-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sys_user_grmember',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 撤回时找这条请假申请还在等待的审批记录。
CrossScopePrivilege({
    $id: Now.ID['xscope-sysapproval-approver-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sysapproval_approver',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 撤回时把还在等待的审批记录改成已取消。
// PDI 上没有自动生成这一条：ServiceNow 自带的规则「Moot Approvals Upon Cancellation」在 PDI 上总是先执行，
// 请假应用的规则查不到等待中的审批，没有走到写这一步。两条规则的执行顺序不固定，所以仍然声明。
CrossScopePrivilege({
    $id: Now.ID['xscope-sysapproval-approver-write'],
    status: 'allowed',
    operation: 'write',
    targetName: 'sysapproval_approver',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 对 global scope 的记录调用 setValue 和 update：上面改审批记录的状态用到。
CrossScopePrivilege({
    $id: Now.ID['xscope-gliderecord-setvalue'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'GlideRecord.setValue',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['xscope-gliderecord-update'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'GlideRecord.update',
    targetScope: 'global',
    targetType: 'scriptable',
})

// gs.getUser().isMemberOf()：读规则和查询规则判断当前用户是不是 HR 请假审批组的成员。
CrossScopePrivilege({
    $id: Now.ID['xscope-user-roles-and-groups'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'Glide API: user roles and groups',
    targetScope: 'global',
    targetType: 'scriptable',
})

// 请假 Portal 的详情页读请假申请的活动记录。
CrossScopePrivilege({
    $id: Now.ID['xscope-sys-journal-field-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sys_journal_field',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 请假 Portal 的详情页列出请假申请的附件。
CrossScopePrivilege({
    $id: Now.ID['xscope-sys-attachment-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sys_attachment',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 请假 Portal 的表单找到提交用的 Record Producer。
CrossScopePrivilege({
    $id: Now.ID['xscope-sc-cat-item-producer-read'],
    status: 'allowed',
    operation: 'read',
    targetName: 'sc_cat_item_producer',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

// 请假 Portal 按访问控制规则读请假申请（GlideRecordSecure）时取字段值。
CrossScopePrivilege({
    $id: Now.ID['xscope-gliderecordsecure-getvalue'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'GlideRecordSecure.getValue',
    targetScope: 'global',
    targetType: 'scriptable',
})
