# SageGraph Knowledge CLI

这是 Skeleton Crew 的第二个独立 app：一个零 UI 的命令行知识探针，与 `apps/web`（Web 工作台）共用 `core/` 中的图谱与知识上下文骨架，证明同一套 skeleton 能支撑不同形态的应用。

## 用法

在仓库根目录执行：

```bash
npm run cli -- stats
npm run cli -- query "淬火" --limit 5
npm run cli -- nodes "后底" --limit 10
npm run cli -- neighbors "proc:淬火" --limit 10
npm run cli -- sample --limit 40
```

## 设计约束

- 不导入 Express、Vue、D3 等 Web 层依赖，只依赖 `core/`。
- 输出为 JSON 或可直接喂给 LLM 的 prompt 文本，便于在 Kiro agent / MCP 中复用。
- 数据源与 Web app 完全一致：BossAgents 的 `boss_graph` 与 `boss_process`。
