<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useWorkshopStore } from '../stores/workshop'
import * as d3 from 'd3'

const workshop = useWorkshopStore()
const svgRef = ref(null)
let simulation = null

// 状态
const searchQuery = ref('')
const searchResults = ref([])
const expandedNode = ref(null)
const graphBuilt = ref(false)
const loadError = ref('')

const TYPE_COLOR = {
  process: '#ffd700',
  param: '#e0aaff',
  product: '#7fd1ff',
}

onMounted(async () => {
  try {
    let stats = await workshop.getGraphStats()
    if (!stats?.built) await workshop.buildGraph()
    await workshop.loadGraphData(140)
    graphBuilt.value = !!workshop.graphData
    if (!graphBuilt.value) loadError.value = '图谱数据加载失败，请检查 BossAgents 数据库'
    await nextTick()
    initializeGraph()
  } catch (e) {
    loadError.value = e.message || String(e)
  }
})

onBeforeUnmount(() => {
  if (simulation) simulation.stop()
})

function initializeGraph() {
  if (!svgRef.value) return

  const width = svgRef.value.clientWidth || 900
  const height = svgRef.value.clientHeight || 600
  d3.select(svgRef.value).selectAll('*').remove()

  const svg = d3.select(svgRef.value)
    .attr('width', width)
    .attr('height', height)
  const g = svg.append('g')
  svg.call(d3.zoom().on('zoom', (event) => g.attr('transform', event.transform)))

  const source = workshop.visibleGraph
  const nodes = []
  const typeCounters = { product: 0, process: 0, param: 0 }
  const typeTotals = { product: 1, process: 1, param: 1 }
  for (const n of source.nodes.values()) {
    if (typeTotals[n.type] != null) typeTotals[n.type] += 1
  }
  for (const [id, node] of source.nodes) {
    const type = node.type
    const idx = typeCounters[type] ?? 0
    typeCounters[type] = idx + 1
    const angle = (idx / Math.max(typeTotals[type] || 1, 1)) * Math.PI * 2
    const ring = type === 'product' ? 0 : type === 'process' ? 190 : 320
    nodes.push({
      id,
      type,
      label: node.label || id,
      fullLabel: node.label || id,
      radius: type === 'product' ? 12 : type === 'process' ? 9 : 6,
      color: TYPE_COLOR[type] || '#a0a0a0',
      x: width / 2 + Math.cos(angle) * ring,
      y: height / 2 + Math.sin(angle) * ring,
    })
  }

  const edges = []
  for (const [src, list] of source.edges) {
    for (const edge of list) {
      edges.push({
        source: src,
        target: edge.to,
        type: edge.type,
        value: edge.props?.value,
        weight: edge.weight || 1,
      })
    }
  }

  if (!nodes.length) return

  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(edges).id((d) => d.id).distance(70))
    .force('charge', d3.forceManyBody().strength(-180))
    .force('radial', d3.forceRadial(
      (d) => (d.type === 'product' ? 0 : d.type === 'process' ? 190 : 320),
      width / 2, height / 2,
    ).strength(0.35))
    .force('collision', d3.forceCollide().radius((d) => d.radius + 8))

  const link = g.append('g')
    .selectAll('line')
    .data(edges)
    .enter()
    .append('line')
    .attr('stroke', '#9b7bb8')
    .attr('stroke-width', 1.2)
    .attr('opacity', 0.55)

  const node = g.append('g')
    .selectAll('circle')
    .data(nodes)
    .enter()
    .append('circle')
    .attr('r', (d) => d.radius)
    .attr('fill', (d) => d.color)
    .attr('stroke', '#1a0a2e')
    .attr('stroke-width', 1.5)
    .style('cursor', 'pointer')
    .call(drag(simulation))
    .on('click', (event, d) => {
      expandedNode.value = {
        ...d,
        neighbors: edges
          .filter((e) => e.source?.id === d.id || e.source === d.id)
          .map((e) => ({
            label: source.nodes.get(e.target?.id || e.target)?.label || e.target,
            relation: e.type,
            value: e.value,
          })),
      }
    })
    .append('title')
    .text((d) => `${d.fullLabel} (${d.type})`)

  const text = g.append('g')
    .selectAll('text')
    .data(nodes)
    .enter()
    .append('text')
    .text((d) => {
      if (d.type === 'param') return ''
      return d.fullLabel.length > 10 ? d.fullLabel.slice(0, 9) + '…' : d.fullLabel
    })
    .attr('text-anchor', 'middle')
    .attr('fill', '#d8cce8')
    .attr('font-size', '10px')
    .attr('pointer-events', 'none')

  simulation.on('tick', () => {
    link
      .attr('x1', (d) => d.source.x)
      .attr('y1', (d) => d.source.y)
      .attr('x2', (d) => d.target.x)
      .attr('y2', (d) => d.target.y)
    node.attr('cx', (d) => d.x).attr('cy', (d) => d.y)
    text.attr('x', (d) => d.x).attr('y', (d) => d.y + d.radius + 11)
  })
}

function drag(simulation) {
  return d3.drag()
    .on('start', (event) => {
      if (!event.active) simulation.alphaTarget(0.3).restart()
      event.subject.fx = event.subject.x
      event.subject.fy = event.subject.y
    })
    .on('drag', (event) => {
      event.subject.fx = event.x
      event.subject.fy = event.y
    })
    .on('end', (event) => {
      if (!event.active) simulation.alphaTarget(0)
      event.subject.fx = null
      event.subject.fy = null
    })
}

// 搜索真实图谱节点，并以该节点为中心重新加载子图
async function searchNodes() {
  if (!searchQuery.value) return
  const results = await workshop.searchNodes(searchQuery.value, 8)
  searchResults.value = results
  if (!results.length) return
  await focusNode(results[0].id)
}

async function focusNode(id) {
  await workshop.loadGraphData(140, id)
  graphBuilt.value = true
  await nextTick()
  initializeGraph()
}

function closeDetail() {
  expandedNode.value = null
}
</script>

<template>
  <div class="h-screen bg-gradient-to-br from-[#1a0a2e] via-[#2d1b4e] to-[#0f0518] flex flex-col">
    <!-- 头部 -->
    <div class="bg-[#1a0a2e]/80 backdrop-blur-md p-5 border-b border-[#ffd700]/30">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold text-[#ffd700]">📜 知识图谱</h1>
          <p class="text-sm text-[#a0a0a0]">BossAgents 真实工艺数据 · 产品 → 工序 → 参数</p>
        </div>
        <div class="flex items-center gap-3">
          <input
            v-model="searchQuery"
            @keyup.enter="searchNodes"
            placeholder="搜索工序 / 参数 / 产品..."
            class="bg-[#2d1b4e] border border-[#e0aaff]/50 rounded-lg px-4 py-2 text-[#e0e0e0] w-64 focus:outline-none focus:border-[#ffd700]"
          >
          <button @click="searchNodes" class="bg-[#e0aaff] text-[#1a0a2e] px-4 py-2 rounded-lg font-bold">
            🔍 搜索
          </button>
        </div>
      </div>
      <div v-if="searchResults.length" class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="r in searchResults"
          :key="r.id"
          @click="focusNode(r.id)"
          class="text-xs px-3 py-1 rounded-full border border-[#ffd700]/40 text-[#ffd700] hover:bg-[#ffd700]/10"
        >
          {{ r.label }}
        </button>
      </div>
    </div>

    <!-- 图谱区域 -->
    <div class="flex-1 relative overflow-hidden min-h-0">
      <div v-if="!graphBuilt" class="absolute inset-0 flex items-center justify-center z-10">
        <div class="text-center">
          <div class="w-14 h-14 border-4 border-[#ffd700] border-t-[#e0aaff] rounded-full animate-spin mx-auto mb-4"></div>
          <p class="text-[#ffd700] text-lg">正在构建图谱...</p>
          <p v-if="loadError" class="text-red-400 text-sm mt-2">{{ loadError }}</p>
        </div>
      </div>

      <svg ref="svgRef" class="w-full h-full block cursor-move"></svg>

      <!-- 图例 -->
      <div class="absolute bottom-4 left-4 bg-[#1a0a2e]/80 rounded-lg px-4 py-3 text-xs text-[#d8cce8] border border-[#e0aaff]/20">
        <div><span class="inline-block w-3 h-3 rounded-full bg-[#ffd700] mr-2"></span>工序 process</div>
        <div><span class="inline-block w-3 h-3 rounded-full bg-[#e0aaff] mr-2"></span>参数 param</div>
        <div><span class="inline-block w-3 h-3 rounded-full bg-[#7fd1ff] mr-2"></span>产品 product</div>
      </div>

      <!-- 详细信息面板 -->
      <div v-if="expandedNode" class="absolute top-4 right-4 w-80 bg-[#1a0a2e]/95 backdrop-blur-lg rounded-2xl p-5 border border-[#ffd700]/50 shadow-2xl z-10">
        <div class="flex justify-between items-start mb-3">
          <div>
            <h3 class="text-lg font-bold text-[#ffd700]">{{ expandedNode.fullLabel }}</h3>
            <p class="text-xs text-[#a0a0a0]">类型: {{ expandedNode.type }}</p>
          </div>
          <button @click="closeDetail" class="text-[#a0a0a0] hover:text-[#ffd700]">✕</button>
        </div>
        <p class="text-xs text-[#a0a0a0] font-mono mb-3 break-all">{{ expandedNode.id }}</p>
        <div class="space-y-2">
          <p class="text-sm text-[#e0aaff]">关联节点 ({{ expandedNode.neighbors?.length || 0 }})</p>
          <div v-for="(n, i) in (expandedNode.neighbors || []).slice(0, 8)" :key="i" class="text-xs bg-[#2d1b4e]/50 rounded p-2">
            <span class="text-[#e0e0e0]">{{ n.label }}</span>
            <span class="text-[#a0a0a0] mx-2">→ {{ n.relation }}</span>
            <span v-if="n.value != null" class="text-[#ffd700]">= {{ n.value }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 统计栏 -->
    <div class="bg-[#1a0a2e]/80 backdrop-blur-md p-4 border-t border-[#ffd700]/30 flex flex-wrap justify-around gap-4">
      <div class="text-center">
        <div class="text-2xl font-bold text-[#ffd700]">{{ workshop.nodeCount.toLocaleString() }}</div>
        <div class="text-xs text-[#a0a0a0]">全图节点</div>
      </div>
      <div class="text-center">
        <div class="text-2xl font-bold text-[#e0aaff]">{{ workshop.edgeCount.toLocaleString() }}</div>
        <div class="text-xs text-[#a0a0a0]">全图关系</div>
      </div>
      <div class="text-center">
        <div class="text-2xl font-bold text-[#7fd1ff]">{{ workshop.sampleNodeCount }}</div>
        <div class="text-xs text-[#a0a0a0]">当前展示</div>
      </div>
      <div class="text-center">
        <div class="text-xs text-[#a0a0a0] mt-2">{{ workshop.dataSource }}</div>
      </div>
    </div>
  </div>
</template>
