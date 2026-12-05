import {
    CatalogItemRecordProducer,
    SelectBoxVariable,
    DateVariable,
    MultiLineTextVariable,
} from '@servicenow/sdk/core'

// ServiceNow 自带的目录和分类，sys_id 用 now-sdk query 从实例查出：
//   now-sdk query sc_catalog  -q 'title=Service Catalog'  -f sys_id,title
//   now-sdk query sc_category -q 'title=Can We Help You?' -f sys_id,title
const serviceCatalog = 'e0d08b13c3330100c8b837659bba8fb4'
const canWeHelpYou = 'e15706fc0a0a0aa7007fc21e1ab70c2f'

// 员工在 Service Portal 填写的请假申请表单。提交后往请假申请表插入一行。
// 变量名不能和请假申请表的字段同名，所以统一加 req_ 前缀，再用 mapToField 对应到字段。
// 附件不设变量，用表单自带的附件按钮。
export const leaveRequestProducer = CatalogItemRecordProducer({
    $id: Now.ID['leave-request-producer'],
    name: '请假申请',
    shortDescription: '提交请假申请，由直属上级审批',
    // 这里写表名字符串。传入 Table() 的返回值时，部署到实例上的是表定义的 sys_id，不是表名。
    table: 'x_2336017_leave_request',
    catalogs: [serviceCatalog],
    categories: [canWeHelpYou],
    availability: 'both',
    hideSaveAsDraft: true,
    redirectUrl: 'generatedRecord',
    variables: {
        req_leave_type: SelectBoxVariable({
            question: '请假类型',
            mandatory: true,
            includeNone: true,
            mapToField: true,
            field: 'leave_type',
            choices: {
                annual: { label: '年假', sequence: 10 },
                sick: { label: '病假', sequence: 20 },
                personal: { label: '事假', sequence: 30 },
            },
            order: 100,
        }),
        req_start_date: DateVariable({
            question: '开始日期',
            mandatory: true,
            mapToField: true,
            field: 'start_date',
            order: 200,
        }),
        req_end_date: DateVariable({
            question: '结束日期',
            mandatory: true,
            mapToField: true,
            field: 'end_date',
            order: 300,
        }),
        req_reason: MultiLineTextVariable({
            question: '请假原因',
            mandatory: true,
            mapToField: true,
            field: 'reason',
            order: 400,
        }),
    },
})
