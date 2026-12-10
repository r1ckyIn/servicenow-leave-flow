import { JsInclude, Property, Record, ScheduledScript, ScriptInclude, SPPage, SPWidget, SPWidgetDependency } from '@servicenow/sdk/core'
import { portalCss } from './leave-portal.now'

// 请假代理 Agent 的聊天页面「请假助手」，是请假 Portal 的第五个页面。
// 聊天界面用第三方组件 deep-chat，循环在 Anthropic 的 Managed Agents 里，做法和理由见 docs/agent-design.md。

// 调用 Anthropic 用的 API 密钥。这里只定义属性，不给值：
// 值由管理员在实例的页面上填一次（sys_properties 列表里打开这条记录），不进版本库。
// 填过值以后再部署不会覆盖它（在 PDI 上实测过），这条定义上的其他改动也不会再部署上去。
// isPrivate 让这条属性的值不随 update set 导出。
Property({
    $id: Now.ID['agent-anthropic-api-key'],
    name: 'x_2336017_leave.anthropic_api_key',
    type: 'password2',
    description: '请假代理 Agent 调用 Anthropic 用的 API 密钥。由管理员在这里填写，不要写进代码或脚本。',
    isPrivate: true,
    roles: { read: ['admin'], write: ['admin'] },
})

// widget 的服务器端脚本和定时任务调用的入口。不能从浏览器直接调用。
ScriptInclude({
    $id: Now.ID['leave-agent-api'],
    name: 'LeaveAgent',
    description: '「请假助手」页面的 widget 和清理任务调用的入口',
    clientCallable: false,
    accessibleFrom: 'package_private',
    script: Now.include('./leave-agent-api.server.js'),
})

// deep-chat 2.5.1，MIT 许可，许可证在 vendor/deep-chat.LICENSE。
// vendor/deep-chat.iife.js 是从发布文件转换来的，转换的原因和命令见 vendor/detemplate.cjs。
// UI Script 没有专门的 Fluent API，所以用 Record()。ui_type 是 1 表示给 Service Portal 用。
const deepChatScript = Record({
    $id: Now.ID['deep-chat-ui-script'],
    table: 'sys_ui_script',
    data: {
        name: 'x_2336017_leave.deep_chat',
        script_name: 'deep_chat',
        active: true,
        ui_type: 1,
        script: Now.include('./vendor/deep-chat.iife.js'),
    },
})

const deepChatInclude = JsInclude({
    $id: Now.ID['deep-chat-js-include'],
    name: 'deep-chat',
    sysUiScript: deepChatScript,
})

const deepChatDependency = SPWidgetDependency({
    $id: Now.ID['deep-chat-dependency'],
    name: 'deep-chat',
    jsIncludes: [{ order: 100, include: deepChatInclude }],
})

const agentWidget = SPWidget({
    $id: Now.ID['leave-widget-agent'],
    id: 'x_2336017_leave_w_agent',
    name: '请假：请假助手',
    htmlTemplate: Now.include('./widgets/agent.html'),
    serverScript: Now.include('./widgets/agent.server.js'),
    clientScript: Now.include('./widgets/agent.client.js'),
    customCss: Now.include('./widgets/leave.scss'),
    dependencies: [deepChatDependency],
})

export const leaveAgentPage = SPPage({
    pageId: 'x_2336017_leave_agent',
    title: '请假助手',
    public: false,
    // 和别的页面一样隐藏自带页头里英文的「Tours」、给页头加标志，原因见 leave-portal.now.ts。
    css: portalCss,
    // 聊天区由 widget 自己固定定位、占满页头以下的窗口（见 widgets/leave.scss），容器和列只是放 widget 的位置，列占满一行。
    containers: [
        {
            $id: Now.ID['leave-page-agent-container'],
            width: 'container',
            order: 100,
            rows: [
                {
                    $id: Now.ID['leave-page-agent-row'],
                    order: 100,
                    columns: [
                        {
                            $id: Now.ID['leave-page-agent-column'],
                            size: 12,
                            order: 100,
                            instances: [{ $id: Now.ID['leave-page-agent-instance'], widget: agentWidget, order: 100 }],
                        },
                    ],
                },
            ],
        },
    ],
})

// 对话保存在 Anthropic 的会话里，可能含健康信息。每天删除创建超过 24 小时的会话，对话在 Anthropic 最多留一天。
ScheduledScript({
    $id: Now.ID['leave-agent-purge'],
    name: '请假代理 Agent：删除超过 24 小时的会话',
    frequency: 'daily',
    executionTime: { hours: 3, minutes: 0, seconds: 0 },
    script: 'new x_2336017_leave.LeaveAgent().purge();',
})
