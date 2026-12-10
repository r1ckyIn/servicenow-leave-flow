import { ScriptInclude, ServicePortal, SPMenu, SPPage, SPWidget } from '@servicenow/sdk/core'
import { leaveAgentPage } from './leave-agent.now'

// 请假 Portal，网址是 /leave，员工和审批人共用。
// 外观沿用 ServiceNow 自带的 Service Portal：主题和页头都引用 /sp 用的那一套，widget 用 Bootstrap 3 的类。
// 自带的 /sp 上原有的 Record Producer 页面和 leave-request-portal.now.ts 的配置都保留。
// 引用自带记录的 sys_id 用 now-sdk query 从实例查出。换一台实例或换一个 ServiceNow 版本时要重新查一遍：
// sys_id 对不上时照样能部署，但页面会没有主题或页头，不报错。
//   now-sdk query sp_portal -q 'url_suffix=sp' -f theme,login_page,notfound_page
//   now-sdk query sp_widget -q 'name=Header Menu' -f sys_id
const stockTheme = '281507c44317d210ca4c1f425db8f2fd'
const stockLoginPage = '36c61807cb31120000f8d856634c9ca9'
const stockNotFoundPage = '3c2c9063cb11020000f8d856634c9c1f'
const stockHeaderMenuWidget = '5ef595c1cb12020000f8d856634c9c6e'

// widget 和菜单在服务器端调用的入口。不能从浏览器直接调用。
// accessibleFrom 要是 public：菜单项的 condition 和脚本在 global scope 里执行，package_private 时调用会被拒绝（在 PDI 上实测过）。
// 这些方法都只按当前登录的用户办事，别的 scope 调用也拿不到额外的权限。
ScriptInclude({
    $id: Now.ID['leave-portal-api'],
    name: 'LeavePortal',
    description: '请假 Portal 的 widget 和菜单调用的入口',
    clientCallable: false,
    accessibleFrom: 'public',
    script: Now.include('./leave-portal-api.server.js'),
})

const sharedCss = Now.include('./widgets/leave.scss')

// 自带页头会在菜单里加一项英文的「Tours」（引导教程的入口）。它由系统属性 com.snc.guided_tours.sp.enable 控制，
// 那是全实例的开关，关掉会影响自带的 /sp。所以这里只在请假 Portal 的页面上用页面级的 CSS 把它隐藏。
// 页面级的 CSS 不限定在某个 widget 里，所以能作用到页头。
// 页头左上角的标志：28px 的主题色圆角方块加白色四角星，和助手的头像同一套图形，画成 SVG 放在 data URI 里，作为 .navbar-brand 的背景图。
// 左边 15px 是 Bootstrap 3 导航条的内边距，图标和文字之间 8px（15 + 28 + 8 = 51）。标题文字仍由 Portal 的标题「请假」提供。
// 自带页头对品牌元素有自己的规则，实测不加 !important 时 padding-left 被压掉，文字和图标叠在一起；内层元素的负边距和偏移也要让开。
// Fluent 文件里不能拼接字符串，所以和隐藏 Tours 的规则写在同一个字符串里。
export const portalCss =
    '.gtd-dropdown-container { display: none; } .navbar .navbar-brand, .navbar-header .navbar-brand { padding-left: 51px !important; white-space: nowrap !important; width: auto !important; max-width: none !important; box-sizing: content-box !important; background: url("data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2264%22%20height%3D%2264%22%20viewBox%3D%220%200%2064%2064%22%3E%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2214%22%20fill%3D%22%2300566e%22%2F%3E%3Cpath%20d%3D%22M32%2014Q35.6%2030.4%2052%2034Q35.6%2037.6%2032%2054Q28.4%2037.6%2012%2034Q28.4%2030.4%2032%2014ZM48%207Q49.44%2013.56%2056%2015Q49.44%2016.44%2048%2023Q46.56%2016.44%2040%2015Q46.56%2013.56%2048%207Z%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E") no-repeat 15px center / 28px 28px; } .navbar .navbar-brand > *, .navbar-header .navbar-brand > * { margin-left: 0 !important; left: auto !important; text-indent: 0 !important; } .navbar .navbar-brand > span { display: inline-block !important; overflow: visible !important; width: auto !important; white-space: nowrap !important; }'

const requestsWidget = SPWidget({
    $id: Now.ID['leave-widget-requests'],
    id: 'x_2336017_leave_w_requests',
    name: '请假：我的请假申请',
    htmlTemplate: Now.include('./widgets/requests.html'),
    serverScript: Now.include('./widgets/requests.server.js'),
    clientScript: Now.include('./widgets/plain.client.js'),
    customCss: sharedCss,
})

const formWidget = SPWidget({
    $id: Now.ID['leave-widget-form'],
    id: 'x_2336017_leave_w_form',
    name: '请假：提交请假申请',
    htmlTemplate: Now.include('./widgets/form.html'),
    serverScript: Now.include('./widgets/form.server.js'),
    clientScript: Now.include('./widgets/form.client.js'),
    linkScript: Now.include('./widgets/form.link.js'),
    customCss: sharedCss,
})

const detailWidget = SPWidget({
    $id: Now.ID['leave-widget-detail'],
    id: 'x_2336017_leave_w_detail',
    name: '请假：请假申请详情和审批',
    htmlTemplate: Now.include('./widgets/detail.html'),
    serverScript: Now.include('./widgets/detail.server.js'),
    clientScript: Now.include('./widgets/detail.client.js'),
    customCss: sharedCss,
})

const approvalsWidget = SPWidget({
    $id: Now.ID['leave-widget-approvals'],
    id: 'x_2336017_leave_w_approvals',
    name: '请假：待我审批',
    htmlTemplate: Now.include('./widgets/approvals.html'),
    serverScript: Now.include('./widgets/approvals.server.js'),
    clientScript: Now.include('./widgets/approvals.client.js'),
    customCss: sharedCss,
})

export const leaveRequestsPage = SPPage({
    pageId: 'x_2336017_leave_requests',
    title: '我的请假申请',
    public: false,
    css: portalCss,
    containers: [
        {
            $id: Now.ID['leave-page-requests-container'],
            width: 'container',
            order: 100,
            rows: [
                {
                    $id: Now.ID['leave-page-requests-row'],
                    order: 100,
                    columns: [
                        {
                            $id: Now.ID['leave-page-requests-column'],
                            size: 12,
                            order: 100,
                            instances: [{ $id: Now.ID['leave-page-requests-instance'], widget: requestsWidget, order: 100 }],
                        },
                    ],
                },
            ],
        },
    ],
})

export const leaveFormPage = SPPage({
    pageId: 'x_2336017_leave_form',
    title: '提交请假申请',
    public: false,
    css: portalCss,
    containers: [
        {
            $id: Now.ID['leave-page-form-container'],
            width: 'container',
            order: 100,
            rows: [
                {
                    $id: Now.ID['leave-page-form-row'],
                    order: 100,
                    columns: [
                        {
                            $id: Now.ID['leave-page-form-column'],
                            size: 8,
                            sizeXs: 12,
                            // 表单居中：md 及以上占 8 列，左边用 Bootstrap 3 的 offset 留 2 列，右边剩下的 2 列自然留白。
                            // 窄屏（sizeXs 为 12）不加 offset，占满宽度。SDK 的 SPPage 列没有 offset 字段，只能用 cssClass。
                            cssClass: 'col-md-offset-2',
                            order: 100,
                            instances: [{ $id: Now.ID['leave-page-form-instance'], widget: formWidget, order: 100 }],
                        },
                    ],
                },
            ],
        },
    ],
})

export const leaveDetailPage = SPPage({
    pageId: 'x_2336017_leave_detail',
    title: '请假申请',
    public: false,
    css: portalCss,
    containers: [
        {
            $id: Now.ID['leave-page-detail-container'],
            width: 'container',
            order: 100,
            rows: [
                {
                    $id: Now.ID['leave-page-detail-row'],
                    order: 100,
                    columns: [
                        {
                            $id: Now.ID['leave-page-detail-column'],
                            size: 12,
                            order: 100,
                            instances: [{ $id: Now.ID['leave-page-detail-instance'], widget: detailWidget, order: 100 }],
                        },
                    ],
                },
            ],
        },
    ],
})

export const leaveApprovalsPage = SPPage({
    pageId: 'x_2336017_leave_approvals',
    title: '待我审批',
    public: false,
    css: portalCss,
    containers: [
        {
            $id: Now.ID['leave-page-approvals-container'],
            width: 'container',
            order: 100,
            rows: [
                {
                    $id: Now.ID['leave-page-approvals-row'],
                    order: 100,
                    columns: [
                        {
                            $id: Now.ID['leave-page-approvals-column'],
                            size: 12,
                            order: 100,
                            instances: [{ $id: Now.ID['leave-page-approvals-instance'], widget: approvalsWidget, order: 100 }],
                        },
                    ],
                },
            ],
        },
    ],
})

// 页头的菜单。「待我审批」沿用自带的 Approvals 菜单的做法：scripted 类型的菜单项，
// condition 决定显示不显示，脚本给出待办数量（页头上的角标）和下拉里的条目。
const leaveMenu = SPMenu({
    $id: Now.ID['leave-portal-menu'],
    title: '请假 Portal 菜单',
    widget: stockHeaderMenuWidget,
    items: [
        { $id: Now.ID['leave-menu-form'], type: 'page', label: '提交请假申请', page: leaveFormPage, order: 100 },
        { $id: Now.ID['leave-menu-requests'], type: 'page', label: '我的请假申请', page: leaveRequestsPage, order: 200 },
        { $id: Now.ID['leave-menu-agent'], type: 'page', label: '请假助手', page: leaveAgentPage, order: 250 },
        {
            $id: Now.ID['leave-menu-approvals'],
            type: 'scripted',
            label: '待我审批',
            order: 300,
            condition: 'new x_2336017_leave.LeavePortal().isApprover()',
            // 脚本直接写在这里。用 Now.include 引入文件时，部署到实例上的脚本是空的（在 PDI 上实测过）。
            // data.count 是页头上的角标，data.items 是下拉里的条目。
            // 下拉里只列前几条，角标是全部待办的数量。
            script: `var portal = new x_2336017_leave.LeavePortal();
var rows = portal.listPendingApprovalsForMenu();
data.count = portal.pendingApprovalCount();
data.items = [{ title: '查看全部', type: 'link', href: '?id=x_2336017_leave_approvals', items: [] }];
for (var i = 0; i < rows.length; i++) {
    data.items.push({
        title: rows[i].title + '　' + rows[i].applicant,
        type: 'link',
        href: '?id=x_2336017_leave_detail&from=approvals&sys_id=' + rows[i].sys_id,
        items: []
    });
}`,
        },
    ],
})

export const leavePortal = ServicePortal({
    $id: Now.ID['leave-portal'],
    title: '请假',
    urlSuffix: 'leave',
    // 这里要传页面对象。传 pageId 字符串不会报错，但会退回自带的首页。
    homePage: leaveRequestsPage,
    theme: stockTheme,
    mainMenu: leaveMenu,
    loginPage: stockLoginPage,
    notFoundPage: stockNotFoundPage,
})
