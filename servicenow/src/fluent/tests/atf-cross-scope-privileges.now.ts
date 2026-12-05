import { CrossScopePrivilege } from '@servicenow/sdk/core'

// ATF 测试需要的两条跨 scope 许可，请假应用本身的代码用不到。
// ATF 的脚本步骤在请假应用的 scope 里运行，ATF 自己加载测试框架时会访问这两样。
// 不带测试安装请假应用时，可以连同这个目录一起去掉。
CrossScopePrivilege({
    $id: Now.ID['xscope-atf-scripting-api'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'Glide API: scripting',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['xscope-atf-resource-support'],
    status: 'allowed',
    operation: 'execute',
    targetName: 'ResourceSupport',
    targetScope: 'global',
    targetType: 'sys_script_include',
})
