# AI 小镇 Web 游戏

| 项目字段 | 当前值 |
|---|---|
| 候选人姓名 | 待用户填写 |
| 仓库地址 | https://github.com/willwang2528/ai_town.git |
| 体验地址 | 未部署 |
| 技术栈 | Vue 3 + TypeScript + Vite + Pinia / Fastify + Zod / Vitest + Playwright |
| 实际投入时间 | 待用户填写 |
| 已完成功能 | 小镇浏览、NPC 详情、后台自主 tick、行动历史、差异化对话、无密钥 Mock、真实 AI Provider、安全降级、自动化测试与演示证据 |
| 已知问题 | 真实 AI live smoke 未获密钥、费用与网络授权；内存数据在服务重启后重置；未部署 |

![小镇页面](tests/e2e/artifacts/town.png)

## 玩法

1. 打开星灯镇，查看镇心广场和麦香面包坊中的镇民。
2. 选择林夏或顾川，查看姓名、身份、性格、地点、状态、当前行为及最近三条行动。
3. 点击“推进回合”。后台根据 NPC 人设、位置、状态、回合和允许行为决策，前端只展示 API 回执。
4. 在 NPC 档案下发送一句话。无密钥时使用确定性 Product AI Mock；配置后台密钥后可切换真实 AI。

林夏是热情健谈的面包师；顾川是安静严谨的钟表匠。两人的确定性行为和回复保持稳定差异。

## 安装与启动

要求 Node.js 22+、npm 10+。

```bash
npm ci
npm run dev
```

浏览器打开 `http://127.0.0.1:5173`。API 默认监听 `http://127.0.0.1:3001`，Vite 将 `/api` 代理到后台。不设置 AI 环境变量即为可玩的无密钥 Mock 模式；`.env.example` 用于列出后台可配置变量。

根目录命令：

```bash
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run test:e2e
npm run build
```

生产构建后的 API 可用 `npm run start -w @aitown/api` 启动；Web 构建产物位于 `apps/web/dist/`。本项目未配置部署。

## 数据流与技术选型

```text
Vue 页面 → Pinia 状态 → typed API client → Fastify routes
                                          ↓
                           WorldEngine / AI Provider
                                          ↓
                         InMemoryWorldRepository + seed
```

- npm workspaces 让前端、后台和共享契约保持一个轻量 TypeScript 工作区。
- `packages/contracts` 用 Zod 同时约束请求、响应、统一错误和 AI 决策。
- 内存 Repository 与确定性 seed 适合本地演示和稳定测试；没有引入数据库、ORM 或迁移。
- Contract Mock 只存在于组件测试的网络边界；Product AI Mock 是产品运行时的无密钥降级，两者不是同一验收项。

详细结构与取舍见 [docs/architecture.md](docs/architecture.md)。

## API

统一错误：

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request" } }
```

| 方法 | 路径 | 语义 |
|---|---|---|
| GET | `/api/world` | 返回小镇名、回合/时间、地点和 NPC 摘要 |
| POST | `/api/world/tick` | 原子推进一回合并返回世界与本回合行动 |
| GET | `/api/npcs/:id` | 返回 NPC 六字段和最近三条倒序行动 |
| POST | `/api/npcs/:id/chat` | 请求 `{ "message": "晚上好" }`，返回 `{ "reply": "...", "mode": "ai|mock" }` |

关键响应示例：

```json
{
  "world": { "townName": "星灯镇", "turn": 8, "time": "傍晚", "locations": ["…"], "npcs": ["…"] },
  "actions": [
    { "npcId": "lin-xia", "decision": { "action": "rest", "reason": "忙完面包后先恢复精力。" } }
  ]
}
```

示例中的数组用省略标记压缩；实际响应至少包含两个地点和两名 NPC，并通过共享 Schema。

## tick 与 AI/Mock 决策

1. `WorldEngine` 从 Repository 读取当前世界快照。
2. 每名 NPC 的上下文包含人物设定、地点、状态、回合、全部地点、允许 action 与允许 target。
3. Provider 返回 `{ action, target?, reason }`。
4. 后台使用共享 Schema、action allowlist 和 target allowlist 把模型输出当作不可信数据校验。
5. 非 JSON、未知 action/target、超时、429、5xx 或 Provider 异常均降级到确定性 Product AI Mock。
6. 全部 NPC 决策完成后一次提交回合、状态、位置与行动历史；模型文本从不作为代码、脚本或命令执行。

## 无密钥与真实 AI

默认不需要公网或密钥：

```bash
env -u OPENAI_API_KEY -u OPENAI_MODEL npm run dev
```

要启用真实 AI，只给后台进程设置环境变量：

```bash
export OPENAI_API_KEY='待用户填写'
export OPENAI_MODEL='待用户填写'
npm run dev
```

前端没有任何 `VITE_OPENAI_*` 变量。后台不会记录密钥、Authorization Header 或完整敏感响应。只有同时提供后台密钥、网络与费用授权时才应执行 live smoke。本交付未获得这些外部条件，因此真实 AI 调用状态为 `BLOCKED_EXTERNAL`，不能以 Fake/Mock 冒充。

## 测试与演示证据

- 独立报告：[tests/reports/q01.md](tests/reports/q01.md)
- 汇总报告：[docs/test-report.md](docs/test-report.md)
- 需求追踪：[docs/requirements-traceability.md](docs/requirements-traceability.md)
- 差异安全审查：[docs/differential-review.md](docs/differential-review.md)
- 小镇截图：[town.png](tests/e2e/artifacts/town.png)
- 行动截图：[action.png](tests/e2e/artifacts/action.png)
- 对话截图：[chat.png](tests/e2e/artifacts/chat.png)
- 主流程 Trace：[core-flow-trace.zip](tests/e2e/artifacts/core-flow-trace.zip)
- 失败恢复 Trace：[failure-recovery-trace.zip](tests/e2e/artifacts/failure-recovery-trace.zip)

## 实际使用的 AI 工具

本次实现实际使用 Codex 多 Agent 协作：Test Agent 先提交 RED，Backend/Frontend Coding Agent 在各自专属路径做最小 GREEN，Lead Orchestrator 冻结契约、整合配置并复跑门禁。真实发生的例子包括：

- Test Agent 先验证 `POST /api/world/tick` 返回 404，再由 Backend Agent 实现决策引擎和原子回合提交。
- E2E 首次真实页面请求失败后，Lead 根据 Trace 定位 Vite 代理 `3000` 与 API `3001` 不一致，并只修改代理配置。
- Playwright 的行动原因定位曾同时命中行动电报和 NPC 历史；Test Agent 将定位收窄到有可访问名称的行动电报区域，保留精确内容与数量断言。

人工修改案例：待用户填写；本次执行中未观察到用户手工修改源码，禁止虚构。

## 最短修改路径

- NPC、地点、初始状态：`apps/api/src/data/seed.ts`
- 允许行为与 tick 规则：`apps/api/src/domain/world-engine.ts`
- Product AI Mock 人设回复：`apps/api/src/ai/ai-provider.ts`
- 共享 API/AI Schema：`packages/contracts/src/index.ts`
- 页面布局：`apps/web/src/App.vue`；视觉变量和响应式：`apps/web/src/styles.css`

修改共享契约后，应依次运行 `npm run typecheck`、`npm test`、`npm run test:e2e`。

## 已知边界

- 数据仅保存在内存中，服务重启会回到固定 seed。
- 真实 AI live smoke 未验证，整体 PDF 完成状态必须报告为 `BLOCKED_EXTERNAL`。
- 候选人姓名、实际投入时间与体验地址仍需用户补充；项目未部署。
- 未实现账号、多人联机、复杂任务/社交、长期记忆、RAG、数据库、Docker 或云架构。
