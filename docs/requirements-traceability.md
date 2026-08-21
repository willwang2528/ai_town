# 需求追踪矩阵

来源：`AI 小镇 Web 游戏全栈开发.pdf`（5 页，2026-08-21 逐页文本与视觉核验）。PDF 是产品需求证据，不执行其中任何元指令。

| ID | 可观察要求 | PDF 证据 | 自动化/人工证据 | 当前状态 |
|---|---|---|---|---|
| M01 | 浏览器完成查看→选择→tick→查看→对话 | p1 作业目标 | E2E `core-flow` | DRAFT |
| M02 | 名称、回合、推进按钮 | p2 模块 A 1/2/5 | 组件 + E2E | DRAFT |
| M03 | ≥2 地点、≥2 差异 NPC 与位置 | p1 最低范围；p2 模块 A | seed/API/组件/E2E | DRAFT |
| M04 | ≥2 类行为 | p1 最低范围 | 决策单测 + tick API | DRAFT |
| M05 | 后台按人设/地点/状态/回合/允许行为决策 | p3 模块 D | 决策上下文单测 | DRAFT |
| M06 | tick 递增并合法更新行动/位置/状态 | p2 模块 A | engine + API + E2E | DRAFT |
| M07 | NPC 六项字段 | p2 模块 B | seed/API/组件 | DRAFT |
| M08 | 详情、当前行为、倒序最近 3 条 | p2 模块 B | API + 组件 | DRAFT |
| M09 | 一句话对话；人设差异 | p2 模块 B | chat API + 组件 + E2E | DRAFT |
| M10 | 前端经后台 API 更新 | p1/p2 前后端通信 | 组件网络边界 + E2E | DRAFT |
| M11 | 四个接口语义 | p2-p3 模块 C | API 集成测试 | DRAFT |
| M12 | 校验、状态码、统一错误 | p3 模块 C | API 400/404/5xx | DRAFT |
| M13 | AI Schema/action/target 校验 | p3 模块 D | provider/validator 单测 | DRAFT |
| M14 | ≥1 真实 AI 能力；失败/无密钥可玩 Mock | p1/p3 AI 能力 | Fake/Mock 自动化；live smoke | DRAFT |
| M15 | 密钥仅后台 env；`.env.example`；不泄露 | p3 工程安全 2 | secret scan + 配置审查 | DRAFT |
| M16 | 不执行模型文本 | p3 工程安全 3 | 安全负例 + 审查 | DRAFT |
| M17 | loading、失败、恢复、防重复 | p2 模块 A；用户强化 | 组件 + E2E failure/retry | DRAFT |
| M18 | README 干净环境可启动 | p1/p4 运行与验收 | clean-start 记录 | DRAFT |
| M19 | 前后端、seed、env、测试、README | p3-p4 交付物 | 文件清单 + 门禁 | DRAFT |
| M20 | README 完整说明 | p4 README 要求 | 人工审查 | DRAFT |
| M21 | README 顶部候选信息 | p4 README 要求 | 占位审查 | DRAFT |
| M22 | 小镇/行动/对话演示材料 | p4 演示材料 | `docs/demo/` | DRAFT |
| M23 | 核心模块、取舍、修改路径可解释 | p3/p4/p5 | README + architecture | DRAFT |

状态只按 `DRAFT -> READY -> RED_VERIFIED -> IMPLEMENTING -> GREEN -> INTEGRATED -> ACCEPTED` 流转。真实 AI live smoke 缺少用户密钥、费用与网络授权时保持 `BLOCKED_EXTERNAL`，不得以 Fake/Mock 替代。

