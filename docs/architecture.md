# AI 小镇架构（Contract v1）

## 边界

- 产品事实仅来自《AI 小镇 Web 游戏全栈开发》PDF；M01-M23 是本项目验收编号。
- Vue/Fastify/Zod、工作区、确定性 seed、覆盖率阈值和多 Agent TDD 是实现选择或用户执行要求，不冒充 PDF 原文。
- 仅实现基础闭环；数据库、账户、多人、RAG、部署、Docker、Canvas/Cocos 均不在范围内。

## 数据流

```text
Vue View -> Pinia Store -> typed API client -> Fastify routes
                                         -> WorldEngine -> in-memory repository
                                                        -> AI provider facade
                                                           |- real HTTP provider (server env only)
                                                           `- deterministic product mock/fallback
```

`POST /api/world/tick` 在后台为每名 NPC 构造人物设定、地点、状态、回合和允许行为上下文，校验模型候选的 Schema、action allowlist 与 target allowlist，再原子提交世界状态。模型文本只作为不可信数据解析，永不执行。

## Contract v1

- `GET /api/world` -> `WorldResponse`
- `POST /api/world/tick` -> `TickResponse`
- `GET /api/npcs/:id` -> `NpcDetailResponse`（历史最新 3 条，倒序）
- `POST /api/npcs/:id/chat`, body `{ message }` -> `{ reply, mode: "ai" | "mock" }`
- 错误 -> `{ error: { code, message } }`
- 决策 -> `{ action: "move" | "work" | "rest", target?, reason }`

## 可测试性

Repository、时钟、随机源和 AI Provider 均可注入。自动化默认使用 Product Mock；Contract Mock 只服务前端隔离测试，二者分离。

## 视觉方向

“傍晚镇务台账”：蓝灰夜幕、路灯琥珀、纸张白与青绿状态色；标题使用有叙事感的中文衬线回退，正文和数据采用清晰无衬线/等宽回退。地点是地图分区，回合变化通过“镇钟/行动电报”集中呈现。唯一视觉冒险是可交互的灯路连线，不引入精细美术或游戏引擎。

