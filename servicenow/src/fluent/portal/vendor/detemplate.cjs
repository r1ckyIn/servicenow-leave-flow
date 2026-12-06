// 用法：node detemplate.cjs <acorn 模块的路径> <deep-chat 的 dist/deepChat.bundle.js> <输出文件>
// 输出文件还要去掉末尾的 export 语句并包一层 IIFE，才是 deep-chat.iife.js。
// 实例对外提供 UI Script 时会删掉脚本里的 ${...}，所以要先改写。
// 把没有标签的模板字符串改写成 "".concat(...)，让源码里不再出现 ${，其余语法不动。
const acorn = require(process.argv[2])
const fs = require('fs')
const src = fs.readFileSync(process.argv[3], 'utf8')
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' })
let tagged = 0, rewritten = 0
function gen(node) {
    // 返回 node 的源码，其中内部的模板字符串已被改写
    const reps = []
    collect(node, reps, true)
    let out = '', pos = node.start
    for (const r of reps) { out += src.slice(pos, r.start) + r.text; pos = r.end }
    return out + src.slice(pos, node.end)
}
function collect(node, reps, isRoot) {
    if (!node || typeof node.type !== 'string') return
    if (node.type === 'TaggedTemplateExpression') { tagged++; }
    if (node.type === 'TemplateLiteral' && !isRoot) {
        reps.push({ start: node.start, end: node.end, text: convert(node) })
        return
    }
    for (const k of Object.keys(node)) {
        const v = node[k]
        if (Array.isArray(v)) v.forEach(c => collect(c, reps, false))
        else if (v && typeof v.type === 'string') collect(v, reps, false)
    }
}
function convert(t) {
    rewritten++
    const q = t.quasis.map(x => JSON.stringify(x.value.cooked).replace(/\$\{/g, '$\\{'))
    if (!t.expressions.length) return q[0]
    const args = []
    t.expressions.forEach((e, i) => { args.push('(' + gen(e) + ')'); if (t.quasis[i + 1].value.cooked !== '') args.push(q[i + 1]) })
    return q[0] + '.concat(' + args.join(',') + ')'
}
const out = gen(ast)
console.error(JSON.stringify({ rewritten, tagged, remaining: (out.match(/\$\{/g) || []).length }))
fs.writeFileSync(process.argv[4], out)
