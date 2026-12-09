await sn_atf.navigate('/leave')
const row = await screen.findByRole('link', { name: '年假 2031-03-03 至 2031-03-04', exact: true, timeout: 20000 })
await user.click(row)

await screen.findByRole('heading', { name: /年假 2031-03-03 至 2031-03-04/, timeout: 20000 })
await screen.findByText('待审批', { exact: true, selector: '.leave-tag' })
await screen.findByText('ATF 页面测试', { exact: true })

const withdraw = await screen.findByRole('button', { name: '撤回', exact: true })
await user.click(withdraw)

// 点「撤回」只展开确认区域，不发请求：状态标签仍然是「待审批」。
await screen.findByText('撤回后这条请假申请不再占用日期，这段日期可以重新提交。撤回不能恢复。', { exact: true })
await screen.findByRole('button', { name: '取消', exact: true })
await screen.findByText('待审批', { exact: true, selector: '.leave-tag' })

const confirm = await screen.findByRole('button', { name: '确认撤回', exact: true })
await user.click(confirm)
await screen.findByText('请假申请已撤回。', { exact: false, timeout: 20000 })
await screen.findByText('已撤回', { exact: true, selector: '.leave-tag' })
