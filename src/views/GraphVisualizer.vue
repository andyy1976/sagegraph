<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useWorkshopStore } from '../stores/workshop'
import * as d3 from 'd3'

const workshop = useWorkshopStore()
const svgRef = ref(null)
let simulation = null
let nodes = []
let edges = []

// 状态
const searchQuery = ref('')
const selectedNodeId = ref(null)
const expandedNode = ref(null)
const graphBuilt = ref(false)

// 初始化图谱可视化
onMounted(async () => {
  // 等待图谱构建完成
  while (!workshop.isGraphBuilt && !workshop.isBuilding) {
    await workshop.getGraphStats()
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  
  graphBuilt.value = workshop.isGraphBuilt
  initializeGraph()
})

onBeforeUnmount(() => {
  if (simulation) {
    simulation.stop()
  }
})

// 初始化 D3 图谱
function initializeGraph() {
  if (!svgRef.value) return
  
  const width = svgRef.value.clientWidth || 800
  const height = svgRef.value.clientHeight || 600
  
  // 清空 SVG
  d3.select(svgRef.value).selectAll('*').remove()
  
  // 创建 SVG
  const svg = d3.select(svgRef.value)
    .attr('width', width)
    .attr('height', height)
    .call(d3.zoom().on('zoom', (event) => {
      g.attr('transform', event.transform)
    }))
  
  const g = svg.append('g')
  
  // 收集节点和边
  nodes = []
  edges = []
  
  for (const [id, node] of workshop._graph?.nodes || []) {
    nodes.push({
      id,
      type: node.type,
      label: node.label || node.name,
      x: Math.random() * width,
      y: Math.random() * height,
      radius: node.type === 'process' ? 20 : node.type === 'param' ? 12 : 15,
      color: node.type === 'process' ? '#ffd700' : node.type === 'param' ? '#e0aaff' : '#a0a0a0'
    })
  }
  
  for (const [id, edgeList] of workshop._graph?.edges || []) {
    for (const edge of edgeList) {
      edges.push({
        source: id,
        target: edge.to,
        type: edge.type,
        weight: edge.weight || 1
      })
    }
  }
  
  // 创建力导向图
  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(edges).id(d => d.id).distance(100))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide().radius(d => d.radius + 10))
  
  // 绘制边
  const link = g.append('g')
    .selectAll('line')
    .data(edges)
    .enter()
    .append('line')
    .attr('stroke', '#e0aaff')
    .attr('stroke-width', d => Math.max(1, d.weight * 2))
    .attr('opacity', 0.6)
  
  // 绘制节点
  const node = g.append('g')
    .selectAll('circle')
    .data(nodes)
    .enter()
    .append('circle')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', d => d.radius)
    .attr('fill', d => d.color)
    .attr('stroke', '#ffd700')
    .attr('stroke-width', 2)
    .call(drag(simulation))
    .on('click', (event, d) => {
      selectedNodeId.value = d.id
      expandedNode.value = d
    })
  
  // 节点标签
  const text = g.append('g')
    .selectAll('text')
    .data(nodes)
    .enter()
    .append('text')
    .text(d => d.label)
    .attr('x', d => d.x)
    .attr('y', d => d.y + d.radius + 15)
    .attr('text-anchor', 'middle')
    .attr('fill', '#e0e0e0')
    .attr('font-size', '12px')
    .attr('pointer-events', 'none')
  
  // 更新函数
  simulation.on('tick', () => {
    link
      .attr('x1', d => d.source.x)
      .attr('y1', d => d.source.y)
      .attr('x2', d => d.target.x)
      .attr('y2', d => d.target.y)
    
    node
      .attr('cx', d => d.x)
      .attr('cy', d => d.y)
    
    text
      .attr('x', d => d.x)
      .attr('y', d => d.y + d.radius + 15)
  })
}

// 拖拽功能
function drag(simulation) {
  function dragstarted(event) {
    if (!event.active) simulation.alphaTarget(0.3).restart()
    event.subject.fx = event.subject.x
    event.subject.fy = event.subject.y
  }
  
  function dragged(event) {
    event.subject.fx = event.x
    event.subject.fy = event.y
  }
  
  function dragended(event) {
    if (!event.active) simulation.alphaTarget(0)
    event.subject.fx = null
    event.subject.fy = null
  }
  
  return d3.drag()
    .on('start', dragstarted)
    .on('drag', dragged)
    .on('end', dragended)
}

// 搜索节点
async function searchNodes() {
  if (!searchQuery.value) return
  
  const results = await workshop.searchNodes(searchQuery.value)
  console.log('搜索结果:', results)
}

// 关闭详细视图
function closeDetail() {
  expandedNode.value = null
  selectedNodeId.value = null
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-[#1a0a2e] via-[#2d1b4e] to-[#0f0518] flex flex-col">
    <!-- 头部 -->
    <div class="bg-[#1a0a2e]/80 backdrop-blur-md p-6 border-b border-[#ffd700]/30">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-[#ffd700]">📜 知识图谱</h1>
          <p class="text-[#a0a0a0]">探索工艺知识的可视化网络</p>
        </div>
        <div class="flex items-center space-x-4">
          <input 
            v-model="searchQuery" 
            @keyup.enter="searchNodes"
            placeholder="搜索节点..."
            class="bg-[#2d1b4e] border border-[#e0aaff]/50 rounded-lg px-4 py-2 text-[#e0e0e0] focus:outline-none focus:border-[#ffd700]"
          >
          <button @click="searchNodes" class="bg-[#e0aaff] text-[#1a0a2e] px-4 py-2 rounded-lg font-bold">
            🔍 搜索
          </button>
        </div>
      </div>
    </div>
    
    <!-- 图谱区域 -->
    <div class="flex-1 relative overflow-hidden">
      <div v-if="!graphBuilt" class="absolute inset-0 flex items-center justify-center">
        <div class="text-center">
          <div class="w-16 h-16 border-4 border-[#ffd700] border-t-[#e0aaff] rounded-full animate-spin mx-auto mb-4"></div>
          <p class="text-[#ffd700] text-xl">正在构建图谱...</p>
        </div>
      </div>
      
      <svg ref="svgRef" class="w-full h-full block cursor-move"></svg>
      
      <!-- 详细信息面板 -->
      <div v-if="expandedNode" class="absolute top-4 right-4 w-80 bg-[#1a0a2e]/95 backdrop-blur-lg rounded-2xl p-6 border border-[#ffd700]/50 shadow-2xl z-10">
        <div class="flex justify-between items-start mb-4">
          <div>
            <h3 class="text-xl font-bold text-[#ffd700]">{{ expandedNode.label }}</h3>
            <p class="text-sm text-[#a0a0a0]">类型: {{ expandedNode.type }}</p>
          </div>
          <button @click="closeDetail" class="text-[#a0a0a0] hover:text-[#ffd700]">✕</button>
        </div>
        
        <div class="space-y-3">
          <div class="bg-[#2d1b4e]/50 rounded-lg p-3">
            <p class="text-sm text-[#a0a0a0] mb-1">节点 ID</p>
            <p class="text-sm text-[#e0e0e0] font-mono">{{ expandedNode.id }}</p>
          </div>
          
          <div class="bg-[#2d1b4e]/50 rounded-lg p-3">
            <p class="text-sm text-[#a0a0a0] mb-1">邻居节点</p>
            <div v-if="expandedNode.neighbors?.length" class="space-y-2">
              <div v-for="neighbor in expandedNode.neighbors.slice(0, 5)" :key="neighbor.id" class="text-sm">
                <span class="text-[#e0aaff]">{{ neighbor.label }}</span>
                <span class="text-[#a0a0a0] mx-2">→</span>
                <span class="text-[#a0a0a0]">{{ neighbor.relation }}</span>
              </div>
            </div>
            <p v-else class="text-sm text-[#a0a0a0]">暂无邻居信息</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 统计栏 -->
    <div class="bg-[#1a0a2e]/80 backdrop-blur-md p-4 border-t border-[#ffd700]/30 flex justify-around">
      <div class="text-center">
        <div class="text-2xl font-bold text-[#ffd700]">{{ workshop.nodeCount }}</div>
        <div class="text-xs text-[#a0a0a0]">节点数</div>
      </div>
      <div class="text-center">
        <div class="text-2xl font-bold text-[#e0aaff]">{{ workshop.edgeCount }}</div>
        <div class="text-xs text-[#a0a0a0]">关系数</div>
      </div>
    </div>
  </div>
</template>
