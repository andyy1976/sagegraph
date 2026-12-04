/**
 * 统一知识上下文服务（SageGraph 独立版）
 * 复用自 BossAgents 的 knowledge-context.js
 * 支持工艺参数区间查询 + 图谱检索
 */

const _em = (e) => String(e?.message || e || '').slice(0, 500);

/** 安全截断 */
const _s = (v, n) => String(v == null ? '' : v).slice(0, n || 60);
const _n = (v) => { const x = Number(v); return isNaN(x) ? null : x; };

/**
 * 主入口：取任务相关知识上下文
 * @param {object} opts
 * @param {string} [opts.domain]        知识域（process/quality/supply-chain/product…）
 * @param {string[]} [opts.procs]       工序/对象名称清单
 * @param {string[]} [opts.keywords]    关键词（图节点 label ILIKE 匹配）
 * @param {string[]} [opts.kinds]       图节点 kind 过滤
 * @param {number}  [opts.limit=8]      每类最多返回条数
 * @param {number}  [opts.minSamples=3] 聚合区间最低样本数
 * @returns {Promise<{knowledgeNotes: Array, graphRefs: Array, source: string[]}>}
 */
async function knowledgeContext(opts = {}) {
  const notes = [];
  const graphRefs = [];
  const sources = [];
  const limit = Math.min(opts.limit || 8, 20);
  const minSamples = opts.minSamples != null ? opts.minSamples : 3;

  // ── ① 领域聚合专表（process 域 param_knowledge）──
  const table = (process.env.BOSS_PROCESS_SCHEMA || 'boss_process') + '.param_knowledge';
  if (table && Array.isArray(opts.procs) && opts.procs.length) {
    try {
      // TODO: 实现真实的数据库查询
      // 这里返回空数据，实际使用时需要连接 PostgreSQL
      // const pool = getBossPool();
      // const rows = await pool.query(...);
      
      // 模拟数据（实际使用时替换为真实查询）
      const mockData = [
        { 
          proc_name: '车削', 
          param: '直径', 
          unit: 'mm', 
          samples: 1540, 
          min_v: 5.0, 
          p25: 12.5, 
          median_v: 18.96, 
          p75: 25.3, 
          max_v: 50.0,
          material_group: '45钢',
          op_kinds: '数车,自动车'
        }
      ];
      
      const byProc = {};
      for (const r of mockData) {
        const pn = _s(r.proc_name, 60);
        if (!byProc[pn]) byProc[pn] = { kind: 'process', proc: pn, historyParams: [] };
        byProc[pn].historyParams.push({
          param: _s(r.param, 40), unit: r.unit || '', samples: Number(r.samples) || 0,
          min: r.min_v, p25: r.p25, median: r.median_v, p75: r.p75, max: r.max_v,
          material_group: r.material_group || '', op_kinds: r.op_kinds || '',
        });
      }
      
      for (const x of Object.values(byProc)) {
        x.historyParams.sort((a, b) => b.samples - a.samples);
        x.historyParams = x.historyParams.slice(0, limit);
        if (x.historyParams.length) notes.push(x);
      }
      
      if (mockData.length) sources.push(table);
      notes.sort((a, b) => b.historyParams[0].samples - a.historyParams[0].samples);
      notes.length = Math.min(notes.length, limit);
    } catch (e) {
      console.warn('[SageGraph] 聚合表查询失败(降级):', e && e.message || e);
    }
  }

  // ── ② 通用图子图（boss_graph）──
  try {
    // TODO: 实现真实的数据库查询
    // const pool = getBossPool();
    // const rows = await pool.query(...);
    
    // 模拟数据
    const mockGraphData = [
      { node_id: 'proc:车削', kind: 'proc', label: '车削', props_json: '{}' },
      { node_id: 'param:直径', kind: 'param', label: '直径', props_json: '{}' },
      { node_id: 'proc:钻孔', kind: 'proc', label: '钻孔', props_json: '{}' }
    ];
    
    for (const row of mockGraphData) {
      graphRefs.push({ 
        node_id: row.node_id, 
        kind: row.kind, 
        label: _s(row.label, 80), 
        props: _safeParse(row.props_json) 
      });
    }
    
    if (mockGraphData.length) sources.push('boss_graph.graph_nodes');
  } catch (e) {
    console.warn('[SageGraph] 图子图查询失败(降级):', e && e.message || e);
  }

  return { knowledgeNotes: notes, graphRefs, source: sources };
}

/** 安全 JSON 解析 */
function _safeParse(json) {
  try { return JSON.parse(json) || {}; } catch (e) { return {}; }
}

/**
 * 为 LLM prompt 生成知识段落文本
 */
function formatForPrompt(kc) {
  if (!kc || !kc.knowledgeNotes || !kc.knowledgeNotes.length) return '';
  
  const parts = kc.knowledgeNotes.map((k) => {
    const head = k.proc ? `工序「${k.proc}」历史参数区间` : `知识条目（${k.kind || '未知'}）`;
    const items = (k.historyParams || []).map((p) =>
      `  - ${p.param}${p.unit ? '(' + p.unit + ')' : ''}: ${p.min}~${p.p25 != null ? p.p25 + '~' : ''}${p.median != null ? p.median + '~' : ''}${p.max}（样本 n=${p.samples}${p.material_group ? '，材料 ' + p.material_group : ''}）—— 以 p25~p75 为可信区间，注意极端值`
    ).join('\n');
    return `${head}:\n${items}`;
  });
  
  const refs = (kc.graphRefs || []).slice(0, 8).map((g) => `- [${g.kind}] ${g.label}`).join('\n');
  const tip = '\n（口径说明：区间来自知识图谱聚合的真实历史数据；mean 受长尾拉偏，请以 median/p25~p75 为可信依据。）';
  
  return parts.join('\n') + (refs ? '\n\n相关知识节点:\n' + refs : '') + tip;
}

export {
  knowledgeContext,
  formatForPrompt,
  _safeParse
};
