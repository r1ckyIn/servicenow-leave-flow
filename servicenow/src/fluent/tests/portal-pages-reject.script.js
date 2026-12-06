await sn_atf.navigate('/leave?id=x_2336017_leave_approvals')
const row = await screen.findByRole('link', { name: '病假 2031-03-03 至 2031-03-04', exact: true, timeout: 20000 })
await user.click(row)

const reject = await screen.findByRole('button', { name: '拒绝', exact: true, timeout: 20000 })
await user.click(reject)
const reason = await screen.findByLabelText('拒绝理由（选填）')
await user.type(reason, 'ATF 拒绝理由')
const confirm = await screen.findByRole('button', { name: '确认拒绝', exact: true })
await user.click(confirm)

// 处理完页面会整页跳回「待我审批」。脚本跟不上不是由它自己发起的整页跳转（在 PDI 上实测过，
// 页面已经显示结果，查询仍然等到超时），所以这里只等请求发出，结果在下一个步骤里重新打开页面核对。
await sn_atf.delay(5000)
