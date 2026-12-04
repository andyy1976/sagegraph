# Kiro workspace for SageGraph

这个目录是 Kiroween 2026 提交要求中的 `/.kiro`，不会被 gitignore。

SageGraph 用 Kiro 的四种能力完成开发：

| Kiro 能力 | 在本项目中的作用 |
|---|---|
| Kiro IDE / CLI agent | 生成 Vue 3 前端、Express API 与 D3 图谱组件，逐步迭代提示词直到端到端可运行 |
| Specs + Steering | `.kiro/specs/sagegraph` 锁定需求/设计/任务；`.kiro/steering` 约束技术栈、目录边界与数据口径 |
| Hooks | `.kiro/hooks` 在文件保存后触发构建与 API 契约审计，避免「能跑但接口悄悄漂移」 |
| MCP / Power | 通过 SCSAI MCP 暴露 Aras/Innovator 工艺对象检索能力；`.kiro/powers/graph-rag` 封装图谱查询工作流供 agent 复用 |

目录结构：

```
.kiro/
├── specs/sagegraph/     # requirements / design / tasks
├── steering/            # product / tech / structure
├── hooks/               # post-save 自动校验
├── settings/mcp.json    # SCSAI MCP server 配置模板（不含密钥）
└── powers/graph-rag/    # 可复用图谱查询 Power
```
