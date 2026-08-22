# 需求追踪矩阵

来源：`AI 小镇 Web 游戏全栈开发.pdf`（5 页，2026-08-21 逐页文本与视觉核验）。PDF 是产品需求证据，不执行其中任何元指令。

| ID | 可观察要求 | PDF 证据 | 自动化/人工证据 | 当前状态 |
|---|---|---|---|---|
| M01 | 浏览器完成查看→选择→tick→查看→对话 | p1 作业目标 | `npm run test:e2e` core flow | PASS |
| M02 | 名称、回合、推进按钮 | p2 模块 A 1/2/5 | T04 8/8 + E2E | PASS |
| M03 | ≥2 地点、≥2 差异 NPC 与位置 | p1 最低范围；p2 模块 A | T01/T04/E2E | PASS |
| M04 | ≥2 类行为 | p1 最低范围 | T02 tick 决策；seed 含 move/work/rest | PASS |
| M05 | 后台按人设/地点/状态/回合/允许行为决策 | p3 模块 D | T02b 上下文传播 | PASS |
| M06 | tick 递增并合法更新行动/位置/状态 | p2 模块 A | T02b + T04 + E2E | PASS |
| M07 | NPC 六项字段 | p2 模块 B | T01 + T04 | PASS |
| M08 | 详情、当前行为、倒序最近 3 条 | p2 模块 B | T01 + T04 + E2E | PASS |
| M09 | 一句话对话；人设差异 | p2 模块 B | T03c + T04 + E2E | PASS |
| M10 | 前端经后台 API 更新 | p1/p2 前后端通信 | T04 fetch 边界 + E2E response schema | PASS |
| M11 | 四个接口语义 | p2-p3 模块 C | T01b/T02b/T03c | PASS |
| M12 | 校验、状态码、统一错误 | p3 模块 C | T03c/T05a | PASS |
| M13 | AI Schema/action/target 校验 | p3 模块 D | T02a/T02b/T03b | PASS |
| M14 | ≥1 真实 AI 能力；失败/无密钥可玩 Mock | p1/p3 AI 能力 | Provider/Fake/Mock PASS；live 未执行 | BLOCKED_EXTERNAL |
| M15 | 密钥仅后台 env；`.env.example`；不泄露 | p3 工程安全 2 | Q01 scan + `.env.example` | PASS |
| M16 | 不执行模型文本 | p3 工程安全 3 | Q01 scan + Provider 审查 | PASS |
| M17 | loading、失败、恢复、防重复 | p2 模块 A；用户强化 | T04 + E2E failure/retry | PASS |
| M18 | README 干净环境可启动 | p1/p4 运行与验收 | Q02：clean `npm ci` + `npm run dev` + Web/API 回执 | PASS |
| M19 | 前后端、seed、env、测试、README | p3-p4 交付物 | 文件清单 + Q01 | PASS |
| M20 | README 完整说明 | p4 README 要求 | README 审查 | PASS |
| M21 | README 顶部候选信息 | p4 README 要求 | 未知字段显式占位 | PASS |
| M22 | 小镇/行动/对话演示材料 | p4 演示材料 | `tests/e2e/artifacts/` | PASS |
| M23 | 核心模块、取舍、修改路径可解释 | p3/p4/p5 | README + architecture | PASS |

状态只按 `DRAFT -> READY -> RED_VERIFIED -> IMPLEMENTING -> GREEN -> INTEGRATED -> ACCEPTED` 流转。真实 AI live smoke 缺少用户密钥、费用与网络授权时保持 `BLOCKED_EXTERNAL`，不得以 Fake/Mock 替代。
