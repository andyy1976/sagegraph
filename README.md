# SageGraph - 神秘工坊 🎃🔮

**Kiroween 2026 黑客松作品**

国际化工艺知识图谱智能体

## 🌐 公开演示

**http://101.47.9.142:18789/#/** （无需本地数据库，使用 BossAgents 真实数据快照）

- 知识图谱：`http://101.47.9.142:18789/#/graph`
- 工艺问答：`http://101.47.9.142:18789/#/explore`

服务端部署目录 `/opt/sagegraph-demo`，systemd 服务 `sagegraph-demo`（开机自启）。

## 🌟 项目概述

SageGraph 是一个基于工艺知识图谱的智能查询系统，采用万圣节"神秘工坊"主题设计。项目复用 BossAgents 的工艺知识图谱技术，将其封装为独立的 Web 应用。

### 核心特性

- ✅ **工艺知识图谱可视化** - D3.js 力导向图展示工序、参数、步骤关系
- ✅ **巫师问答智能体** - 自然语言查询工艺参数区间
- ✅ **万圣节主题** - 深紫/黑/金配色 + 魔法粒子效果
- ✅ **国际化** - 纯数据驱动，无语言依赖
- ✅ **高性能** - 优化的查询性能和响应速度

## 🎨 万圣节主题

### 设计概念

**神秘工坊 (Mysterious Workshop)** - 一个充满魔法卷轴和神秘巫师的知识殿堂

### 视觉元素

- 🎃 **深紫/黑/金配色** - 营造神秘氛围
- 📜 **魔法卷轴** - 知识卡片组件
- 🔮 **巫师长袍** - 交互界面设计
- ✨ **魔法粒子** - 动画效果
- 🎯 **南瓜灯** - 重要提示高亮

## 🚀 快速开始

### 环境要求

- Node.js >= 22.5.0

### 安装依赖

```bash
cd sagegraph
npm install
```

### 启动开发服务器

```bash
npm run dev
```

### 联动 BossAgents 启动（真实数据）

SageGraph 直接读取 `D:/bossagents` 使用的本地 PostgreSQL（`boss_graph.graph_nodes` / `graph_edges` 与 `boss_process.kb_plm_param_instance`），不需要启动 bossagents 的 3006 服务。

1. 确认 `.env` 中的 PG 配置与 `D:/bossagents/.env` 一致（`PGHOST=127.0.0.1`、`PGPORT=5432`、`PGDATABASE=scplm`、`PGUSER`、`PGPASSWORD`）。
2. 终端 A（后端 API，端口 3000）：

```bash
cd D:/sagegraph
npm run server
```

3. 终端 B（前端，端口 5180；5173 通常已被 bossagents 占用）：

```bash
cd D:/sagegraph
npm run dev -- --port 5180 --strictPort
```

4. 打开 `http://127.0.0.1:5180`。Vite 已配置 `/api` 代理到 `:3000`。

> 图谱首次加载约需 1–2 秒，会把 BossAgents 的万余节点载入内存；前端只展示以高连接度产品为起点的一个子图，避免 D3 卡死。

### 构建生产版本

```bash
npm run build
npm run preview
```

## 🌐 GitHub 仓库

本项目已发布到 GitHub：

**https://github.com/bossagents/sagegraph**

如果仓库尚未创建，请执行以下命令：

```bash
# 在 GitHub 上创建新仓库 bossagents/sagegraph（公开）
# 然后推送代码：
git remote set-url origin https://github.com/bossagents/sagegraph.git
git push -u origin master
```

## 📂 项目结构

```
sagegraph/
├── core/                         # Skeleton Crew 共用骨架
│   ├── graph-rag.js              # 图谱构建、遍历、子图抽取
│   └── knowledge-context.js      # 参数区间与图谱知识上下文
├── apps/
│   ├── web/                      # App 1：Web 神秘工坊
│   │   ├── src/                  # Vue 3 前端
│   │   ├── server/               # Express API 与单端口托管
│   │   ├── index.html
│   │   └── vite.config.js
│   └── knowledge-cli/            # App 2：命令行知识探针
│       ├── index.mjs
│       └── README.md
├── docs/media/                   # 演示截图
├── .kiro/                        # Kiro specs / steering / hooks / MCP / powers
└── package.json                  # 项目配置
```

## 🔌 API 文档

### 端点列表

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/api/health` | 健康检查 |
| GET | `/api/graph/build` | 构建图谱 |
| GET | `/api/graph/stats` | 获取图谱统计 |
| GET | `/api/knowledge/query` | 知识查询 |
| GET | `/api/graph/nodes` | 搜索节点 |
| GET | `/api/graph/neighbors` | 查询邻居 |
| GET | `/api/process/list` | 工序列表 |
| GET | `/api/process/detail` | 工序详情 |

### 查询参数

**知识查询**
- `q` - 关键词
- `procs` - 工序列表（逗号分隔）
- `domain` - 知识域（默认 process）
- `limit` - 返回数量（默认 8）

**节点搜索**
- `q` - 关键词
- `limit` - 返回数量（默认 20）

## 📊 数据源

### 工艺参数表

`boss_process.param_knowledge`

| 字段 | 类型 | 描述 |
|------|------|------|
| proc_name | VARCHAR | 工序名称 |
| param | VARCHAR | 参数名称 |
| unit | VARCHAR | 单位 |
| material_group | VARCHAR | 材料分组 |
| samples | INT | 样本数 |
| min_v | FLOAT | 最小值 |
| p25 | FLOAT | 下四分位 |
| median_v | FLOAT | 中位数 |
| p75 | FLOAT | 上四分位 |
| max_v | FLOAT | 最大值 |
| mean_v | FLOAT | 平均值 |
| op_kinds | VARCHAR | 操作种类 |

### 知识图谱表

`boss_graph.graph_nodes`

| 字段 | 类型 | 描述 |
|------|------|------|
| node_id | VARCHAR | 节点 ID |
| kind | VARCHAR | 节点类型 |
| label | VARCHAR | 节点标签 |
| props_json | JSON | 属性 |

## 🎯 使用场景

### 1. 工艺参数查询

```
查询关键词: "直径"
工序: "车削"
材料: "45钢"
```

返回: 车削工艺中直径参数的历史区间，包含样本数、材料分组等信息

### 2. 工艺关系探索

```
节点: "车削"
查看: 相关参数、步骤、设备
```

返回: 车削工序的所有相关知识节点和关系

### 3. 新员工培训

- 快速了解工艺知识
- 查看参数最佳实践
- 了解工序间关系

## 🛠️ 技术栈

### 前端
- Vue 3 + Composition API
- Vue Router
- Pinia
- D3.js (力导向图)
- Tailwind CSS

### 后端
- Node.js
- Express
- PostgreSQL (可选)

### 构建工具
- Vite
- ESLint

## 📝 开发计划

### 已完成
- ✅ 项目脚手架
- ✅ 基础框架
- ✅ 图谱可视化
- ✅ 工具问答界面
- ✅ 万圣节主题

### 待实现
- 🔲 真实数据库连接
- 🔲 完整的 D3 功能
- 🔲 工厂模式巫师对话
- 🔲 知识导出功能
- 🔲 多语言支持

## 🎓 学习资源

- [Vue 3 官方文档](https://cn.vuejs.org/)
- [D3.js 手册](https://observablehq.com/@d3/learn-d3)
- [Pinia 文档](https://pinia.vuejs.org/)

## 📄 许可证

MIT License

## 👥 团队

Kiro Crew

## 🙏 致谢

- BossAgents 项目提供的工艺知识图谱技术
- Kiroween 2026 黑客松主办方 AWS
- 所有贡献者

---

**🎃 祝你使用愉快！**

如果有问题或建议，欢迎反馈！
