# SageGraph Requirements

## E1 — 工艺知识图谱可视化
- 系统 MUST 从 BossAgents 的 `boss_graph.graph_nodes` / `graph_edges` 读取真实图谱。
- 系统 MUST 提供一个 D3 力导向视图，支持缩放、拖拽、节点点击查看详情。
- 前端 MUST NOT 一次性渲染超过 300 个节点；超出时使用子图抽样。

## E2 — 巫师问答
- 用户 SHOULD 能用自然语言关键词查询工艺参数。
- 查询结果 MUST 标注样本数、单位、min / p25 / 中位数 / p75 / max。
- 无命中时 MUST 返回明确的空状态而不是伪造数据。

## E3 — Skeleton Crew 双应用
- `apps/web` 与 `apps/knowledge-cli` MUST 是两个独立可运行 app。
- 两个 app MUST 共用 `core/` 中的图谱与知识上下文骨架，不得复制业务逻辑。

## E4 — 可评审性
- 仓库根目录 MUST 包含 `.kiro/`，且不得 gitignore。
- 仓库 MUST 包含可见的开源许可证。
- 必须提供无需登录、无需 API Key 的公开 demo。
