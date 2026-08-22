# Differential Security Review

审查日期：2026-08-21  
基线：`origin/main`  
目标：`integration/linear`

## 结论

未发现需要阻止交付的 P0/P1/P2 安全缺陷。整体仍因真实 AI live smoke 缺少外部授权而为 `BLOCKED_EXTERNAL`，这不是代码安全失败。

## 审查范围

- 49+ 个新增/修改文件，重点检查 `apps/api/src/**`、`apps/web/src/**`、共享 Schema、根配置和测试证据。
- 威胁面：后台密钥、模型输出、请求校验、统一错误、XSS/命令执行、异步竞态、无密钥降级、浏览器代理边界。
- 验证：66 项 Vitest、2 项 Playwright、覆盖率、安全模式扫描、`npm audit`、两轮完整门禁与 clean start。

## 已确认的安全属性

1. 密钥仅由后台 `process.env` 读取；前端没有 OpenAI、Authorization 或 key 变量。
2. 真实决策输出经过 JSON、Zod Schema、action allowlist、target allowlist；失败进入确定性 Mock。
3. 模型聊天文本由 Vue 文本插值转义；没有 `v-html`、`innerHTML`、`eval`、进程或命令执行入口。
4. Fastify 404/400/500 统一 envelope；未知异常返回固定文案，不回显 error message、stack、密钥或 Authorization。
5. Repository 对读写边界使用克隆；tick 在全部决策完成后统一提交，单个 Provider 失败不会产生半提交。
6. 前端 pending 锁阻止重复 tick/chat；请求序号阻止 NPC 详情或对话迟到响应覆盖新选择。

## 已修复的差异问题

- Vitest 4 移除 `environmentMatchGlobs` 导致 Web 测试落到 Node 环境：改为 projects，组件测试在 happy-dom 执行。
- Vite 代理 3000 与 API 默认 3001 不一致导致真实 `/api/world` 非 2xx：统一到 3001，并允许 `API_PORT` 覆盖。
- Fastify 默认错误结构可能回显内部异常：新增 not-found/error handler 和脱敏固定响应。

## 剩余维护项（非阻塞）

- `npm ci` 报告 ESLint 9 与一个传递 `glob` 版本的维护/弃用 warning，但 `npm audit` 为 0 vulnerabilities；后续依赖升级时复核。
- 内存 Repository 不适用于多进程持久化或生产并发扩展；这是明确的本地演示边界。
- 真实 AI 的公网行为尚未 live smoke；执行前仍需用户提供密钥、费用与网络授权，并保留脱敏证据。
