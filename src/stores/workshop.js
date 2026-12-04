import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useWorkshopStore = defineStore('workshop', () => {
  // 状态
  const graphStats = ref(null)
  const isGraphBuilt = ref(false)
  const isBuilding = ref(false)
  const recentQueries = ref([])
  const selectedNode = ref(null)
  const searchQuery = ref('')
  const graphData = ref(null)
  const processes = ref([])
  
  // 计算属性
  const nodeCount = computed(() => graphStats.value?.totalNodes || 0)
  const edgeCount = computed(() => graphStats.value?.totalEdges || 0)
  const nodeTypes = computed(() => graphStats.value?.nodeTypes || {})
  const sampleNodeCount = computed(() => graphData.value?.sampleNodes || 0)
  const sampleEdgeCount = computed(() => graphData.value?.sampleEdges || 0)
  const dataSource = computed(() => graphStats.value?.source || '')
  
  // 把 API 返回的数组转成图谱组件需要的 Map 结构
  const visibleGraph = computed(() => {
    const nodes = new Map()
    const edges = new Map()
    for (const n of graphData.value?.nodes || []) nodes.set(n.id, n)
    for (const e of graphData.value?.edges || []) {
      if (!edges.has(e.source)) edges.set(e.source, [])
      edges.get(e.source).push({
        to: e.target,
        type: e.type,
        weight: e.weight,
        props: { value: e.value },
      })
    }
    return { nodes, edges }
  })
  
  // Actions
  async function buildGraph() {
    isBuilding.value = true
    try {
      const response = await fetch('/api/graph/build')
      if (response.ok) {
        const data = await response.json()
        graphStats.value = data.stats
        isGraphBuilt.value = true
        return true
      }
    } catch (e) {
      console.error('[Workshop] 图谱构建失败:', e)
      return false
    } finally {
      isBuilding.value = false
    }
  }
  
  async function getGraphStats() {
    try {
      const response = await fetch('/api/graph/stats')
      if (response.ok) {
        const data = await response.json()
        graphStats.value = data.data
        isGraphBuilt.value = data.data?.built || false
        return data.data
      }
    } catch (e) {
      console.error('[Workshop] 获取图谱统计失败:', e)
    }
    return null
  }
  
  async function loadGraphData(limit = 120, seed = null) {
    try {
      const params = new URLSearchParams({ limit: String(limit) })
      if (seed) params.append('seed', seed)
      const response = await fetch(`/api/graph/data?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        graphData.value = data.data || null
        return graphData.value
      }
    } catch (e) {
      console.error('[Workshop] 获取子图失败:', e)
    }
    return null
  }

  async function loadProcesses(limit = 200) {
    try {
      const response = await fetch(`/api/process/list?limit=${limit}`)
      if (response.ok) {
        const data = await response.json()
        processes.value = data.data || []
        return processes.value
      }
    } catch (e) {
      console.error('[Workshop] 获取工序列表失败:', e)
    }
    return []
  }

  async function searchNodes(query, limit = 20) {
    try {
      const response = await fetch(`/api/graph/nodes?q=${encodeURIComponent(query)}&limit=${limit}`)
      if (response.ok) {
        const data = await response.json()
        return data.data || []
      }
    } catch (e) {
      console.error('[Workshop] 搜索节点失败:', e)
    }
    return []
  }
  
  async function queryNeighbors(nodeId, limit = 50) {
    try {
      const response = await fetch(`/api/graph/neighbors?id=${encodeURIComponent(nodeId)}&limit=${limit}`)
      if (response.ok) {
        const data = await response.json()
        return data.data || []
      }
    } catch (e) {
      console.error('[Workshop] 查询邻居失败:', e)
    }
    return []
  }
  
  async function queryKnowledge(opts = {}) {
    try {
      const params = new URLSearchParams()
      if (opts.q) params.append('q', opts.q)
      if (opts.procs) params.append('procs', opts.procs.join(','))
      if (opts.domain) params.append('domain', opts.domain)
      if (opts.limit) params.append('limit', opts.limit)
      
      const response = await fetch(`/api/knowledge/query?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        return data.data || {}
      }
    } catch (e) {
      console.error('[Workshop] 查询知识失败:', e)
    }
    return {}
  }
  
  function addRecentQuery(query) {
    const index = recentQueries.value.findIndex(q => q === query)
    if (index > -1) {
      recentQueries.value.splice(index, 1)
    }
    recentQueries.value.unshift(query)
    if (recentQueries.value.length > 10) {
      recentQueries.value.pop()
    }
  }
  
  return {
    // State
    graphStats,
    isGraphBuilt,
    isBuilding,
    recentQueries,
    selectedNode,
    searchQuery,
    graphData,
    processes,
    
    // Computed
    nodeCount,
    edgeCount,
    nodeTypes,
    sampleNodeCount,
    sampleEdgeCount,
    dataSource,
    visibleGraph,
    _graph: visibleGraph,
    
    // Actions
    buildGraph,
    getGraphStats,
    loadGraphData,
    loadProcesses,
    searchNodes,
    queryNeighbors,
    queryKnowledge,
    addRecentQuery
  }
})
