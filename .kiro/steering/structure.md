# Structure steering

- `core/` — 两个 app 共用的纯逻辑骨架，不依赖 Express / Vue / D3。
- `apps/web/` — 第一个 app：前端源码在 `src/`，Express API 在 `server/`，Vite 配置在本目录。
- `apps/knowledge-cli/` — 第二个 app：只 import `core/`，无 Web 依赖。
- `docs/media/` — Devpost 图库截图。
- `.kiro/` — Kiro specs / steering / hooks / settings / powers，必须提交。
- 新增能力时先判断是否属于 `core/`；只有与某个 app 的交互强相关的代码才放进 `apps/`。
