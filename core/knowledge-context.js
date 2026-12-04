/**
 * 统一知识上下文服务（SageGraph 独立版）
 * 真实数据源：BossAgents PostgreSQL
 *   - boss_process.kb_plm_param_instance 工艺参数区间
 *   - boss_graph.graph_nodes            图谱节点引用
 */

import pg from 'pg'
import fs from 'fs'

const { Pool } = pg
const _em = (e) => String(e?.message || e || '').slice(0, 500)
const _s = (v, n) => String(v == null ? '' : v).slice(0, n || 60)

let _pool = null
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

let _snapshot = null
function getSnapshot() {
  if (!_snapshot) {
    _snapshot = JSON.parse(fs.readFileSync(new URL('./snapshot.json', import.meta.url), 'utf8'))
  }
  return _snapshot
}

/**
 * 主入口：取任务相关知识上下文
 * @param {object} opts
 * @param {string[]} [opts.keywords] 关键词（proc_name / param 模糊匹配）
 * @param {string[]} [opts.procs]    工序名精确匹配
 * @param {number}   [opts.limit=8]  每类最多返回条数
 */
async function knowledgeContext(opts = {}) {
  const notes = []
  const graphRefs = []
  const sources = []
  const errors = []
  const limit = Math.min(parseInt(opts.limit, 10) || 8, 20)
  const procs = (Array.isArray(opts.procs) ? opts.procs : []).filter(Boolean)
  const keywords = (Array.isArray(opts.keywords) ? opts.keywords : []).filter(Boolean)
  const patterns = keywords.map((k) => `%${k}%`)

  // ── ① 参数区间：boss_process.kb_plm_param_instance ──
  try {
    const conditions = []
    const params = []
    if (procs.length) {
      params.push(procs)
      conditions.push(`proc_name = ANY($${params.length})`)
    }
    if (patterns.length) {
      params.push(patterns)
      conditions.push(`(proc_name ILIKE ANY($${params.length}) OR param ILIKE ANY($${params.length}))`)
    }
    const sql = `
      SELECT proc_name, param,
             MAX(unit) AS unit,
             COUNT(*)::int AS samples,
             MIN(min_val) AS min,
             ROUND(PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY center)::numeric, 3) AS p25,
             ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY center)::numeric, 3) AS median,
             ROUND(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY center)::numeric, 3) AS p75,
             MAX(max_val) AS max,
             MAX(material_group) AS material_group,
             MAX(op_kind) AS op_kinds
      FROM boss_process.kb_plm_param_instance
      WHERE min_val IS NOT NULL AND center IS NOT NULL AND max_val IS NOT NULL
        ${conditions.length ? 'AND ' + conditions.join(' AND ') : ''}
      GROUP BY proc_name, param
      ORDER BY samples DESC, proc_name
      LIMIT $${params.length + 1}
    `
    params.push(limit)
    const res = await getPool().query(sql, params)

    const byProc = new Map()
    for (const r of res.rows) {
      const proc = _s(r.proc_name, 80) || '未知工序'
      if (!byProc.has(proc)) byProc.set(proc, { kind: 'process', proc, historyParams: [] })
      byProc.get(proc).historyParams.push({
        param: _s(r.param, 60),
        unit: r.unit || '',
        samples: Number(r.samples) || 0,
        min: Number(r.min),
        p25: Number(r.p25),
        median: Number(r.median),
        p75: Number(r.p75),
        max: Number(r.max),
        material_group: _s(r.material_group, 60),
        op_kinds: _s(r.op_kinds, 60),
      })
    }
    notes.push(...byProc.values())
    if (res.rows.length) sources.push('boss_process.kb_plm_param_instance')
  } catch (e) {
    console.warn('[SageGraph] PG 参数查询失败，改用离线快照:', _em(e))
    try {
      const snap = getSnapshot()
      const fromSnap = []
      for (const [key, value] of Object.entries(snap.knowledge || {})) {
        const hitKeyword = keywords.some((k) => key.includes(k) || k.includes(key))
        const hitProc = (value.knowledgeNotes || []).some((n) => procs.includes(n.proc))
        if (hitKeyword || hitProc || (!keywords.length && !procs.length && key === '淬火')) {
          fromSnap.push(...(value.knowledgeNotes || []))
        }
      }
      if (fromSnap.length) {
        notes.push(...fromSnap.slice(0, limit))
        sources.push('offline snapshot · boss_process')
      }
    } catch (e2) {
      errors.push('参数区间查询失败: ' + _em(e2))
    }
  }

  // ── ② 图谱引用：boss_graph.graph_nodes ──
  try {
    const conditions = []
    const params = []
    if (patterns.length) {
      params.push(patterns)
      conditions.push(`(label ILIKE ANY($${params.length}) OR node_id ILIKE ANY($${params.length}))`)
    }
    if (procs.length) {
      params.push(procs.map((p) => 'proc:' + p).concat(procs))
      conditions.push(`(node_id = ANY($${params.length}) OR label = ANY($${params.length}))`)
    }
    const sql = `
      SELECT node_id, kind, label, props_json
      FROM boss_graph.graph_nodes
      ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
      ORDER BY kind, label
      LIMIT $${params.length + 1}
    `
    params.push(Math.min(limit * 3, 30))
    const res = await getPool().query(sql, params)
    for (const r of res.rows) {
      graphRefs.push({
        node_id: r.node_id,
        kind: r.kind,
        label: _s(r.label, 80),
        props: parseProps(r.props_json),
      })
    }
    if (res.rows.length) sources.push('boss_graph.graph_nodes')
  } catch (e) {
    console.warn('[SageGraph] PG 图谱引用查询失败，改用离线快照:', _em(e))
    try {
      const snap = getSnapshot()
      const nodes = snap.graph?.nodes || []
      const matched = nodes.filter((n) =>
        !keywords.length || keywords.some((k) => String(n.label).includes(k) || String(n.id).includes(k))
      )
      for (const n of matched.slice(0, Math.min(limit * 3, 30))) {
        graphRefs.push({ node_id: n.id, kind: n.type, label: n.label, props: n.props || {} })
      }
      if (graphRefs.length) sources.push('offline snapshot · boss_graph')
    } catch (e2) {
      errors.push('图谱引用查询失败: ' + _em(e2))
    }
  }

  return { knowledgeNotes: notes, graphRefs, source: sources, errors }
}

/** 工序下拉选项：来自真实参数表的工序名，按数据量排序 */
async function getProcessOptions(limit = 200) {
  try {
    const res = await getPool().query(`
      SELECT proc_name, COUNT(*)::int AS samples
      FROM boss_process.kb_plm_param_instance
      WHERE proc_name IS NOT NULL AND proc_name != ''
      GROUP BY proc_name
      ORDER BY samples DESC, proc_name
      LIMIT $1
    `, [Math.min(parseInt(limit, 10) || 200, 500)])
    return res.rows.map((r) => ({
      id: 'proc:' + r.proc_name,
      name: r.proc_name,
      label: r.proc_name,
      samples: r.samples,
      type: 'process',
    }))
  } catch (e) {
    console.warn('[SageGraph] PG 工序列表失败，改用离线快照:', _em(e))
    return (getSnapshot().processes || []).slice(0, limit)
  }
}

/** 安全 JSON 解析 */
function _safeParse(json) {
  try { return JSON.parse(json) || {} } catch { return {} }
}

/** 为 LLM prompt 生成知识段落文本 */
function formatForPrompt(kc) {
  if (!kc || !kc.knowledgeNotes || !kc.knowledgeNotes.length) return ''

  const parts = kc.knowledgeNotes.map((k) => {
    const head = k.proc ? `工序「${k.proc}」历史参数区间` : `知识条目（${k.kind || '未知'}）`
    const items = (k.historyParams || []).map((p) =>
      `  - ${p.param}${p.unit ? '(' + p.unit + ')' : ''}: ${p.min}~${p.p25}~${p.median}~${p.p75}~${p.max}（样本 n=${p.samples}${p.material_group ? '，材料 ' + p.material_group : ''}）—— 以 p25~p75 为可信区间，注意极端值`
    ).join('\n')
    return `${head}:\n${items}`
  })

  const refs = (kc.graphRefs || []).slice(0, 8).map((g) => `- [${g.kind}] ${g.label}`).join('\n')
  const tip = '\n（口径说明：区间来自 BossAgents 工艺参数实例表；p25/中位数/p75 由中心值分位数计算，min/max 为历史极值。）'
  return parts.join('\n') + (refs ? '\n\n相关知识节点:\n' + refs : '') + tip
}

export {
  knowledgeContext,
  getProcessOptions,
  formatForPrompt,
  _safeParse,
}
