import { Table, ChoiceColumn, DateColumn, MultiLineTextColumn } from '@servicenow/sdk/core'

// 请假申请表。继承 Task 表，自动获得记录编号、提交人、活动记录和附件。
// 变量名必须和 name 相同。
export const x_2336017_leave_request = Table({
    name: 'x_2336017_leave_request',
    label: '请假申请',
    extends: 'task',
    audit: true,
    // Table API 等 REST 接口要读写请假申请表，必须显式打开。
    allowWebServiceAccess: true,
    // 访问控制规则自己写，不用自动生成的那一组。
    createAccessControls: false,
    autoNumber: {
        prefix: 'LVE',
        number: 1000,
        numberOfDigits: 7,
    },
    schema: {
        leave_type: ChoiceColumn({
            label: '请假类型',
            mandatory: true,
            choices: {
                annual: { label: '年假', sequence: 10 },
                sick: { label: '病假', sequence: 20 },
                personal: { label: '事假', sequence: 30 },
            },
        }),
        start_date: DateColumn({ label: '开始日期', mandatory: true }),
        end_date: DateColumn({ label: '结束日期', mandatory: true }),
        reason: MultiLineTextColumn({ label: '请假原因', mandatory: true, maxLength: 1000 }),
        // 请假申请自己的状态，不复用 Task 表的 state 字段。
        // 待审批和已批准占用日期，参与日期重叠校验。
        leave_status: ChoiceColumn({
            label: '状态',
            mandatory: true,
            default: 'pending',
            choices: {
                pending: { label: '待审批', sequence: 10 },
                approved: { label: '已批准', sequence: 20 },
                rejected: { label: '已拒绝', sequence: 30 },
                withdrawn: { label: '已撤回', sequence: 40 },
            },
        }),
    },
})
