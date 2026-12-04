# Tech steering

- 运行时 Node.js >= 22.5；前端 Vue 3 + Vite 6 + Pinia + Vue Router；样式 Tailwind CSS v4（`@tailwindcss/vite`）。
- 可视化使用 D3.js，禁止把超过 300 个节点直接塞进力导向图。
- 后端 Express 5 + `pg`；环境变量通过根目录 `.env` 注入，`PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD` 必须与 BossAgents 一致。
- 所有 API 以 `/api` 开头；Vite dev 代理到 `http://127.0.0.1:3000`。
- 共享逻辑只能放在 `core/`，`apps/web` 与 `apps/knowledge-cli` 不得复制业务规则。
- 不得把密钥、`.env`、数据库口令提交到仓库。
