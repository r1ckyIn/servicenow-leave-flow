await sn_atf.navigate('/leave')
const row = await screen.findByRole('link', { name: '年假 2031-03-03 至 2031-03-04', exact: true, timeout: 20000 })
await user.click(row)

await screen.findByRole('heading', { name: /年假 2031-03-03 至 2031-03-04/, timeout: 20000 })
await screen.findByText('待审批', { exact: true, selector: '.leave-tag' })
await screen.findByText('ATF 页面测试', { exact: true })

const withdraw = await screen.findByRole('button', { name: '撤回', exact: true })
await user.click(withdraw)
await screen.findByText('请假申请已撤回。', { exact: false, timeout: 20000 })
await screen.findByText('已撤回', { exact: true, selector: '.leave-tag' })
