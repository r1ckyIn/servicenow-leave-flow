import { gs, GlideRecord, GlideSysAttachment } from '@servicenow/glide'
import { RESTMessageV2 } from '@servicenow/glide/sn_ws'

/**
 * 调用 Anthropic 的接口。请假代理 Agent 的循环和会话记录都在 Anthropic 的 Managed Agents 里，
 * 这里只有发请求这一件事。
 *
 * API 密钥存在 password2 类型的系统属性里，由管理员在实例的页面上填写。
 */

const BASE = 'https://api.anthropic.com'
const KEY_PROPERTY = 'x_2336017_leave.anthropic_api_key'
const TABLE = 'x_2336017_leave_request'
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

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function utf8Bytes(text: string): number[] {
    const encoded = encodeURIComponent(text)
    const bytes: number[] = []
    for (let i = 0; i < encoded.length; i++) {
        if (encoded.charAt(i) === '%') {
            bytes.push(parseInt(encoded.substr(i + 1, 2), 16))
            i += 2
        } else {
            bytes.push(encoded.charCodeAt(i))
        }
    }
    return bytes
}

function toBase64(bytes: number[]): string {
    let out = ''
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i]
        const b = bytes[i + 1] || 0
        const c = bytes[i + 2] || 0
        out += B64.charAt(a >> 2) + B64.charAt(((a & 3) << 4) | (b >> 4))
        out += i + 1 < bytes.length ? B64.charAt(((b & 15) << 2) | (c >> 6)) : '='
        out += i + 2 < bytes.length ? B64.charAt(c & 63) : '='
    }
    return out
}

/** base64 的最后 4 个字符对应的 1 到 3 个字节。 */
function lastBytes(quad: string): number[] {
    const n = [0, 1, 2, 3].map((i) => B64.indexOf(quad.charAt(i)))
    const bytes = [(n[0] << 2) | (n[1] >> 4)]
    if (quad.charAt(2) !== '=') {
        bytes.push(((n[1] & 15) << 4) | (n[2] >> 2))
    }
    if (quad.charAt(3) !== '=') {
        bytes.push(((n[2] & 3) << 6) | n[3])
    }
    return bytes
}

/**
 * 把一个文件拼成 multipart 请求体，结果是整个请求体的 base64。
 *
 * 服务器端脚本拿不到二进制的字节串，只能拿到文件的 base64，所以请求体的三段（开头、文件、结尾）
 * 分别是 base64，再接成一段。base64 每 3 个字节一组，接的地方必须落在组的边界上：
 * 开头用空格补到字节数是 3 的倍数；文件的 base64 末尾有补位时，把最后一组解出来和结尾一起重新编码。
 * 文件名按 UTF-8 原样写进去，Files API 能认（在 PDI 上用中文文件名实测过）。
 */
export function multipartBase64(boundary: string, fileName: string, contentType: string, fileBase64: string): string {
    const safeName = fileName.replace(/["\r\n]/g, '_')
    let head = utf8Bytes(
        '--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + safeName + '"\r\nContent-Type: ' + contentType
    )
    while ((head.length + 4) % 3 !== 0) {
        head.push(32)
    }
    head = head.concat([13, 10, 13, 10])
    let tail = utf8Bytes('\r\n--' + boundary + '--\r\n')
    let middle = fileBase64
    if (/=$/.test(fileBase64)) {
        tail = lastBytes(fileBase64.slice(-4)).concat(tail)
        middle = fileBase64.slice(0, -4)
    }
    return toBase64(head) + middle + toBase64(tail)
}

/**
 * 把 ServiceNow 里的一个附件上传到 Anthropic 的 Files API，返回文件编号；失败返回空字符串。
 *
 * RESTMessageV2 发二进制请求体的唯一办法是从附件读，所以先把拼好的请求体写成一个临时附件，发完就删。
 * 临时附件挂在一条没有保存的请假申请上，这条记录不存在，附件对任何人都不可见。
 *
 * @param attachment sys_attachment 的记录
 */
export function uploadAttachment(attachment: GlideRecord): string {
    const request = newRequest('post', '/v1/files')
    if (!request) {
        return ''
    }
    const files = new GlideSysAttachment()
    const fileBase64 = String(files.getContentBase64(attachment) || '')
    if (!fileBase64) {
        return ''
    }
    const boundary = 'leave' + gs.generateGUID()
    const contentType = String(attachment.getValue('content_type') || '') || 'application/octet-stream'
    const body = multipartBase64(boundary, String(attachment.getValue('file_name') || 'file'), contentType, fileBase64)
    const holder = new GlideRecord(TABLE)
    holder.newRecord()
    const temporaryId = files.writeBase64(holder, 'anthropic-upload.bin', 'application/octet-stream', body)
    if (!temporaryId) {
        return ''
    }
    request.setRequestHeader('Content-Type', 'multipart/form-data; boundary=' + boundary)
    request.setRequestBodyFromAttachment(temporaryId)
    const result = run(request)
    files.deleteAttachment(temporaryId)
    if (!isOk(result)) {
        gs.error('请假代理 Agent：文件上传到 Anthropic 失败，' + errorText(result))
        return ''
    }
    return String(result.body.id || '')
}
