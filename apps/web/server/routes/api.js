/**
 * SageGraph API Routes
 * 简化版 API 路由
 */

import { buildGraph, queryNodesByKeyword, queryNeighbors, getGraphStats, getGraphSubgraph } from '../../../../core/graph-rag.js';
import { knowledgeContext, getProcessOptions, formatForPrompt } from '../../../../core/knowledge-context.js';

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
 * GET /api/graph/data - 获取用于前端展示的子图
 * Query params:
 *   - limit: 最多展示节点数（默认 120，上限 300）
 *   - seed:  可选起始节点 ID（默认取连接度最高的产品节点）
 */
export async function handleGraphData(req, res) {
  try {
    const { limit, seed } = req.query;
    const data = await getGraphSubgraph(parseInt(limit, 10) || 120, seed || null);
    res.json({ ok: true, data });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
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
    const processes = await getProcessOptions(parseInt(limit, 10) || 200);
    res.json({
      ok: true,
      data: processes,
      count: processes.length,
      source: 'boss_process.kb_plm_param_instance'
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
    
    const { buildGraph, _graph } = await import('../../../../core/graph-rag.js');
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
