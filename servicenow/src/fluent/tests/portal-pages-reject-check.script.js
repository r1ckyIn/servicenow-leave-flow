await sn_atf.navigate('/leave?id=x_2336017_leave_approvals')
await screen.findByText('没有等待你审批的请假申请。', { exact: true, timeout: 20000 })
