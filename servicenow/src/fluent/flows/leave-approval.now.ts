import { Flow, wfa, action, trigger } from '@servicenow/sdk/automation'
import { x_2336017_leave_request } from '../leave-request-table.now'

// 请假申请的审批流程。
// 审批人已经在提交时确定：落在某一个人身上时记在 assigned_to，
// 转给 HR 请假审批组时记在 hr_approvers（组里除申请人以外的成员）。
// 这里只负责发审批、等结果、把结果写回状态。
export const leaveApprovalFlow = Flow(
    {
        $id: Now.ID['leave-approval-flow'],
        name: '请假申请审批',
        description: '请假申请提交后向审批人发起审批，并把批准或拒绝的结果写回请假申请的状态',
        runAs: 'system',
    },
    wfa.trigger(
        trigger.record.created,
        { $id: Now.ID['leave-request-created'] },
        {
            // 触发器的表要取自导入的表定义。直接写表名字符串时，params.trigger.current 的字段没有类型，编译不过。
            table: x_2336017_leave_request.name,
            condition: 'leave_status=pending',
            run_flow_in: 'background',
        }
    ),
    (params) => {
        // 审批没有落到直属上级时，把转审说明写进活动记录。
        wfa.flowLogic.if(
            {
                $id: Now.ID['leave-flow-has-routing-note'],
                condition: `${wfa.dataPill(params.trigger.current.routing_note, 'string')}ISNOTEMPTY`,
            },
            () => {
                wfa.action(
                    action.core.updateRecord,
                    { $id: Now.ID['leave-flow-post-routing-note'] },
                    {
                        table_name: 'x_2336017_leave_request',
                        record: wfa.dataPill(params.trigger.current, 'reference'),
                        values: TemplateValue({
                            comments: wfa.dataPill(params.trigger.current.routing_note, 'string'),
                        }),
                    }
                )
            }
        )

        // assigned_to 和 hr_approvers 只有一个有值。任意一名审批人批准或拒绝即可。
        // 不直接发给 assignment_group：发给整个组的话，申请人本人是组员时也会收到自己这条请假申请的审批。
        const approval = wfa.action(
            action.core.askForApproval,
            { $id: Now.ID['leave-flow-ask-approval'] },
            {
                record: wfa.dataPill(params.trigger.current, 'reference'),
                table: 'x_2336017_leave_request',
                approval_reason: '请假申请审批',
                approval_field: 'approval',
                journal_field: 'comments',
                approval_conditions: wfa.approvalRules({
                    conditionType: 'OR',
                    ruleSets: [
                        {
                            action: 'ApprovesRejects',
                            conditionType: 'AND',
                            rules: [
                                [
                                    {
                                        ruleType: 'Any',
                                        users: [
                                            wfa.dataPill(params.trigger.current.assigned_to, 'reference'),
                                            wfa.dataPill(params.trigger.current.hr_approvers, 'glide_list'),
                                        ],
                                        manual: false,
                                    },
                                ],
                            ],
                        },
                    ],
                }),
            }
        )

        wfa.flowLogic.if(
            {
                $id: Now.ID['leave-flow-if-approved'],
                condition: `${wfa.dataPill(approval.approval_state, 'choice')}=approved`,
            },
            () => {
                wfa.action(
                    action.core.updateRecord,
                    { $id: Now.ID['leave-flow-set-approved'] },
                    {
                        table_name: 'x_2336017_leave_request',
                        record: wfa.dataPill(params.trigger.current, 'reference'),
                        values: TemplateValue({ leave_status: 'approved' }),
                    }
                )
            }
        )
        wfa.flowLogic.elseIf(
            {
                $id: Now.ID['leave-flow-if-rejected'],
                condition: `${wfa.dataPill(approval.approval_state, 'choice')}=rejected`,
            },
            () => {
                wfa.action(
                    action.core.updateRecord,
                    { $id: Now.ID['leave-flow-set-rejected'] },
                    {
                        table_name: 'x_2336017_leave_request',
                        record: wfa.dataPill(params.trigger.current, 'reference'),
                        values: TemplateValue({ leave_status: 'rejected' }),
                    }
                )
            }
        )
    }
)
