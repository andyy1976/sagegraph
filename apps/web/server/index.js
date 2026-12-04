import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

import * as apiRoutes from './routes/api.js';

// 加载环境变量（使用当前工作目录的上一级）
const envPath = path.join(process.cwd(), '.env');
console.log('[SageGraph] 加载环境变量:', envPath);
const envResult = dotenv.config({ path: envPath });
console.log('[SageGraph] dotenv config result:', envResult);
console.log('[SageGraph] 环境变量 PGHOST:', process.env.PGHOST);
console.log('[SageGraph] 环境变量 PGPASSWORD:', process.env.PGPASSWORD ? '***' + process.env.PGPASSWORD.slice(-4) : 'NULL');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务：生产构建产物优先，public 作为补充
const ROOT_DIR = process.cwd();
app.use(express.static(path.join(ROOT_DIR, 'dist')));
app.use(express.static(path.join(ROOT_DIR, 'public')));

// API 路由
console.log('[SageGraph] 注册路由:');
console.log('  GET  /api/health');
app.get('/api/health', apiRoutes.handleHealth);
console.log('  GET  /api/graph/build');
app.get('/api/graph/build', apiRoutes.handleGraphBuild);
console.log('  GET  /api/graph/stats');
app.get('/api/graph/stats', apiRoutes.handleGraphStats);
console.log('  GET  /api/graph/data');
app.get('/api/graph/data', apiRoutes.handleGraphData);
console.log('  GET  /api/knowledge/query');
app.get('/api/knowledge/query', apiRoutes.handleKnowledgeQuery);
console.log('  GET  /api/graph/nodes');
app.get('/api/graph/nodes', apiRoutes.handleNodesSearch);
console.log('  GET  /api/graph/neighbors');
app.get('/api/graph/neighbors', apiRoutes.handleNeighbors);
console.log('  GET  /api/process/list');
app.get('/api/process/list', apiRoutes.handleProcessList);
console.log('  GET  /api/process/detail');
app.get('/api/process/detail', apiRoutes.handleProcessDetail);

// 根路径返回前端（生产用 dist，开发时回落到源码 index.html）
app.get('/', (req, res) => {
  const built = path.join(ROOT_DIR, 'dist', 'index.html');
  const source = path.join(ROOT_DIR, 'apps', 'web', 'index.html');
  res.sendFile(fs.existsSync(built) ? built : source);
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    error: 'Not Found'
  });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('[SageGraph] Server Error:', err);
  res.status(500).json({
    ok: false,
    error: err.message || 'Internal Server Error'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`[SageGraph] 服务启动: http://localhost:${PORT}`);
  console.log(`[SageGraph] 环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[SageGraph] 数据库: ${process.env.PGDATABASE || 'scplm'}`);
});

export default app;
