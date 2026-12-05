import { gs, GlideRecord } from '@servicenow/glide'
import { LEAVE_TYPE_LABELS, isLeaveType } from './leave-request-defaults.ts'
import { STATUS_LABELS, OCCUPYING_STATUSES } from './leave-status.ts'

/**
 * 必填项和请假类型的检查，返回报错文字；没有问题时返回空数组。
 * 字段定义上的必填和下拉选项只约束表单。Table API 的插入不检查这两样，所以服务器端在这里再查一次。
 */
function findFieldErrors(current: GlideRecord): string[] {
    const errors: string[] = []
    if (!isLeaveType(String(current.getValue('leave_type') || ''))) {
        const options = Object.keys(LEAVE_TYPE_LABELS)
            .map((value) => value + '（' + LEAVE_TYPE_LABELS[value] + '）')
            .join('、')
        errors.push('请假类型必填，可选值：' + options + '。')
    }
    if (!current.getValue('start_date')) {
        errors.push('开始日期必填，格式是 yyyy-MM-dd。')
    }
    if (!current.getValue('end_date')) {
        errors.push('结束日期必填，格式是 yyyy-MM-dd。')
    }
    if (!String(current.getValue('reason') || '').trim()) {
        errors.push('请假原因必填。')
    }
    return errors
}

/**
 * 两条业务校验，返回报错文字；没有问题时返回空数组。
 * 服务器端校验和浏览器端校验都调用这一个函数，规则只写一处。
 *
 * @param applicantId 申请人的 sys_id
 * @param startDate 开始日期，格式 yyyy-MM-dd
 * @param endDate 结束日期，格式 yyyy-MM-dd
 */
export function findLeaveRequestErrors(applicantId: string, startDate: string, endDate: string): string[] {
    if (!startDate || !endDate) {
        // 日期没填时不比较。服务器端的必填检查在 findFieldErrors 里。
        return []
    }

    // 规则一：结束日期不早于开始日期。yyyy-MM-dd 格式的日期可以直接按字符串比较。
    if (endDate < startDate) {
        return ['结束日期不能早于开始日期。']
    }

    // 规则二：日期不与本人已有的、占用日期的请假申请重叠。有一天相同就算重叠。
    const existing = new GlideRecord('x_2336017_leave_request')
    existing.addQuery('opened_by', applicantId)
    existing.addQuery('leave_status', 'IN', OCCUPYING_STATUSES)
    existing.addQuery('start_date', '<=', endDate)
    existing.addQuery('end_date', '>=', startDate)
    existing.orderBy('start_date')
    existing.setLimit(1)
    existing.query()
    if (existing.next()) {
        const status = String(existing.getValue('leave_status'))
        return [
            '这段日期和你已有的请假申请 ' +
                existing.getValue('number') +
                '（' +
                existing.getValue('start_date') +
                ' 至 ' +
                existing.getValue('end_date') +
                '，' +
                (STATUS_LABELS[status] || status) +
                '）重叠。',
        ]
    }
    return []
}

/** 请假申请插入之前执行。有报错就拒绝插入，并把原因告诉提交的人。 */
export function validateLeaveRequestOnInsert(current: GlideRecord) {
    let errors = findFieldErrors(current)
    if (errors.length === 0) {
        errors = findLeaveRequestErrors(
            String(current.getValue('opened_by') || ''),
            String(current.getValue('start_date') || ''),
            String(current.getValue('end_date') || '')
        )
    }
    if (errors.length > 0) {
        for (const error of errors) {
            gs.addErrorMessage(error)
        }
        current.setAbortAction(true)
    }
}
