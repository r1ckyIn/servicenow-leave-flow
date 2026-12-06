// 把 agent/claude-lock.json 里的 agent 和环境的编号写进 src/server/agent-ids.ts。
// ServiceNow 一侧建会话时固定用这个版本的 agent，所以每次 ant apply 之后都要重新生成并部署。
const fs = require('fs')
const path = require('path')

const lock = JSON.parse(fs.readFileSync(path.join(__dirname, '../../agent/claude-lock.json'), 'utf8'))
const agent = lock.resources['./agents/leave-agent.md']
const environment = lock.resources['./environments/leave-agent-env.yaml']
const lines = [
    '// 由 `npm run agent:ids` 从 agent/claude-lock.json 生成，不要手改。',
    '// 改了 agent/ 里的定义并用 ant apply 同步之后重新生成，再部署。',
    "export const AGENT_ID = '" + agent.id + "'",
    'export const AGENT_VERSION = ' + Number(agent.version),
    "export const ENVIRONMENT_ID = '" + environment.id + "'",
    '',
]
fs.writeFileSync(path.join(__dirname, '../src/server/agent-ids.ts'), lines.join('\n'))
console.log('agent ' + agent.id + ' 版本 ' + agent.version + '，环境 ' + environment.id)
