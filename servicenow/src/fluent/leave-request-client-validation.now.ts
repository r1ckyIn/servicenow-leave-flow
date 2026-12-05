import { CatalogClientScript, ScriptInclude } from '@servicenow/sdk/core'
import { leaveRequestProducer } from './leave-request-producer.now'

ScriptInclude({
    $id: Now.ID['leave-request-ajax'],
    name: 'LeaveRequestAjax',
    description: '请假申请表单的浏览器端校验调用的入口',
    clientCallable: true,
    accessibleFrom: 'package_private',
    script: Now.include('./leave-request-ajax.server.js'),
})

// 下面三段是请假申请表单上的 Catalog Client Script。
// global 设为 false：只对请假申请表单生效，不设的话会对实例上所有的目录表单生效。

CatalogClientScript({
    $id: Now.ID['leave-dates-on-change-start'],
    name: '请假申请：开始日期改动时校验',
    type: 'onChange',
    catalogItem: leaveRequestProducer,
    variableName: leaveRequestProducer.variables.req_start_date,
    global: false,
    uiType: 'all',
    script: Now.include('./leave-dates-on-change.client.js'),
})

CatalogClientScript({
    $id: Now.ID['leave-dates-on-change-end'],
    name: '请假申请：结束日期改动时校验',
    type: 'onChange',
    catalogItem: leaveRequestProducer,
    variableName: leaveRequestProducer.variables.req_end_date,
    global: false,
    uiType: 'all',
    script: Now.include('./leave-dates-on-change.client.js'),
})

// 提交时的拦截只在 Service Portal 上运行。后台的目录页面没有 g_scratchpad，
// 也不能用 g_form.submit 或 g_form.orderNow 重新提交 Record Producer（在 PDI 上实测过）。
// 后台的目录页面上仍有改日期时的提示，提交由服务器端校验把关。
CatalogClientScript({
    $id: Now.ID['leave-dates-on-submit'],
    name: '请假申请：提交时校验',
    type: 'onSubmit',
    catalogItem: leaveRequestProducer,
    global: false,
    uiType: 'mobileOrServicePortal',
    script: Now.include('./leave-dates-on-submit.client.js'),
})
