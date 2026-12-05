import { gs, GlideDate } from '@servicenow/glide'
import { findLeaveRequestErrors } from './leave-request-validation.ts'

/**
 * 把页面上显示的日期换成 yyyy-MM-dd。页面上的日期按当前用户的日期格式显示，格式可以在个人设置里改。
 * 认不出来的日期返回空字符串。
 */
function toInternalDate(displayed: string): string {
    const date = new GlideDate()
    date.setDisplayValue(displayed)
    // 认不出来的值不会报错，GlideDate 会停在今天。所以换回显示格式比对一次。
    if (date.getDisplayValue() !== displayed) {
        return ''
    }
    // getByFormat 不受用户时区影响，在 PDI 上用三个时区实测过。
    return date.getByFormat('yyyy-MM-dd')
}

/**
 * 浏览器端校验的服务器一侧：对当前登录的用户执行两条业务校验，返回 JSON 字符串 {"errors": [...]}。
 * 申请人一律取当前登录的用户，不接受浏览器传来的用户，否则员工可以借这个入口探查别人的请假日期。
 *
 * @param startDisplayed 页面上显示的开始日期
 * @param endDisplayed 页面上显示的结束日期
 */
export function checkLeaveDatesForCurrentUser(startDisplayed: string, endDisplayed: string): string {
    if (!startDisplayed || !endDisplayed) {
        return JSON.stringify({ errors: [] })
    }
    const startDate = toInternalDate(startDisplayed)
    const endDate = toInternalDate(endDisplayed)
    if (!startDate || !endDate) {
        // 手工输入的日期和日期选择器给出的写法不一致时走到这里，例如少写了一位数字。
        return JSON.stringify({ errors: ['日期无法识别，请用日期选择器重新选择。'] })
    }
    return JSON.stringify({ errors: findLeaveRequestErrors(gs.getUserID(), startDate, endDate) })
}
