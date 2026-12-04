/**
 * graph-rag.js -- 工艺知识图谱 + 图遍历/关键词检索引擎
 * 数据源：BossAgents 本地 PostgreSQL（boss_graph.graph_nodes / graph_edges）
 * 与 BossAgents 的 process-graph-rag.js 同源，但直接读已落库的图谱，
 * 不再依赖 public.sccapp_* 镜像表。
 */

import pg from 'pg'
import fs from 'fs'

const { Pool } = pg
const _em = (e) => String(e?.message || e || '').slice(0, 500)

const _graph = { nodes: new Map(), edges: new Map(), built: false, building: null, source: null, error: null }
let _pool = null

// dotenv 在 server/index.js 模块体中才加载，所以连接池必须惰性创建
function getPool() {
  if (!_pool) {
    _pool = new Pool({
      host: process.env.PGHOST || '127.0.0.1',
      port: parseInt(process.env.PGPORT || '5432', 10),
      database: process.env.PGDATABASE || 'scplm',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      max: parseInt(process.env.PG_BOSS_POOL_MAX || '4', 10),
      idleTimeoutMillis: 30000,
    })
  }
  return _pool
}

function parseProps(v) {
  if (!v) return {}
  if (typeof v === 'object') return v
  try { return JSON.parse(v) || {} } catch { return {} }
}

/** 从 BossAgents PG 的 boss_graph 加载全量图谱 */
async function buildGraph() {
  if (_graph.built) return _graph
  if (_graph.building) return _graph.building

  console.log('[SageGraph] 从 BossAgents PG 加载工艺知识图谱...')
  _graph.building = (async () => {
    try {
      const pool = getPool()
      const t0 = Date.now()
      const [nodeRes, edgeRes] = await Promise.all([
        pool.query(`
          SELECT node_id, kind, label, props_json
          FROM boss_graph.graph_nodes
          ORDER BY node_id
          LIMIT 50000
        `),
        pool.query(`
          SELECT src, dst, rel, weight, props_json
          FROM boss_graph.graph_edges
          ORDER BY src, dst
          LIMIT 200000
        `),
      ])

      const nodes = new Map()
      for (const r of nodeRes.rows) {
        const id = String(r.node_id)
        nodes.set(id, {
          id,
          type: r.kind || 'unknown',
          name: r.label || id,
          label: r.label || id,
          props: parseProps(r.props_json),
        })
      }

      const edges = new Map()
      let edgeCount = 0
      for (const r of edgeRes.rows) {
        const src = String(r.src)
        const dst = String(r.dst)
        if (!nodes.has(dst)) {
          nodes.set(dst, { id: dst, type: 'unknown', name: dst, label: dst, props: {} })
        }
        if (!edges.has(src)) edges.set(src, [])
        edges.get(src).push({
          to: dst,
          type: r.rel || 'related',
          weight: Number(r.weight) || 1,
          props: parseProps(r.props_json),
        })
        edgeCount += 1
      }

      _graph.nodes = nodes
      _graph.edges = edges
      _graph.built = true
      _graph.source = 'boss_graph (BossAgents PostgreSQL)'
      _graph.error = null
      console.log(`[SageGraph] 图谱加载完成: ${nodes.size} 节点, ${edgeCount} 边, ${Date.now() - t0}ms`)
    } catch (e) {
      _graph.error = _em(e)
      console.warn('[SageGraph] PG 不可用，切换到离线快照:', _graph.error)
      try {
        const snap = JSON.parse(fs.readFileSync(new URL('./snapshot.json', import.meta.url), 'utf8'))
        const nodes = new Map()
        for (const n of snap.graph.nodes) {
          nodes.set(n.id, { id: n.id, type: n.type, name: n.label, label: n.label, props: n.props || {} })
        }
        const edges = new Map()
        for (const e of snap.graph.edges) {
          if (!edges.has(e.source)) edges.set(e.source, [])
          edges.get(e.source).push({
            to: e.target,
            type: e.type,
            weight: e.weight || 1,
            props: { value: e.value },
          })
        }
        _graph.nodes = nodes
        _graph.edges = edges
        _graph.built = true
        _graph.source = `offline snapshot (captured ${snap.generatedAt})`
        _graph.error = null
        console.log(`[SageGraph] 离线快照加载完成: ${nodes.size} 节点`)
      } catch (e2) {
        console.error('[SageGraph] 离线快照也不可用:', _em(e2))
      }
    } finally {
      _graph.building = null
    }
    return _graph
  })()

  return _graph.building
}

async function ensureGraph() {
  if (!_graph.built) await buildGraph()
  return _graph
}

async function queryNodesByKeyword(keyword, limit = 20) {
  const graph = await ensureGraph()
  const lower = String(keyword || '').toLowerCase()
  const results = []
  for (const node of graph.nodes.values()) {
    if (String(node.label).toLowerCase().includes(lower) || String(node.id).toLowerCase().includes(lower)) {
      results.push(node)
      if (results.length >= limit) break
    }
  }
  return results
}

async function queryNeighbors(nodeId, limit = 50) {
  const graph = await ensureGraph()
  const neighbors = []
  for (const edge of (graph.edges.get(nodeId) || []).slice(0, limit)) {
    const target = graph.nodes.get(edge.to)
    if (target) {
      neighbors.push({ ...target, relation: edge.type, weight: edge.weight, props: edge.props })
    }
  }
  return neighbors
}

async function findPath(srcId, dstId, maxDepth = 3) {
  const graph = await ensureGraph()
  const visited = new Set([srcId])
  const queue = [{ node: srcId, path: [srcId] }]
  while (queue.length) {
    const { node, path } = queue.shift()
    if (node === dstId) return path
    if (path.length >= maxDepth) continue
    for (const edge of graph.edges.get(node) || []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to)
        queue.push({ node: edge.to, path: [...path, edge.to] })
      }
    }
  }
  return null
}

/**
 * 取用于前端展示的子图：默认从连接度最高的产品出发，
 * 沿 product -> process -> param 边做 BFS，避免把上万节点塞进 D3。
 */
async function getGraphSubgraph(limit = 120, seedId = null) {
  const graph = await ensureGraph()
  const maxNodes = Math.min(Math.max(parseInt(limit, 10) || 120, 20), 300)

  let seed = seedId && graph.nodes.has(seedId) ? seedId : null
  if (!seed) {
    let bestCount = 0
    for (const [id, list] of graph.edges) {
      if (id.startsWith('product:') && list.length > bestCount) {
        seed = id
        bestCount = list.length
      }
    }
    seed = seed || graph.nodes.keys().next().value
  }

  const chosen = new Set([seed])
  const queue = [seed]
  while (queue.length && chosen.size < maxNodes) {
    const id = queue.shift()
    for (const edge of graph.edges.get(id) || []) {
      if (!chosen.has(edge.to)) {
        chosen.add(edge.to)
        queue.push(edge.to)
      }
      if (chosen.size >= maxNodes) break
    }
  }

  const nodes = []
  for (const id of chosen) {
    const n = graph.nodes.get(id)
    nodes.push({ id: n.id, type: n.type, label: n.label, props: n.props || {} })
  }

  const edges = []
  for (const src of chosen) {
    for (const e of graph.edges.get(src) || []) {
      if (!chosen.has(e.to)) continue
      edges.push({
        source: src,
        target: e.to,
        type: e.type,
        weight: e.weight,
        value: e.props?.value ?? null,
      })
    }
  }

  return {
    nodes,
    edges,
    seed,
    sampleNodes: nodes.length,
    sampleEdges: edges.length,
    totalNodes: graph.nodes.size,
    totalEdges: [...graph.edges.values()].reduce((s, l) => s + l.length, 0),
    source: graph.source,
  }
}

async function getGraphStats() {
  const graph = await ensureGraph()
  const nodeTypes = {}
  for (const node of graph.nodes.values()) {
    nodeTypes[node.type] = (nodeTypes[node.type] || 0) + 1
  }
  let totalEdges = 0
  for (const list of graph.edges.values()) totalEdges += list.length

  return {
    totalNodes: graph.nodes.size,
    totalEdges,
    nodeTypes,
    built: graph.built,
    building: graph.building !== null,
    source: graph.source,
    error: graph.error,
  }
}

export {
  buildGraph,
  queryNodesByKeyword,
  queryNeighbors,
  findPath,
  getGraphSubgraph,
  getGraphStats,
  _graph,
}
