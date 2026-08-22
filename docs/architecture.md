# 架构与关键取舍

## 范围

架构服务于 PDF 基础闭环：浏览小镇、选择 NPC、后台自主推进回合、展示结果、与差异 NPC 对话。没有引入数据库、账号、多人、长期记忆、RAG、微服务、Docker 或部署。

## 模块

| 模块 | 责任 |
|---|---|
| `apps/web` | Vue 页面、Pinia 状态、API client、loading/error/retry/防重复状态 |
| `apps/api` | Fastify 路由、WorldEngine、AI Provider、内存 Repository 与 seed |
| `packages/contracts` | DTO、枚举语义、Zod Schema、统一错误与 AI 决策契约 |
| `apps/*/tests`、`tests/contracts` | 领域、API、组件测试 |
| `tests/e2e` | 无密钥真实浏览器主流程、失败恢复、截图与 Trace |

## 请求流

```text
Browser
  │ GET world / GET detail / POST tick / POST chat
  ▼
Vite dev proxy (:5173 → :3001)
  ▼
Fastify routes ── validation/error envelope
  │
  ├─ read ───────────────► InMemoryWorldRepository
  ├─ tick ─► WorldEngine ─► AiProvider.decide ─► validate/fallback ─► atomic applyTick
  └─ chat ───────────────► AiProvider.chat ─────► validate/fallback
```

前端只在共享 Schema 校验 API 回执成功后替换状态，不推算或伪造回合结果。

## 决策安全边界

`DecisionContext` 为每名 NPC 传入人物设定、地点、状态、回合、地点列表、允许 action 和允许 target。真实 Provider 与 Product Mock 使用同一 `Decision` 契约。真实输出必须连续通过：

1. JSON 解析；
2. Zod `DecisionSchema`；
3. action allowlist；
4. target allowlist。

任一步失败、网络异常、超时或非 2xx 都由 `WorldEngine` 降级到确定性 Mock。模型回复只作为普通字符串返回，由 Vue 文本插值转义；没有 `eval`、命令执行或 HTML 注入通道。

## 状态与一致性

- Repository 构造时克隆固定 seed；所有读响应再次克隆，调用方不能修改内部状态。
- tick 先并行取得所有 NPC 决策，再统一写回；Provider 半途失败不会提交半个回合。
- 每次提交递增 turn，更新行为/位置/状态并将新记录置顶，历史裁剪为三条。
- 前端 tick/chat 使用同步 pending 锁防双击；NPC 详情和 chat 使用请求序号丢弃迟到响应。

## Real Provider 与两类 Mock

- `OpenAIResponsesProvider`：后台读取 `OPENAI_API_KEY`、`OPENAI_MODEL`，调用 Responses API；不输出 Authorization 或完整响应体。
- `ProductMockAiProvider`：产品无密钥/异常时仍可玩的确定性决策与差异化回复。
- Contract Mock fetch：仅组件测试替代网络边界，用于验证前端严格消费 API；不算产品 Mock。

## 关键取舍

| 选择 | 理由 | 边界 |
|---|---|---|
| 内存 Repository | greenfield、本地演示、固定 seed、测试稳定 | 重启丢失运行时状态 |
| npm workspaces 全 TypeScript | 契约共享，降低前后端漂移 | 不做独立服务版本发布 |
| Zod 双端校验 | API 与模型输出都不可信 | 不是业务授权系统 |
| Fastify inject + Playwright | API 快速集成测试与真实浏览器闭环兼顾 | 不做生产压测 |
| 傍晚镇务台账视觉 | 清晰区分地点、行动与人物档案 | 不追求精细美术或复刻斯坦福小镇 |

## 修改指南

NPC/地点在 `apps/api/src/data/seed.ts`；行为规则在 `apps/api/src/domain/world-engine.ts`；Mock 人设在 `apps/api/src/ai/ai-provider.ts`；契约在 `packages/contracts/src/index.ts`；页面和样式分别在 `apps/web/src/App.vue`、`apps/web/src/styles.css`。
