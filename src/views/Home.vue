<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useWorkshopStore } from '../stores/workshop'

const router = useRouter()
const workshop = useWorkshopStore()

// 状态
const welcomeVisible = ref(true)
const loadingSteps = ref([])
const showLoading = ref(false)

// 导航函数
function gotoGraphVisualizer() {
  router.push('/graph')
}

function gotoKnowledgeExplorer() {
  router.push('/explore')
}

// 加载图谱
async function buildGraph() {
  showLoading.value = true
  loadingSteps.value = ['正在连接神秘工坊...', '正在构建知识图谱...', '正在初始化巫师系统...']
  
  await workshop.buildGraph()
  
  showLoading.value = false
}

onMounted(() => {
  // 3秒后隐藏欢迎界面
  setTimeout(() => {
    welcomeVisible.value = false
  }, 3000)
})
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-[#1a0a2e] via-[#2d1b4e] to-[#0f0518] flex items-center justify-center p-8">
    <!-- 欢迎界面 -->
    <div v-if="welcomeVisible" class="text-center">
      <h1 class="text-6xl font-bold text-[#ffd700] mb-6 animate-pulse">
        <span class="inline-block animate-bounce">🎃</span>
        神秘工坊
        <span class="inline-block animate-bounce" style="animation-delay: 0.2s">🔮</span>
      </h1>
      <p class="text-xl text-[#e0e0e0] mb-8">
        国际化工艺知识图谱智能体
      </p>
      
      <div class="flex justify-center space-x-8">
        <div v-for="(step, index) in loadingSteps" :key="index" class="text-center">
          <div class="w-3 h-3 rounded-full bg-[#ffd700] mx-auto mb-2 animate-pulse" :style="{ animationDelay: (index * 0.5) + 's' }"></div>
          <p class="text-sm text-[#a0a0a0]">{{ step }}</p>
        </div>
      </div>
      
      <button @click="buildGraph" class="mt-12 px-8 py-4 bg-gradient-to-r from-[#ffd700] to-[#e0aaff] rounded-xl font-bold text-[#1a0a2e] hover:scale-105 transition-transform">
        开始探索神秘工坊
      </button>
    </div>
    
    <!-- 主入口 -->
    <div v-show="!welcomeVisible" class="w-full max-w-6xl">
      <div class="text-center mb-16">
        <h1 class="text-5xl font-bold text-[#ffd700] mb-4">
          🎃 神秘工坊
        </h1>
        <p class="text-xl text-[#a0a0a0]">
          万圣节主题的工艺知识图谱智能体
        </p>
      </div>
      
      <div class="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
        <!-- 工艺图谱 -->
        <div @click="gotoGraphVisualizer" class="group cursor-pointer">
          <div class="bg-[#2d1b4e]/50 backdrop-blur-sm rounded-2xl p-8 hover:bg-[#2d1b4e]/80 transition-all hover:scale-105 border border-[#ffd700]/30">
            <div class="text-5xl mb-6 group-hover:animate-pulse">📜</div>
            <h3 class="text-2xl font-bold text-[#ffd700] mb-2">工艺图谱</h3>
            <p class="text-[#a0a0a0] mb-4">
              可视化工艺知识图谱，探索工序、参数、步骤之间的关系
            </p>
            <p class="text-sm text-[#e0aaff]">
              {{ workshop.nodeCount }} 个节点 · {{ workshop.edgeCount }} 条关系
            </p>
          </div>
        </div>
        
        <!-- 知识探索 -->
        <div @click="gotoKnowledgeExplorer" class="group cursor-pointer">
          <div class="bg-[#2d1b4e]/50 backdrop-blur-sm rounded-2xl p-8 hover:bg-[#2d1b4e]/80 transition-all hover:scale-105 border border-[#e0aaff]/30">
            <div class="text-5xl mb-6 group-hover:animate-bounce">🔮</div>
            <h3 class="text-2xl font-bold text-[#e0aaff] mb-2">巫师问答</h3>
            <p class="text-[#a0a0a0] mb-4">
              与神秘巫师对话，获取工艺参数和最佳实践知识
            </p>
            <p class="text-sm text-[#ffd700]">
              支持自然语言查询 · 工序参数区间
            </p>
          </div>
        </div>
      </div>
      
      <!-- 特性展示 -->
      <div class="bg-[#1a0a2e]/50 backdrop-blur-sm rounded-2xl p-8">
        <h2 class="text-2xl font-bold text-[#ffd700] mb-6">✨ 工坊特色</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="text-center">
            <div class="text-4xl mb-2">🎨</div>
            <h3 class="font-bold text-[#e0aaff] mb-2">万圣节主题</h3>
            <p class="text-sm text-[#a0a0a0]">深紫/黑/金配色，魔法卷轴动画</p>
          </div>
          <div class="text-center">
            <div class="text-4xl mb-2">🌍</div>
            <h3 class="font-bold text-[#ffd700] mb-2">国际化</h3>
            <p class="text-sm text-[#a0a0a0]">纯数据驱动，无语言依赖</p>
          </div>
          <div class="text-center">
            <div class="text-4xl mb-2">⚡</div>
            <h3 class="font-bold text-[#e0aaff] mb-2">高性能</h3>
            <p class="text-sm text-[#a0a0a0]">D3.js 可视化，优化查询性能</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 加载动画 -->
    <div v-if="showLoading" class="fixed inset-0 bg-[#1a0a2e]/90 z-50 flex items-center justify-center">
      <div class="text-center">
        <div class="w-16 h-16 border-4 border-[#ffd700] border-t-[#e0aaff] rounded-full animate-spin mx-auto mb-4"></div>
        <p class="text-[#ffd700] text-xl">正在加载神秘工坊...</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
</style>
