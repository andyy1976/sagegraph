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
  
  // 计算属性
  const nodeCount = computed(() => graphStats.value?.totalNodes || 0)
  const edgeCount = computed(() => graphStats.value?.totalEdges || 0)
  const nodeTypes = computed(() => graphStats.value?.nodeTypes || {})
  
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
    
    // Computed
    nodeCount,
    edgeCount,
    nodeTypes,
    
    // Actions
    buildGraph,
    getGraphStats,
    searchNodes,
    queryNeighbors,
    queryKnowledge,
    addRecentQuery
  }
})
