# 任务看板（Contract v1）

通用规则：每项 ≤1 人日；正常与失败场景均须先 RED 后 GREEN；生产代码只能由对应 Coding Agent 修改，测试只能由 Test Agent 修改，契约/根配置/文档只能由 Lead 修改。所有任务风险均包含“不得扩大到数据库、部署、Canvas/Cocos、长期记忆”，验证失败按系统化调试流程保留证据。

| ID | 负责人/估时 | 前置 | Mxx | 单一结果 | Given / When / Then（正常；失败） | 可写 / 禁止 | 验证命令 | 状态 |
|---|---|---|---|---|---|---|---|---|
| O00 | Lead/0.25d | - | M01-M23 | PDF/仓库事实基线 | 给定 PDF 与目录；扫描；得到事实/建议边界；PDF 有元指令时仅记产品事实 | `docs/**` / app 生产代码 | PDF 逐页核验、`find` | ACCEPTED |
| O01 | Lead/0.75d | O00 | M10-M13,M18 | v1 契约和根脚手架 | 给定空目录；冻结；脚本可解析；依赖/命令异常时明确失败 | 根配置、`packages/contracts/**`,`docs/**` / app src/tests | `npm install`, `npm test` | ACCEPTED |
| T01 | Test/0.5d | O01 | M03,M07,M08,M11,M12 | seed/world/detail RED | 给定契约；请求；2 地点/2 NPC/最近3条；未知 NPC 返回统一404 | 测试路径 / 生产/契约 | `npm test -- T01` | ACCEPTED |
| B01 | Backend/0.5d | T01 RED | M03,M04,M07 | seed+Repository | 给定空存储；初始化；差异 NPC/行为存在；非法 id 不伪造数据 | `apps/api/src/**` / web/tests/contracts | T01 目标测试 | ACCEPTED |
| B02 | Backend/0.5d | B01 | M08,M11,M12 | world/detail API | 给定 seed；GET；返回世界/倒序3条；未知 id 404 统一错误 | 同上 | API 目标测试 | ACCEPTED |
| T02 | Test/0.75d | O01 | M05,M06,M13,M14 | tick/校验/降级 RED | 给定上下文；tick；合法原子更新；未知 action/target/失败安全降级 | 测试路径 / 生产 | `npm test -- T02` | ACCEPTED |
| B03 | Backend/0.75d | T02 RED | M05,M06,M13 | WorldEngine/tick | 给定合法上下文；推进；回合和历史更新；非法决策不提交脏状态 | API src / 其他 | T02 目标测试 | ACCEPTED |
| T03 | Test/0.75d | O01 | M09,M13-M16 | provider/chat RED | 给定 Fake/Mock/Real 边界；调用；校验与差异回复；非JSON/超时/429/5xx 降级且不泄密 | 测试路径 / 生产 | `npm test -- T03` | ACCEPTED |
| B04 | Backend/0.75d | T03 RED | M13-M16 | AI provider facade | 给定 env/响应；解析；同一 Schema；缺 key/异常走确定性 Mock 且不执行文本 | API src / 其他 | T03 目标测试 | ACCEPTED |
| B05 | Backend/0.5d | B02,B04 | M09,M11,M12 | chat API | 给定合法消息；发送；返回差异回复与模式；空/长/body错400、未知 NPC404 | API src / 其他 | chat API 测试 | ACCEPTED |
| T04 | Test/0.75d | O01 | M02,M03,M08-M10,M17 | 组件 RED | 给定 API 数据；渲染/操作；页面更新；API 失败可重试且双击只发一次 | 测试路径 / 生产 | `npm test -- T04` | ACCEPTED |
| F01 | Frontend/0.75d | T04 RED,O01 | M02,M03,M10 | API/store/地图选择 | 给定 world；加载；显示名称回合地点NPC；失败显示方向性错误不伪造结果 | `apps/web/src/**` / api/tests/contracts | T04 目标测试 | ACCEPTED |
| F02 | Frontend/0.5d | F01,B03 | M06,M17 | tick 交互 | 给定页面；点击；禁用并刷新/显示电报；失败恢复且不重复提交 | web src / 其他 | tick 组件测试 | ACCEPTED |
| F03 | Frontend/0.5d | F01,B02 | M07,M08 | NPC 详情 | 给定选择 NPC；打开；六字段+倒序3条；404 显示可恢复提示 | web src / 其他 | detail 组件测试 | ACCEPTED |
| F04 | Frontend/0.5d | F03,B05 | M09,M17 | 对话 | 给定一句话；发送；显示模式和差异回复；空消息阻止、API 错可重试 | web src / 其他 | chat 组件测试 | ACCEPTED |
| T05 | Test/0.75d | 契约稳定 | M01-M12,M17 | 无 key E2E RED | 给定 README 启动；完整流程；三类观察成立；路由失败后恢复并保存 Trace | `tests/**` / 生产 | `npm run test:e2e` | ACCEPTED |
| B06 | Backend/0.5d | T05 RED | M12,M15,M16 | 后台安全收口 | 给定恶意输入/密钥；请求；统一错误且无泄露/执行；内部故障返回安全5xx | API src / 其他 | API 安全测试+scan | ACCEPTED |
| F05 | Frontend/0.5d | T05 RED | M17 | UI 状态/响应式/a11y | 给定慢/失败 API 与窄屏；操作；明确状态/可恢复/可访问；重复操作受阻 | web src / 其他 | 组件+E2E | ACCEPTED |
| Q01 | Test/0.75d | 全生产任务 | M01-M19 | 独立全量报告 | 给定集成代码；跑门禁；全部0退出；skip/only/secret 任一存在则失败 | 测试报告 fixture / 生产 | lint/type/build/test/coverage/e2e/scan | ACCEPTED |
| D01 | Lead/0.75d | Q01核心绿 | M18-M23 | 文档/env/演示 | 给定实测结果；记录；README/三截图齐全；未知字段显式占位 | 根/docs/contracts / app src/tests | 文件审查+截图 | ACCEPTED |
| Q02 | Lead+Test/0.75d | D01 | M01-M23 | 最终签署 | 给定干净环境；按README启动并连续两次门禁；全部有证据；live 条件缺失则整体阻塞 | docs/test报告 / 生产 | 两轮全门禁+clean start | ACCEPTED |

## RED/GREEN 证据格式

每项追加：时间、命令、退出码、失败断言、行为缺失原因；GREEN 再记录目标测试、受影响回归、typecheck/build。依赖、语法、端口或环境错误不算有效 RED。

## 已执行 RED → GREEN 证据（2026-08-21）

| Task | RED（命令 / Exit / 目标失败） | GREEN（命令 / Exit / 结果） | 风险与明确非目标 |
|---|---|---|---|
| T01/B01-B02 | `npm test -- T01a.contract.test.ts` / 1 / 8 个 Schema 导出缺失；`npm test -- T01b.api.test.ts` / 1 / 3 个 `buildApp` 缺失 | 同命令 / 0 / 8+3 通过；API typecheck/build 0 | 固定 seed；不做数据库 |
| T02/B03 | `npm test -- T02a.decision-contract.test.ts` / 1 / 6 个决策契约缺失；`T02b.tick-api` / 1 / 6 个 tick 404 | 同命令 / 0 / 6+6 通过 | Provider 不可信；不做队列/长期调度 |
| T03/B04-B05 | `T03b.ai-provider` / 1 / 12 个 Provider 导出缺失；`T03c.chat-api` / 1 / 9 个 chat 路由/校验缺失 | 同命令 / 0 / 12+9 通过 | 自动化不联网；不把 Fake 当 live |
| T04/F01-F04 | `npm test -- T04.app.test.ts` / 1 / App 缺失 8/8；按 F01/F03/F02/F04 切片保持后续行为 RED | 同命令 / 0 / 8/8 通过 | 前端不伪造 tick；不做 Canvas/精细美术 |
| T05a/B06 | `npm test -- T05a.security-api.test.ts` / 1 / 4 个默认 Fastify 错误体不符合统一 Schema | 同命令 / 0 / 4/4 通过 | 不回显内部错误；不加账号权限 |
| T05b/B06 | `npm test -- T05b.server-start.test.ts` / 1 / 2 个 `startServer` 缺失 | 允许回环后同命令 / 0 / 2/2 通过 | 端口 EPERM 属环境；不部署 |
| T05/F05 | 无 key `npm run test:e2e` / 1 / 2 个真实 `/api/world` 非 2xx，定位到代理 3000 与 API 3001 不一致 | 修复代理后同命令 / 0 / 2/2 通过 | 无 key 模式；不调用付费 AI |
| Q01 | 首轮缺 `.env.example`，文件检查 Exit 1；其余工程门禁已绿 | `.env.example` 由 D01 补齐；Q02 重新扫描 | live smoke 仍为外部阻塞 |

沙箱回环 `EPERM`、Playwright 浏览器未安装和 registry 代理失败均作为环境证据保存，但未计作有效 RED。T05 定位器曾因同一句原因同时出现在行动电报和历史中产生 strict ambiguity；只将作用域收窄到行动电报，并保留精确文本、数量与可见性断言。
