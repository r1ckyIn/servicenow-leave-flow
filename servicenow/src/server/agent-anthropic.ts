import { gs } from '@servicenow/glide'
import { RESTMessageV2 } from '@servicenow/glide/sn_ws'

/**
 * 调用 Anthropic 的接口。请假代理 Agent 的循环和会话记录都在 Anthropic 的 Managed Agents 里，
 * 这里只有发请求这一件事。
 *
 * API 密钥存在 password2 类型的系统属性里，由管理员在实例的页面上填写。
 */

const BASE = 'https://api.anthropic.com'
const KEY_PROPERTY = 'x_2336017_leave.anthropic_api_key'
/** 单次请求最长等多久，毫秒。接口都是立即返回的，上传文件最慢。 */
const TIMEOUT_MS = 60000

export interface ApiResult {
    /** HTTP 状态码。请求没有发出去（没有密钥、连接失败）时是 0 */
    status: number
    body: any
}

export function isOk(result: ApiResult): boolean {
    return result.status >= 200 && result.status < 300
}

/** 接口返回的错误说明，写进系统日志用。不显示给员工。 */
export function errorText(result: ApiResult): string {
    const error = result.body && result.body.error
    return 'HTTP ' + result.status + ' ' + String((error && error.message) || '')
}

function newRequest(method: string, path: string): RESTMessageV2 | null {
    const key = gs.getProperty(KEY_PROPERTY, '')
    if (!key) {
        return null
    }
    const request = new RESTMessageV2()
    request.setEndpoint(BASE + path)
    request.setHttpMethod(method)
    request.setHttpTimeout(TIMEOUT_MS)
    request.setRequestHeader('x-api-key', key)
    request.setRequestHeader('anthropic-version', '2023-06-01')
    if (path.indexOf('/v1/sessions') === 0) {
        request.setRequestHeader('anthropic-beta', 'managed-agents-2026-04-01')
    }
    return request
}

function run(request: RESTMessageV2 | null): ApiResult {
    if (!request) {
        return { status: 0, body: { error: { message: '系统属性 ' + KEY_PROPERTY + ' 没有填 API 密钥' } } }
    }
    try {
        const response = request.execute()
        const text = String(response.getBody() || '')
        let body: any = {}
        try {
            body = text ? JSON.parse(text) : {}
        } catch (e) {
            body = { error: { message: text.substring(0, 200) } }
        }
        return { status: response.getStatusCode(), body: body }
    } catch (e) {
        return { status: 0, body: { error: { message: String(e) } } }
    }
}

/** 把非 ASCII 字符写成 \uXXXX，请求体就不受出站请求的字符编码影响。 */
function asciiJson(value: unknown): string {
    return JSON.stringify(value).replace(/[\u0080-￿]/g, (c) => '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4))
}

export function callApi(method: string, path: string, body?: unknown): ApiResult {
    const request = newRequest(method, path)
    if (request && body !== undefined) {
        request.setRequestHeader('Content-Type', 'application/json')
        request.setRequestBody(asciiJson(body))
    }
    return run(request)
}

/**
 * 把一个文件上传到 Anthropic 的 Files API，返回文件编号；失败返回空字符串。
 *
 * Files API 只收 multipart 请求，而服务器端脚本发二进制请求体的唯一办法是从附件读。
 * 应用 scope 里的脚本写不了 sc_cart_item 上的附件，没有角色的员工也写不了请假申请表上的附件（都在 PDI 上实测过），
 * 所以这份请求体由浏览器拼好、经 Attachment API 暂存成一个附件，这里原样转发。
 *
 * @param bodyAttachmentId 存着整个 multipart 请求体的附件
 * @param boundary 请求体用的分隔串
 */
export function uploadPrepared(bodyAttachmentId: string, boundary: string): string {
    const request = newRequest('post', '/v1/files')
    if (!request || !/^[A-Za-z0-9]{16,60}$/.test(boundary)) {
        return ''
    }
    request.setRequestHeader('Content-Type', 'multipart/form-data; boundary=' + boundary)
    request.setRequestBodyFromAttachment(bodyAttachmentId)
    const result = run(request)
    if (!isOk(result)) {
        gs.error('请假代理 Agent：文件上传到 Anthropic 失败，' + errorText(result))
        return ''
    }
    return String(result.body.id || '')
}
