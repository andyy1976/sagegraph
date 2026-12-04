# SageGraph Design

## 架构

```
 apps/web (Vue 3 + Express)
        │
        ├── /api/* ──► core/graph-rag.js ──► boss_graph (PG)
        │                 └── core/knowledge-context.js ──► boss_process (PG)
        │
 apps/knowledge-cli ──► core/（同一骨架，无 Web 依赖）
```

## 关键决策

1. **直读已落库图谱，而非重跑 PLM 镜像表。** BossAgents 的 `process-graph-rag.js` 依赖 `public.sccapp_*`，本地 PG 没有这些镜像表；`boss_graph` 是已验证的真实落库结果。
2. **子图抽样。** 全图 10919 节点会拖垮 D3，API 从连接度最高的产品节点做 BFS，返回约 50 节点的 `product → process → param` 子图。
3. **离线快照 fallback。** 公开 demo 无法访问本地 PG，core 层在连接失败时读取随仓库提交的真实数据快照，保证评审可运行。
4. **Tailwind v4 插件化。** 旧版 `@tailwind` 指令未编译导致样式全丢，改用 `@tailwindcss/vite`。

## 数据口径

- p25 / 中位数 / p75 由 `center` 字段的分位数计算；min / max 为历史极值。
- 源数据存在异常极值（例如 `min=-30`），UI 明确以 p25~p75 为可信区间，不静默清洗。
