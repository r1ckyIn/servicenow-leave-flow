import {
    Table,
    ChoiceColumn,
    ChoiceSet,
    DateColumn,
    ListColumn,
    MultiLineTextColumn,
    Record,
    StringColumn,
} from '@servicenow/sdk/core'

// 请假申请表。继承 Task 表，自动获得记录编号、提交人、活动记录和附件。
// 变量名必须和 name 相同。
export const x_2336017_leave_request = Table({
    name: 'x_2336017_leave_request',
    // 列表页的标题用复数名称。不设的话 ServiceNow 自动在名称后面加 s。
    label: [{ label: '请假申请', plural: '请假申请', language: 'en' }],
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
            // 不设 dropdown 时，字段在页面上显示的是存储值，不是下拉选项的文字。
            dropdown: 'dropdown_with_none',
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
            dropdown: 'dropdown_without_none',
            choices: {
                pending: { label: '待审批', sequence: 10 },
                approved: { label: '已批准', sequence: 20 },
                rejected: { label: '已拒绝', sequence: 30 },
                withdrawn: { label: '已撤回', sequence: 40 },
            },
        }),
        // 审批没有落到直属上级时的说明，提交时由审批人的确定规则写入。
        // 审批人本身记在 Task 表自带的 assigned_to（某一个人）或 assignment_group（HR 请假审批组）上。
        routing_note: StringColumn({ label: '转审说明', maxLength: 255 }),
        // 审批转给 HR 请假审批组时，收到审批的组员，不包含申请人本人。提交时由审批人的确定规则写入。
        hr_approvers: ListColumn({ label: 'HR 审批人', referenceTable: 'sys_user' }),
    },
})

// Task 表自带的两个字段在请假申请表上显示的名称。不设的话页面上是英文的 Assigned to 和 Assignment group。
// 字段标签存在 sys_documentation 表里，继承来的字段没有专门的 Fluent API 可以改标签，所以用 Record()。
Record({
    $id: Now.ID['leave-request-label-assigned-to'],
    table: 'sys_documentation',
    data: {
        name: 'x_2336017_leave_request',
        element: 'assigned_to',
        label: '审批人',
        plural: '审批人',
        language: 'en',
    },
})

Record({
    $id: Now.ID['leave-request-label-assignment-group'],
    table: 'sys_documentation',
    data: {
        name: 'x_2336017_leave_request',
        element: 'assignment_group',
        label: '审批组',
        plural: '审批组',
        language: 'en',
    },
})

// Task 表自带的 state 字段在请假申请表上显示的文字。
// Service Portal 的「Requests」列表显示 state 字段。state 的值由服务器端规则跟着 leave_status 一起改，
// 对应关系见 src/server/leave-status.ts。3、4、7 是 Task 表的已结束状态。
ChoiceSet({
    table: 'x_2336017_leave_request',
    field: 'state',
    choices: {
        1: { label: '待审批', sequence: 10 },
        3: { label: '已批准', sequence: 20 },
        4: { label: '已拒绝', sequence: 30 },
        7: { label: '已撤回', sequence: 40 },
    },
})
