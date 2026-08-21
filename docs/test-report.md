# 测试与验收报告

执行日期：2026-08-21（Asia/Shanghai）  
证据分支：`integration/linear`  
当前总体状态：`BLOCKED_EXTERNAL`

## 工程结果

| 门禁 | 命令 | Exit | 结果 |
|---|---|---:|---|
| 依赖安全 | `npm audit --audit-level=high` | 0 | 0 vulnerabilities |
| Lint | `npm run lint` | 0 | 0 warning/error |
| 类型 | `npm run typecheck` | 0 | contracts/API/web 通过 |
| 构建 | `npm run build` | 0 | Vite 104 modules；全部 workspace 通过 |
| Vitest | `env -u OPENAI_API_KEY -u OPENAI_MODEL npm test` | 0 | 10 files，66/66 |
| 覆盖率 | `env -u OPENAI_API_KEY -u OPENAI_MODEL npm run test:coverage` | 0 | 66/66；lines 91.89%，branches 76.30% |
| E2E | `env -u OPENAI_API_KEY -u OPENAI_MODEL npm run test:e2e` | 0 | Chromium 2/2 |
| 空白检查 | `git diff --check` | 0 | PASS |

Q01 独立原始概要见 `tests/reports/q01.md`。

## Q02 最终重复门禁与干净启动

在最终 D01 提交上连续执行两轮相同门禁，两轮结果一致：

| 轮次 | lint | typecheck | build | Vitest | E2E |
|---:|---:|---:|---:|---:|---:|
| 1 | Exit 0 | Exit 0 | Exit 0，104 modules | Exit 0，66/66 | Exit 0，2/2 |
| 2 | Exit 0 | Exit 0 | Exit 0，104 modules | Exit 0，66/66 | Exit 0，2/2 |

干净环境从当前 Git 提交克隆到独立临时目录：`npm ci` Exit 0（安装 340 packages，0 vulnerabilities）；`npm run dev` 后 Web `http://127.0.0.1:5173/` 返回 HTML，API `http://127.0.0.1:3001/api/world` 返回星灯镇、2 个地点与 2 名 NPC。随后以 SIGINT 停止两端服务并删除临时 clone。

## 关键 RED → GREEN

| 切片 | RED 证据 | GREEN 证据 |
|---|---|---|
| T01/B01-B02 | Contract schema 8/8 未导出；API 3/3 缺 `buildApp` | Contract 8/8；world/detail API 3/3 |
| T02/B03 | Decision/Tick schema 6/6 未导出；tick API 6/6 为 404 | 决策契约 6/6；tick/上下文/降级 6/6 |
| T03/B04-B05 | AI Provider 12/12 缺模块；chat API 9/9 缺路由/统一错误 | Provider 12/12；chat API 9/9 |
| T04/F01-F04 | App 缺失 8/8；随后按世界/详情/tick/chat 切片推进 | 组件 8/8 |
| T05/B06/F05 | 默认 Fastify 错误体 4/4 不统一；E2E `/api/world` 非 2xx | 安全错误 4/4；无 key E2E 2/2 |
| T05b/server | `server.ts`/`startServer` 缺失 2/2 | 真实 HTTP 与端口占用 2/2 |

环境型失败未计 RED：沙箱回环监听 `EPERM`、Playwright Chromium 未安装、registry 代理不可达。均在获准环境/安装运行时后复跑，页面或行为断言才作为产品证据。

## 覆盖率

| Statements | Branches | Functions | Lines |
|---:|---:|---:|---:|
| 89.47% | 76.30% | 94.44% | 91.89% |

## 安全检查

- 0 个 `.skip` / `.only`。
- 前端 0 个 `OPENAI`、Authorization 或 key 读取。
- 密钥形态仅两处 `sk-test-*` 负例 marker，不是真实凭据。
- 0 个 `eval`、`new Function`、`child_process`、`exec/spawn`、`v-html`、`innerHTML` 执行入口。
- Authorization 仅在后台 Responses Provider 请求头中构造；错误响应不回显密钥、堆栈或内部异常。

## Mock 与真实 AI

- Product AI Mock：PASS。无 key 浏览器主流程、两名 NPC 差异行为/回复、安全降级均通过。
- Fake Provider：PASS。用于上下文传播、非 JSON、未知 action/target、超时、429/5xx 自动化测试。
- 真实 AI live smoke：`BLOCKED_EXTERNAL`。缺少用户提供的后台密钥、网络与费用授权，未调用、未伪报。

## 演示证据

- `tests/e2e/artifacts/town.png`
- `tests/e2e/artifacts/action.png`
- `tests/e2e/artifacts/chat.png`
- `tests/e2e/artifacts/core-flow-trace.zip`
- `tests/e2e/artifacts/failure-recovery-trace.zip`

## 已知问题

- 真实 AI live smoke 未验证；因此不能报告完整 PDF PASS。
- 数据为内存态，重启恢复 seed。
- 候选人姓名、投入时间待用户填写；体验地址未部署。
