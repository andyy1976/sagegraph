/**
 * SageGraph 公开 Demo 服务（零外部依赖）
 * Node 内置 http 同时托管前端 dist 与 /api；数据来自真实数据快照，
 * 评审无需访问本地 PostgreSQL 或 BossAgents 服务。
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(ROOT, 'dist')
const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'snapshot.json'), 'utf8'))

const nodeMap = new Map()
for (const n of snap.graph.nodes) {
  nodeMap.set(n.id, { id: n.id, type: n.type, name: n.label, label: n.label, props: n.props || {} })
}
const edgeMap = new Map()
for (const e of snap.graph.edges) {
  if (!edgeMap.has(e.source)) edgeMap.set(e.source, [])
  edgeMap.get(e.source).push({ to: e.target, type: e.type, weight: e.weight || 1, props: { value: e.value } })
}

function subgraph(limit, seed) {
  const max = Math.min(Math.max(parseInt(limit, 10) || 140, 20), 300)
  const start = seed && nodeMap.has(seed)
    ? seed
    : [...edgeMap.entries()].sort((a, b) => b[1].length - a[1].length)[0]?.[0]
  const chosen = new Set([start])
  const queue = [start]
  while (queue.length && chosen.size < max) {
    const id = queue.shift()
    for (const e of edgeMap.get(id) || []) {
      if (!chosen.has(e.to)) { chosen.add(e.to); queue.push(e.to) }
      if (chosen.size >= max) break
    }
  }
  const nodes = [...chosen].map((id) => nodeMap.get(id)).filter(Boolean)
  const edges = []
  for (const src of chosen) {
    for (const e of edgeMap.get(src) || []) {
      if (chosen.has(e.to)) {
        edges.push({ source: src, target: e.to, type: e.type, weight: e.weight, value: e.props?.value ?? null })
      }
    }
  }
  return {
    nodes, edges, seed: start,
    sampleNodes: nodes.length, sampleEdges: edges.length,
    totalNodes: snap.stats.totalNodes, totalEdges: snap.stats.totalEdges,
    source: `real-data snapshot (captured ${snap.generatedAt})`,
  }
}

function knowledge(keywords, procs, limit) {
  const notes = []
  const graphRefs = []
  for (const [key, value] of Object.entries(snap.knowledge || {})) {
    const hitKeyword = keywords.some((k) => key.includes(k) || k.includes(key))
    const hitProc = (value.knowledgeNotes || []).some((n) => procs.includes(n.proc))
    if (hitKeyword || hitProc || (!keywords.length && !procs.length && key === '淬火')) {
      notes.push(...(value.knowledgeNotes || []))
    }
  }
  for (const n of snap.graph.nodes) {
    if (!keywords.length || keywords.some((k) => String(n.label).includes(k) || String(n.id).includes(k))) {
      graphRefs.push({ node_id: n.id, kind: n.type, label: n.label, props: n.props || {} })
    }
  }
  return {
    knowledgeNotes: notes.slice(0, limit),
    graphRefs: graphRefs.slice(0, Math.min(limit * 3, 30)),
    source: ['offline snapshot · boss_process', 'offline snapshot · boss_graph'],
    errors: [],
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

function sendFile(res, file) {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html')
  }
  const ext = path.extname(file).toLowerCase()
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
}

function handleApi(url, res) {
  const p = url.pathname
  const q = url.searchParams
  if (p === '/api/health') return sendJson(res, 200, { ok: true, name: 'SageGraph', version: '1.0.0', demo: true, graph: { built: true } })
  if (p === '/api/graph/stats') return sendJson(res, 200, { ok: true, data: { ...snap.stats, built: true, source: `real-data snapshot (${snap.generatedAt})` } })
  if (p === '/api/graph/build') return sendJson(res, 200, { ok: true, elapsed: 0, stats: { ...snap.stats, built: true } })
  if (p === '/api/graph/data') return sendJson(res, 200, { ok: true, data: subgraph(q.get('limit'), q.get('seed')) })
  if (p === '/api/graph/nodes') {
    const keyword = (q.get('q') || '').toLowerCase()
    const data = [...nodeMap.values()].filter((n) => n.label.toLowerCase().includes(keyword) || n.id.toLowerCase().includes(keyword)).slice(0, parseInt(q.get('limit'), 10) || 20)
    return sendJson(res, 200, { ok: true, data, count: data.length })
  }
  if (p === '/api/graph/neighbors') {
    const data = (edgeMap.get(q.get('id')) || []).slice(0, parseInt(q.get('limit'), 10) || 50)
      .map((e) => ({ ...nodeMap.get(e.to), relation: e.type, props: e.props })).filter(Boolean)
    return sendJson(res, 200, { ok: true, data, count: data.length })
  }
  if (p === '/api/process/list') {
    const limit = parseInt(q.get('limit'), 10) || 200
    return sendJson(res, 200, { ok: true, data: (snap.processes || []).slice(0, limit), count: Math.min(limit, (snap.processes || []).length), source: 'offline snapshot' })
  }
  if (p === '/api/process/detail') {
    const name = q.get('name')
    const node = [...nodeMap.values()].find((n) => n.type === 'process' && (n.name === name || n.label === name))
    if (!node) return sendJson(res, 404, { ok: false, error: `找不到工序: ${name}` })
    const neighbors = (edgeMap.get(node.id) || []).map((e) => ({ ...nodeMap.get(e.to), relation: e.type })).filter(Boolean)
    return sendJson(res, 200, { ok: true, data: { ...node, neighbors } })
  }
  if (p === '/api/knowledge/query') {
    const keywords = q.get('q') ? [q.get('q')] : []
    const procs = q.get('procs') ? q.get('procs').split(',').filter(Boolean) : []
    return sendJson(res, 200, { ok: true, data: knowledge(keywords, procs, parseInt(q.get('limit'), 10) || 8) })
  }
  return sendJson(res, 404, { ok: false, error: 'Not Found' })
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost')
  if (url.pathname.startsWith('/api/')) return handleApi(url, res)
  let pathname
  try { pathname = decodeURIComponent(url.pathname) } catch { pathname = '/' }
  const filePath = path.join(DIST, pathname)
  if (filePath.startsWith(DIST) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    return sendFile(res, filePath)
  }
  return sendFile(res, path.join(DIST, 'index.html'))
})

const PORT = parseInt(process.env.PORT, 10) || 3000
server.listen(PORT, '0.0.0.0', () => console.log(`[SageGraph Demo] http://0.0.0.0:${PORT}`))
