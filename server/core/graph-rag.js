/**
 * graph-rag.js -- 工艺知识图谱 + 图遍历/关键词检索引擎
 * 复用自 BossAgents 的 process-graph-rag.js
 * 独立版本：不依赖 BossAgents 的 plm-pg-reader
 */

const _em = (e) => String(e?.message || e || '').slice(0, 500);

const _graph = { nodes: new Map(), edges: new Map(), built: false, building: null };

// PostgreSQL 连接配置
const pgConfig = {
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || 5432,
  database: process.env.PGDATABASE || 'boss_core',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || ''
};

// 暂时使用模拟数据

async function buildGraph() {
  if (_graph.built) return _graph;
  if (_graph.building) return _graph.building;
  
  console.log('[SageGraph] 开始构建图谱...');
  _graph.building = (async () => {
    try {
      // 使用模拟数据快速演示
      console.log('[SageGraph] 使用模拟数据...');
      
      // 模拟工序
      const mockProcs = [
        { proc_name: '车削', proc_code: 'TURNING', description: '轴类零件车削加工' },
        { proc_name: '钻孔', proc_code: 'DRILLING', description: '孔加工' },
        { proc_name: '铣削', proc_code: 'MILLING', description: '平面和型腔铣削' },
        { proc_name: '磨削', proc_code: 'GRINDING', description: '精密磨削' },
        { proc_name: '淬火', proc_code: 'QUENCHING', description: '热处理-淬火' },
        { proc_name: '回火', proc_code: 'TEMPERING', description: '热处理-回火' }
      ];
      
      mockProcs.forEach(p => {
        const id = 'proc:' + (p.proc_code || p.proc_name);
        _graph.nodes.set(id, { 
          id, 
          type: 'process', 
          name: p.proc_name, 
          label: p.proc_name,
          description: p.description || p.proc_name,
          code: p.proc_code
        });
        if (!_graph.edges.has(id)) _graph.edges.set(id, []);
      });
      
      console.log('[SageGraph] 工序表添加完成，共', mockProcs.length, '行');
      
      // 模拟工序-步骤关系
      const mockProcSteps = [
        { proc_name: '车削', proc_code: 'TURNING', step_text: '装夹工件', step_index: 1 },
        { proc_name: '车削', proc_code: 'TURNING', step_text: '粗车外圆', step_index: 2 },
        { proc_name: '车削', proc_code: 'TURNING', step_text: '精车外圆', step_index: 3 },
        { proc_name: '钻孔', proc_code: 'DRILLING', step_text: '钻孔', step_index: 1 },
        { proc_name: '铣削', proc_code: 'MILLING', step_text: '平面铣削', step_index: 1 },
        { proc_name: '磨削', proc_code: 'GRINDING', step_text: '粗磨', step_index: 1 },
        { proc_name: '磨削', proc_code: 'GRINDING', step_text: '精磨', step_index: 2 },
        { proc_name: '淬火', proc_code: 'QUENCHING', step_text: '加热至850℃', step_index: 1 },
        { proc_name: '淬火', proc_code: 'QUENCHING', step_text: '保温30分钟', step_index: 2 },
        { proc_name: '淬火', proc_code: 'QUENCHING', step_text: '油淬', step_index: 3 },
        { proc_name: '回火', proc_code: 'TEMPERING', step_text: '加热至200℃', step_index: 1 },
        { proc_name: '回火', proc_code: 'TEMPERING', step_text: '保温2小时', step_index: 2 }
      ];
      
      mockProcSteps.forEach(r => {
        const procId = 'proc:' + (r.proc_code || r.proc_name);
        const stepId = 'step:' + (r.step_index || 0) + ':' + (r.step_text || '').substring(0, 60);
        
        if (!_graph.nodes.has(stepId)) {
          _graph.nodes.set(stepId, { 
            id: stepId, 
            type: 'step', 
            name: r.step_text, 
            label: (r.step_text || '').substring(0, 60),
            index: r.step_index
          });
          if (!_graph.edges.has(stepId)) _graph.edges.set(stepId, []);
        }
        
        if (_graph.edges.has(procId)) {
          _graph.edges.get(procId).push({ 
            to: stepId, 
            type: 'contains',
            step_index: r.step_index
          });
        }
      });
      
      console.log('[SageGraph] 工序-步骤关系添加完成，共', mockProcSteps.length, '行');
      
      // 模拟参数
      const mockParams = [
        { proc_name: '车削', proc_code: 'TURNING', step_text: '粗车外圆', param_name: '切削速度', param_value: '120', param_unit: 'm/min' },
        { proc_name: '车削', proc_code: 'TURNING', step_text: '粗车外圆', param_name: '进给量', param_value: '0.3', param_unit: 'mm/rev' },
        { proc_name: '车削', proc_code: 'TURNING', step_text: '精车外圆', param_name: '切削速度', param_value: '180', param_unit: 'm/min' },
        { proc_name: '车削', proc_code: 'TURNING', step_text: '精车外圆', param_name: '进给量', param_value: '0.1', param_unit: 'mm/rev' },
        { proc_name: '钻孔', proc_code: 'DRILLING', step_text: '钻孔', param_name: '钻头直径', param_value: '10', param_unit: 'mm' },
        { proc_name: '钻孔', proc_code: 'DRILLING', step_text: '钻孔', param_name: '转速', param_value: '800', param_unit: 'rpm' },
        { proc_name: '铣削', proc_code: 'MILLING', step_text: '平面铣削', param_name: '铣削宽度', param_value: '50', param_unit: 'mm' },
        { proc_name: '铣削', proc_code: 'MILLING', step_text: '平面铣削', param_name: '铣削深度', param_value: '2', param_unit: 'mm' },
        { proc_name: '磨削', proc_code: 'GRINDING', step_text: '粗磨', param_name: '砂轮转速', param_value: '3000', param_unit: 'rpm' },
        { proc_name: '磨削', proc_code: 'GRINDING', step_text: '精磨', param_name: '砂轮转速', param_value: '3500', param_unit: 'rpm' },
        { proc_name: '淬火', proc_code: 'QUENCHING', step_text: '加热至850℃', param_name: '加热温度', param_value: '850', param_unit: '℃' },
        { proc_name: '淬火', proc_code: 'QUENCHING', step_text: '保温30分钟', param_name: '保温时间', param_value: '30', param_unit: 'min' },
        { proc_name: '回火', proc_code: 'TEMPERING', step_text: '加热至200℃', param_name: '回火温度', param_value: '200', param_unit: '℃' }
      ];
      
      mockParams.forEach(r => {
        const procId = 'proc:' + (r.proc_code || r.proc_name);
        const pName = r.param_name || '';
        
        if (pName) {
          const paramId = 'param:' + pName;
          
          if (!_graph.nodes.has(paramId)) {
            _graph.nodes.set(paramId, { 
              id: paramId, 
              type: 'param', 
              name: pName, 
              label: pName,
              value: r.param_value,
              unit: r.param_unit
            });
            if (!_graph.edges.has(paramId)) _graph.edges.set(paramId, []);
          }
          
          if (_graph.edges.has(procId)) {
            _graph.edges.get(procId).push({ 
              to: paramId, 
              type: 'has_param',
              value: r.param_value,
              unit: r.param_unit,
              step: r.step_text
            });
          }
        }
      });
      
      console.log('[SageGraph] 参数添加完成，共', mockParams.length, '行');

      _graph.built = true;
      const totalEdges = [..._graph.edges.values()].reduce((s, e) => s + e.length, 0);
      console.log(`[SageGraph] 图谱构建完成: ${_graph.nodes.size} 节点, ${totalEdges} 边`);
      
    } catch (e) {
      console.error('[SageGraph] 构建失败:', _em(e));
      console.error(e.stack);
    } finally {
      _graph.building = null;
    }
  })();

  return _graph.building;
}

// 图查询 API
async function queryNodesByKeyword(keyword, limit = 20) {
  if (!_graph.built && !process.env.SAGEGRAPH_SKIP_BUILD) {
    await buildGraph();
  }
  
  const results = [];
  const lowerKeyword = keyword.toLowerCase();
  
  for (const [id, node] of _graph.nodes) {
    if (node.label.toLowerCase().includes(lowerKeyword) || 
        node.name?.toLowerCase().includes(lowerKeyword)) {
      results.push(node);
      if (results.length >= limit) break;
    }
  }
  
  return results;
}

async function queryNeighbors(nodeId, limit = 50) {
  if (!_graph.built && !process.env.SAGEGRAPH_SKIP_BUILD) {
    await buildGraph();
  }
  
  const neighbors = [];
  const edges = _graph.edges.get(nodeId) || [];
  
  for (let i = 0; i < Math.min(edges.length, limit); i++) {
    const edge = edges[i];
    const targetNode = _graph.nodes.get(edge.to);
    if (targetNode) {
      neighbors.push({
        ...targetNode,
        relation: edge.type,
        weight: edge.weight || 1
      });
    }
  }
  
  return neighbors;
}

async function findPath(srcId, dstId, maxDepth = 3) {
  if (!_graph.built && !process.env.SAGEGRAPH_SKIP_BUILD) {
    await buildGraph();
  }
  
  // 简单的 BFS 路径查找
  const visited = new Set([srcId]);
  const queue = [{ node: srcId, path: [srcId] }];
  
  while (queue.length > 0) {
    const { node, path } = queue.shift();
    
    if (node === dstId) {
      return path;
    }
    
    if (path.length >= maxDepth) continue;
    
    const neighbors = _graph.edges.get(node) || [];
    for (const edge of neighbors) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push({ node: edge.to, path: [...path, edge.to] });
      }
    }
  }
  
  return null; // 无路径
}

async function getGraphStats() {
  if (!_graph.built && !process.env.SAGEGRAPH_SKIP_BUILD) {
    await buildGraph();
  }
  
  const nodeTypes = {};
  for (const node of _graph.nodes.values()) {
    nodeTypes[node.type] = (nodeTypes[node.type] || 0) + 1;
  }
  
  let totalEdges = 0;
  for (const edges of _graph.edges.values()) {
    totalEdges += edges.length;
  }
  
  return {
    totalNodes: _graph.nodes.size,
    totalEdges,
    nodeTypes,
    built: _graph.built,
    building: _graph.building !== null
  };
}

export {
  buildGraph,
  queryNodesByKeyword,
  queryNeighbors,
  findPath,
  getGraphStats,
  _graph
};
