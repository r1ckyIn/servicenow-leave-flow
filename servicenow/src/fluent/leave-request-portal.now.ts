import { Record } from '@servicenow/sdk/core'

// 请假申请在 Service Portal 上的列表入口和详情页。
// 这几张配置表没有专门的 Fluent API，所以用 Record()。字段名和取值照实例上已有的记录写：
//   now-sdk query request_filter -q 'title=Incident Portal'
//   now-sdk query ticket_configuration -q 'table=incident'
//   now-sdk query std_ticket_config_action -q 'name=Reopen'

// Service Portal 自带的 ticket 页面。/sp 会把 ticket 页面转到 Standard Ticket 页面。
// sys_id 用 now-sdk query sp_page -q 'id=ticket' 从实例查出。
const ticketPage = '84af292247132100ba13a5554ee4909e'

// 「Requests」列表里显示本人的请假申请。filter 里的 DYNAMIC 值是 ServiceNow 自带的「Me」。
Record({
    $id: Now.ID['leave-request-my-requests-filter'],
    table: 'request_filter',
    data: {
        title: '请假申请',
        table: 'x_2336017_leave_request',
        filter: 'opened_byDYNAMIC90d1921e5f510100a9ad2572f2b477fe^EQ',
        primary_display: 'short_description',
        secondary_display: 'number',
        applies_to: '1',
        portal_page: ticketPage,
        active: true,
    },
})

// 详情页：状态取请假申请自己的状态字段，并列出提交的信息和审批人。
// 没有角色的用户读不到用户组，所以审批转给 HR 请假审批组时页面不显示 assignment_group，转给了谁看转审说明。
export const leaveRequestTicketConfig = Record({
    $id: Now.ID['leave-request-ticket-config'],
    table: 'ticket_configuration',
    data: {
        table: 'x_2336017_leave_request',
        state_field: 'leave_status',
        info_fields: 'leave_type,start_date,end_date,reason,assigned_to,assignment_group,routing_note',
        active: true,
    },
})

Record({
    $id: Now.ID['leave-request-ticket-tab-activity'],
    table: 'ticket_tab_configuration',
    data: {
        parent: leaveRequestTicketConfig,
        tab_name: '活动记录',
        type: 'activity',
        order: 10,
    },
})

Record({
    $id: Now.ID['leave-request-ticket-tab-attachments'],
    table: 'ticket_tab_configuration',
    data: {
        parent: leaveRequestTicketConfig,
        tab_name: '附件',
        type: 'attachments',
        order: 20,
    },
})

// 详情页上的「撤回」按钮。
// applicability_script 只决定按钮显示不显示；真正的规则在服务器端的「修改和撤回的规则」里，
// 接口发来的撤回同样受那条规则约束。两处的条件要保持一致。
Record({
    $id: Now.ID['leave-request-ticket-action-withdraw'],
    table: 'std_ticket_config_action',
    data: {
        ticket_configuration: leaveRequestTicketConfig,
        name: '撤回',
        short_description: '撤回这条请假申请。撤回后这段日期可以重新提交',
        order: 100,
        active: true,
        advanced: true,
        user_input: false,
        applicability_script: `(function() {
    if (!current.isValidRecord() || current.getValue('opened_by') != gs.getUserID()) {
        return false;
    }
    var status = current.getValue('leave_status');
    if (status == 'pending') {
        return true;
    }
    if (status == 'approved') {
        return current.getValue('start_date') > new GlideDateTime().getLocalDate().getByFormat('yyyy-MM-dd');
    }
    return false;
})();`,
        action_script: `(function(inputs, outputs) {
    current.setValue('leave_status', 'withdrawn');
    if (current.update()) {
        outputs.messageType = 'info';
        outputs.messageValue = '请假申请已撤回。';
        outputs.liveMessage = '请假申请已撤回';
    } else {
        outputs.messageType = 'error';
        outputs.messageValue = '撤回没有成功。';
    }
})(inputs, outputs);`,
    },
})
