/**
 * SageGraph API Routes
 * 简化版 API 路由
 */

import { buildGraph, queryNodesByKeyword, queryNeighbors, getGraphStats } from '../core/graph-rag.js';
import { knowledgeContext, formatForPrompt } from '../core/knowledge-context.js';

// 缓存构建状态
let _graphBuilding = false;

/**
 * GET /api/health - 健康检查
 */
export async function handleHealth(req, res) {
  res.json({
    ok: true,
    name: 'SageGraph',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    graph: {
      built: _graphBuilding ? 'building' : 'not_started'
    }
  });
}

/**
 * GET /api/graph/build - 构建图谱
 */
export async function handleGraphBuild(req, res) {
  try {
    _graphBuilding = true;
    
    const startTime = Date.now();
    await buildGraph();
    
    res.json({
      ok: true,
      elapsed: Date.now() - startTime,
      stats: await getGraphStats()
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  } finally {
    _graphBuilding = false;
  }
}

/**
 * GET /api/graph/stats - 获取图谱统计
 */
export async function handleGraphStats(req, res) {
  try {
    const stats = await getGraphStats();
    res.json({
      ok: true,
      data: stats
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}

/**
 * GET /api/knowledge/query - 知识查询
 * Query params:
 *   - q: 关键词
 *   - procs: 工序列表（逗号分隔）
 *   - domain: 知识域（默认 process）
 *   - limit: 返回数量（默认 8）
 */
export async function handleKnowledgeQuery(req, res) {
  try {
    const { q, procs, domain, limit } = req.query;
    
    const opts = {
      keywords: q ? [q] : [],
      procs: procs ? procs.split(',').map(p => p.trim()) : [],
      domain: domain || 'process',
      limit: parseInt(limit) || 8
    };
    
    const kc = await knowledgeContext(opts);
    
    res.json({
      ok: true,
      data: kc,
      formatted: formatForPrompt(kc)
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}

/**
 * GET /api/graph/nodes - 搜索节点
 * Query params:
 *   - q: 关键词
 *   - limit: 返回数量（默认 20）
 */
export async function handleNodesSearch(req, res) {
  try {
    const { q, limit } = req.query;
    
    if (!q) {
      return res.json({
        ok: true,
        data: []
      });
    }
    
    const nodes = await queryNodesByKeyword(q, parseInt(limit) || 20);
    
    res.json({
      ok: true,
      data: nodes,
      count: nodes.length
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}

/**
 * GET /api/graph/neighbors - 查询邻居节点
 * Query params:
 *   - id: 节点 ID
 *   - limit: 返回数量（默认 50）
 */
export async function handleNeighbors(req, res) {
  try {
    const { id, limit } = req.query;
    
    if (!id) {
      return res.status(400).json({
        ok: false,
        error: '参数 id 是必填的'
      });
    }
    
    const neighbors = await queryNeighbors(id, parseInt(limit) || 50);
    
    res.json({
      ok: true,
      data: neighbors,
      count: neighbors.length
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}

/**
 * GET /api/process/list - 获取工序列表
 */
export async function handleProcessList(req, res) {
  try {
    const { limit } = req.query;
    
    // 简化：从图谱中提取所有工序节点
    const { buildGraph, _graph } = await import('../core/graph-rag.js');
    await buildGraph();
    
    const processes = [];
    for (const [id, node] of _graph.nodes) {
      if (node.type === 'process') {
        processes.push({
          id,
          name: node.name,
          label: node.label,
          type: node.type
        });
      }
    }
    
    processes.sort((a, b) => a.name.localeCompare(b.name));
    
    res.json({
      ok: true,
      data: processes.slice(0, parseInt(limit) || 100),
      count: processes.length
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}

/**
 * GET /api/process/detail - 获取工序详情
 * Query params:
 *   - name: 工序名称
 */
export async function handleProcessDetail(req, res) {
  try {
    const { name } = req.query;
    
    if (!name) {
      return res.status(400).json({
        ok: false,
        error: '参数 name 是必填的'
      });
    }
    
    const { buildGraph, _graph } = await import('../core/graph-rag.js');
    await buildGraph();
    
    // 查找工序节点
    let procNode = null;
    for (const [id, node] of _graph.nodes) {
      if (node.type === 'process' && (node.name === name || node.label === name)) {
        procNode = node;
        break;
      }
    }
    
    if (!procNode) {
      return res.status(404).json({
        ok: false,
        error: `找不到工序: ${name}`
      });
    }
    
    // 获取工序的邻居（参数、步骤等）
    const neighbors = await queryNeighbors(procNode.id, 100);
    
    res.json({
      ok: true,
      data: {
        ...procNode,
        neighbors
      }
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message
    });
  }
}
