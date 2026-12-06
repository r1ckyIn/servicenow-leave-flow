---
type: 调研
date: 2026-12-07
status: 现行
summary: 外部资料对请假代理 Agent 的框架、模型速度、路由、成本、评测和聊天前端的结论：单模型直连、先开缓存、代码判分、deep-chat 是唯一功能齐全的现成组件
verified: 2026-12-07 @ 2ac3f4a
governs: []
---

# 外部资料对请假代理 Agent 的框架、模型、成本、评测和聊天前端怎么说

## 结论

术语见[词表](../CONTEXT.md)。这里只记外部资料的结论和出处；据此定了什么见[请假代理 Agent 的设计](agent-design.md)。日期是文章的发布日期，文档页面没有日期的写「无日期」。

### 框架

- Anthropic 在 2024 年的建议是先直接调用接口：「We suggest that developers start by using LLM APIs directly」。来源：[Building effective agents](https://www.anthropic.com/research/building-effective-agents)，2024-12-19。这篇文章现在带一条提示，说工具链已经变了，现行做法看 Managed Agents。
- Anthropic 在 2026 年的说法偏向托管：「For most organizations, maintaining a harness is overhead that doesn't differentiate their product.」来源：[The evolution of agentic surfaces](https://claude.com/resources/articles/building-with-claude-managed-agents)，2026-06-10。这篇文章同时在推 Managed Agents。
- Claude 文档对两种做法的定位：Messages API 用于「Custom agent loops and fine-grained control」，Managed Agents 用于「Long-running tasks and asynchronous work」；Managed Agents 还在 beta，会话记录保存到删除为止。来源：[Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)，无日期。
- 需要人工批准、自定义日志或有条件地执行时，Claude 文档建议手写循环。来源：[Tool Runner](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner)，无日期。
- Anthropic 给交易类 agent 的参考设计：一个模型加一个标准循环；每个写入工具先生成一份服务器发号的待办，批准后才能执行，执行时重新校验；提示词里的规则只是引导，把关要写在代码里。来源：[The anatomy of effective commerce agents](https://claude.com/resources/articles/the-anatomy-of-effective-commerce-agents)，2026-09-02。
- 框架能省掉的东西：循环、参数校验、工具报错的包装、重试、调用次数上限、批准的暂停和恢复、会话保存、追踪。LangChain 自己也写明不需要这些功能或者愿意自己做时可以不用框架。来源：[How to think about agent frameworks](https://www.langchain.com/blog/how-to-think-about-agent-frameworks)，2025-04-20。LangChain 卖 LangGraph 和 LangSmith。
- 工具设计：工具要少，描述是影响最大的因素，参数名不能有歧义，报错要告诉大模型下一步怎么做，有后果的动作单独做成一个工具。来源：[Writing effective tools for agents](https://www.anthropic.com/research/writing-tools-for-agents)，2025-09-11；[Agent harness design](https://claude.com/resources/articles/harnessing-claudes-intelligence)，2026-04-02。
- 提示词：从最短的提示词开始，按实际看到的失败再加；规则要讲理由；不要写「think carefully」。来源：[Effective context engineering for AI agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)，2025-09-29；[Prompting Claude Opus 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5)，无日期。

### Managed Agents 的接口

都来自 Claude 文档，页面没有日期，2026-12-07 读取：[overview](https://platform.claude.com/docs/en/managed-agents/overview)、[events and streaming](https://platform.claude.com/docs/en/managed-agents/events-and-streaming)、[permission policies](https://platform.claude.com/docs/en/managed-agents/permission-policies)、[Files API](https://platform.claude.com/docs/en/build-with-claude/files)、[ant apply](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/apply)、[Pricing](https://platform.claude.com/docs/en/about-claude/pricing)。

- 三种对象：agent 是带版本号的定义（模型、系统提示词、工具）；environment 是沙箱的配置，创建会话时必填；session 是一次有状态的对话。
- 不用流式也能驱动：`POST /v1/sessions` 建会话，`POST /v1/sessions/{id}/events` 发 `user.message`，`GET /v1/sessions/{id}/events` 列事件。列事件立即返回，按 `processed_at` 排序，没有「某个事件之后」的游标。
- 会话对象上只有 `status`。一轮结束没有、在等什么，要看最新一条 `session.status_idle` 事件的 `stop_reason`：`end_turn`、`requires_action`（带等待处理的事件编号）、`retries_exhausted`、`budget_reached`、`refusal`。
- 自定义工具由调用方执行：模型调用时会话发出 `agent.custom_tool_use` 事件，调用方用 `user.custom_tool_result` 送回结果，结果可以带 `is_error`。等待结果期间再发 `user.message` 会返回 400。
- 批准策略（`always_allow`、`always_ask`、`auto`）只管 Anthropic 一侧执行的工具：「Permission policies do not apply to custom tools.」自定义工具执行不执行，由调用方自己决定。
- `user.message` 能带文字、图片、文档三种内容，图片和 PDF 可以用 base64 直接放进去。会话和事件的请求上限是 32 MB。
- Word、Excel 不能作为文档内容直接发。做法是先上传到 Files API，再挂进会话的沙箱；Files API 的上传只有 multipart 一种方式。沙箱里装有 pandas、openpyxl、python-docx、python-pptx、pypdf、pandoc、LibreOffice；tesseract 只带英文的识别数据。
- 模型设置写在 agent 定义的 `model` 里：`id`、`speed`、`effort`。缓存和上下文压缩是自动的，没有可调的参数。会话里没有 `fallbacks` 参数，大模型拒绝回答时以 `stop_reason` 是 `refusal` 的形式出现。
- 计费是 token 加会话的运行时间：每会话小时 0.08 美元，只算 `running` 状态，等待消息和等待工具结果的时间不算。创建会话时可以给这个会话设花费上限。
- 快速模式要求账号在 Start 档或以上。
- 留存：会话记录一直保留到会话被删除；Managed Agents 不符合 Zero Data Retention；被标记的会话最多保留 2 年；数据存放的区域只有 `us`。
- 限流是组织级的：创建类操作每分钟 300 次；其余操作，随技能包带的文档写 600 次，线上文档写读操作 1200 次。
- `ant apply` 的文件布局：`agents/<名字>.md`（开头的 YAML 是配置，正文是系统提示词）、`environments/<名字>.yaml`、`claude-lock.json`。要求 `ant` 1.30.0 或以上。每次改动生成一个新版本，会话在创建时固定版本。
- 文档没有写的：沙箱的启动时间和每一轮的延迟；会话有没有空闲超时；送回工具结果有没有时限；只有自定义工具的 agent 会不会启动沙箱。

### 模型和速度

官方价格，美元每百万 token。来源：[Pricing](https://platform.claude.com/docs/en/about-claude/pricing)，无日期。

| | Claude Opus 5.5 | Claude Sonnet 5.5 | Claude Haiku 5.5 |
| --- | --- | --- | --- |
| 输入 / 输出 | 4 / 20 | 2 / 10 | 0.10 / 0.50 |
| 缓存读取 | 0.20 | 0.10 | 0.01 |
| 5 分钟缓存写入 | 5 | 2.50 | 0.125 |
| 快速模式 输入 / 输出 | 8 / 40 | 没有 | 没有 |
| 默认 effort | medium | high | medium |

- 上线日期：Claude Opus 5.5 是 2026-09-22，Claude Sonnet 5.5 是 2026-09-28，Claude Haiku 5.5 是 2026-10-07；Claude Opus 5.5 的快速模式在 2026-10-15 转正。三个模型都没有公布涨价或下线。来源：[Release notes](https://platform.claude.com/docs/en/release-notes/overview)。
- Anthropic 在一个带 8 个工具的 agent 上的实测（154 个任务，每个任务约 3.5 次调用）。来源：[延迟优化 notebook](https://github.com/anthropics/claude-cookbooks/blob/main/latency_optimization/latency_optimization.ipynb)，2026-11-02 提交。

| 设置 | 正确率 | 每个任务的中位时间 | 每个任务的费用 |
| --- | --- | --- | --- |
| Claude Opus 5.5，medium | 98.4% | 6.2 秒 | 0.0377 |
| Claude Opus 5.5，low | 98.1% | 5.3 秒 | 0.0348 |
| Claude Opus 5.5，medium，快速模式 | 99.2% | 2.8 秒 | 0.0766 |
| Claude Opus 5.5，low，快速模式 | 97.7% | 2.5 秒 | 0.0699 |
| Claude Sonnet 5.5，high | 97.5% | 4.0 秒 | 0.0201 |
| Claude Haiku 5.5，medium | 96.0% | 4.0 秒 | 0.0023 |

- 读扫描件（8 页、264 个值）：Claude Opus 5.5 读对 262 个，Claude Sonnet 5.5 是 256 个，Claude Haiku 5.5 是 253 个。来源：[OpenRouter 的 OCR 对比](https://openrouter.ai/blog/insights/best-ocr-model/)，2026-11-10。OpenRouter 卖模型网关。
- 先把一个模型的 effort 调好，再考虑第二个模型：「Tune one model before you add a second」。来源：[Optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)，无日期，数据测于 2026 年 8 月到 10 月。

### 路由

- 缓存按模型分开，换模型就要重建。LangChain 的路由只在整段对话开始时选一次模型。来源：[How to build a model router in the harness](https://www.langchain.com/blog/how-to-build-a-model-router-in-the-harness)，2026-10-01。
- OpenRouter 写明只用一家的一个模型时，网关是多余的复杂度；也写明没有路由器能在成本和质量的每个点上都胜过最好的单个模型。来源：[LLM gateway](https://openrouter.ai/blog/insights/llm-gateway/)，2026-06-11；[Auto and Auto Code routers](https://openrouter.ai/blog/announcements/auto-and-auto-code-routers/)，2026-11-06。
- Cursor 的路由器报告的是几十万轮对话上的结果，没有给出小规模下的数据。来源：[How Cursor router works](https://cursor.com/blog/how-cursor-router-works)，2026-08-06。
- Anthropic 自带的后备只管安全分类器的拒绝，限流、过载、服务器错误要调用方自己重试。来源：[Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)，无日期。

### 成本

- 最先开缓存：示例里每个任务从 0.25 美元降到 0.04 美元。缓存的最小长度是 512 token，默认保留 5 分钟。来源：[成本优化 notebook](https://github.com/anthropics/claude-cookbooks/blob/main/cost_optimization/cost_optimization.ipynb)，2026-08-12 加入；[Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)，无日期。
- 缓存前缀里不能有每次都变的内容。系统提示词里放时间戳，让一次会话贵了 7.8 倍。来源：[Reduce token usage in AI agents](https://openrouter.ai/blog/tutorials/reduce-token-usage-ai-agents/)，2026-12-01。
- 5.5 这一代模型不能改写已经发过的对话历史（包括把旧图片换成文字），否则可能返回 400。来源：[Prefix checks](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/prefix-checks)，无日期。
- 图片的 token 数是宽除以 28 乘以高除以 28，最多 4784；单张图片上限 10 MB。PDF 每页 1500 到 3000 token。来源：[Vision](https://platform.claude.com/docs/en/build-with-claude/vision)、[PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support)，无日期。
- Start 档的月度上限是 500 美元，可以给组织或 workspace 另设更低的上限。来源：[Rate limits](https://platform.claude.com/docs/en/api/rate-limits)，无日期。
- 按官方价格的估算，不是实测：一次 5 轮、每轮 2 次调用、带一张照片的对话，Claude Opus 5.5 开缓存约 0.13 美元，快速模式约 0.26 美元，不开缓存约 0.42 美元。

### 评测

- 从 20 到 50 条手工用例开始；每个行为要有「该发生」和「不该发生」两个方向的用例。来源：[Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)，2026-01-09。
- 没有真实流量时，按维度手写组合再写成自然语言；先读跑出来的对话、归纳失败的类别，再写判分规则。来源：[Hamel Husain 的 evals FAQ](https://hamel.dev/blog/posts/evals-faq/index.html)，2026-09-18。Hamel Husain 卖评测课程。
- 人工核对过的 20 到 50 条用例胜过几百条没核对的合成用例。来源：[Agent evaluation readiness checklist](https://www.langchain.com/blog/agent-evaluation-readiness-checklist)，2026-03-27。
- 判分：能用代码判的用代码判，需要判断的才用大模型评审；每个检查只有通过和不通过。大模型评审要用 100 条以上的人工标注校准。来源同上两篇 Anthropic 和 Hamel Husain 的文章。
- 判结果不判路径：检查后台系统里最后的状态，工具调用只检查该不该调用和参数，不检查完整的调用顺序。来源：Anthropic，2026-01-09。
- 每条用例跑多次；一致性重要的 agent 看 k 次全部通过的比例。每次试验从干净的环境开始。来源：Anthropic，2026-01-09。
- 批准类的约束单独测：工具调用本身正确，但用户没有批准，也算错。判断「用户同意了没有」是已知的难点，Anthropic 自己的分类器在这一项上漏判率是 17%。来源：Hamel Husain，2026-09-18；[Claude Code auto mode](https://www.anthropic.com/research/claude-code-auto-mode)，2026-03-25。
- 没有来源给出可接受的失败比例。一致的说法是事先定好门槛，两类错误分开报，带上次数。来源：[Building strong safety evaluations](https://www.anthropic.com/research/building-strong-safety-evaluations)，2026-11-13；[Hamel Husain 的 evals 文章](https://hamel.dev/blog/posts/evals/index.html)，2024-03-29。
- 自己写的评测脚本是被认可的起点；被测的 agent 要和实际运行的是同一套。来源：Anthropic，2026-01-09；[tool_evaluation 示例](https://github.com/anthropics/claude-cookbooks/tree/main/tool_evaluation)，2025-09-10 首次提交。
- 多轮对话用不用大模型扮演用户，来源之间有分歧：Anthropic 的评测文章说常常需要，Anthropic 的交易类 agent 指南说模拟用户不适合用来度量。

### 聊天前端

- Service Portal 用普通的 script 标签加载 widget 的脚本依赖，不支持 ES module。来源：[Microsoft 的 ServiceNow widget 示例](https://microsoft.github.io/CopilotStudioSamples/ui/embed/servicenow-widget)，无日期。
- [deep-chat](https://github.com/OvidijusParsiunas/deep-chat)：3761 星，MIT 许可，版本 2.5.1 发布于 2026-08-27，一个 387 KB 的文件。消息列表和等待动画、拖放任意类型的文件、消息里放自定义 HTML 并给按钮绑定点击、载入历史消息、接自己的请求函数，都有文档（[文件](https://deepchat.dev/docs/files)、[HTML 消息](https://deepchat.dev/docs/messages/HTML)、[请求函数](https://deepchat.dev/docs/connect#Handler)、[方法](https://deepchat.dev/docs/methods)）。发布的文件是 ES module；内部用 Shadow DOM，页面的 Bootstrap 样式进不去。
- 其他候选：

| 项目 | 星数 | 不选的原因 |
| --- | --- | --- |
| CopilotKit | 39156 | 需要 React，带自己的后端运行时 |
| assistant-ui | 13554 | 需要 React |
| Ant Design X | 4868 | 需要 React |
| alibaba/ChatUI | 4466 | 需要 React |
| vue-advanced-chat | 2084 | 按多人聊天设计，稳定版 2.1.2 发布于 2025-12-19 |
| OpenAI ChatKit | 1971 | 绑定 OpenAI 的后端 |
| BotFramework-WebChat | 1785 | 文件 5 MB，独立文件的版本做不出自定义卡片 |
| quikchat | 24 | 没有文件功能 |

## 依据与来源

- 框架、模型与成本、评测三部分由调研子代理在 2026-12-07 读取原文后转述，引文由子代理对照页面文字核对，我没有逐条再核。先查的来源是：OpenRouter 博客、hamel.dev、Anthropic engineering、LangChain 博客、openai-cookbook、claude-cookbooks、Claude 的 release notes 和定价页、OpenAI 的定价页和博客、Cursor 的研究博客、claude.com 的文章。
- 聊天前端部分由调研子代理在 2026-12-07 用 GitHub 搜索和各项目的文档得出；星数是同一天用 GitHub 的接口查的。deep-chat 的文件是 ES module、内部用 Shadow DOM，是子代理读发布文件和源码得出的。
- Managed Agents 的接口部分由调研子代理在 2026-12-07 读 Claude 文档得出，没有实际调用过接口。随技能包带的文档和线上文档有 7 处不一致（限流、每个会话能挂的文件数、metadata 的个数、`terminated` 状态的含义等），动手时以实际调用的结果为准。
- 没有核实的：deep-chat 以外的候选组件在 Service Portal 里实际能不能加载；OpenRouter 文章里没有公开数据的数字。deep-chat 的加载和 Managed Agents 每一轮的等待时间已经实测，见请假代理 Agent 的设计的依据。

## 适用范围

- 价格、默认 effort、快速模式的支持范围随模型变化，换模型或隔了几个月要重查定价页和 release notes。
- 延迟和正确率的数字来自 Anthropic 自己的示例任务，不是请假代理 Agent 的实测。
- 星数和发布日期是 2026-12-07 的数字。
- Managed Agents 还在 beta，接口和限制可能变，升级或隔了几个月要重读文档。
