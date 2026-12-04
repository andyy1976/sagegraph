<script setup>
import { ref, onMounted } from 'vue'
import { useWorkshopStore } from '../stores/workshop'

const workshop = useWorkshopStore()

// 状态
const searchQuery = ref('')
const selectedProc = ref('')
const selectedMaterial = ref('all')
const results = ref([])
const loading = ref(false)

// 工序列表
const processes = ref(['车削', '钻孔', '铣削', '磨削', '淬火', '回火'])

// 材料组
const materials = ref(['45钢', '合金钢', '不锈钢', '铝合金', '钛合金', '所有材料'])

// 查询知识
async function queryKnowledge() {
  if (!searchQuery.value && !selectedProc.value) {
    return
  }
  
  loading.value = true
  results.value = []
  
  try {
    const opts = {
      q: searchQuery.value,
      procs: selectedProc.value ? [selectedProc.value] : [],
      domain: 'process',
      limit: 10
    }
    
    const kc = await workshop.queryKnowledge(opts)
    
    // 处理结果
    const processedResults = []
    
    // 添加聚合表数据
    for (const note of kc.knowledgeNotes || []) {
      for (const param of note.historyParams || []) {
        processedResults.push({
          type: 'param_knowledge',
          proc: note.proc,
          param: param.param,
          unit: param.unit,
          min: param.min,
          p25: param.p25,
          median: param.median,
          p75: param.p75,
          max: param.max,
          samples: param.samples,
          material_group: param.material_group,
          op_kinds: param.op_kinds
        })
      }
    }
    
    // 添加图谱引用
    for (const ref of kc.graphRefs || []) {
      processedResults.push({
        type: 'graph_ref',
        node_id: ref.node_id,
        kind: ref.kind,
        label: ref.label,
        props: ref.props || {}
      })
    }
    
    results.value = processedResults
  } catch (e) {
    console.error('查询知识失败:', e)
  } finally {
    loading.value = false
  }
}

// 格式化参数区间
function formatInterval(param) {
  if (param.p25 != null && param.median != null) {
    return `${param.min} ~ ${param.p25} ~ ${param.median} ~ ${param.p75} ~ ${param.max}`
  }
  return `${param.min} ~ ${param.max}`
}

// 关闭结果
function closeResults() {
  results.value = []
  searchQuery.value = ''
  selectedProc.value = ''
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-[#1a0a2e] via-[#2d1b4e] to-[#0f0518] flex flex-col">
    <!-- 头部 -->
    <div class="bg-[#1a0a2e]/80 backdrop-blur-md p-6 border-b border-[#e0aaff]/30">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-[#e0aaff]">🔮 巫师问答</h1>
          <p class="text-[#a0a0a0]">自然语言查询工艺知识</p>
        </div>
        <button @click="closeResults" v-if="results.length" class="text-[#a0a0a0] hover:text-[#ffd700]">
          ✕ 关闭结果
        </button>
      </div>
    </div>
    
    <!-- 搜索区域 -->
    <div class="p-6 max-w-4xl mx-auto w-full">
      <div class="bg-[#1a0a2e]/50 backdrop-blur-sm rounded-2xl p-8 border border-[#e0aaff]/30">
        <!-- 知识卡片 -->
        <div v-for="(note, index) in workshop.graphStats?.knowledgeNotes || []" :key="index" class="bg-gradient-to-r from-[#2d1b4e]/80 to-[#1a0a2e]/80 rounded-xl p-6 mb-4 border-l-4 border-[#e0aaff]">
          <h3 class="text-xl font-bold text-[#e0aaff] mb-3">
            <span class="text-[#ffd700]">📜</span> {{ note.proc }} 历史参数区间
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div v-for="(param, pIndex) in note.historyParams.slice(0, 4)" :key="pIndex" class="bg-[#1a0a2e]/50 rounded-lg p-4">
              <p class="text-sm text-[#a0a0a0] mb-2">{{ param.param }} {{ param.unit }}</p>
              <p class="text-lg font-mono text-[#ffd700]">
                {{ param.min }} ~ {{ param.p25 }} ~ {{ param.median }} ~ {{ param.p75 }} ~ {{ param.max }}
              </p>
              <p class="text-xs text-[#a0a0a0] mt-2">
                样本: {{ param.samples }} | 材料: {{ param.material_group }}
              </p>
            </div>
          </div>
        </div>
        
        <!-- 搜索表单 -->
        <div class="space-y-4 mt-6">
          <div>
            <label class="block text-sm font-medium text-[#e0aaff] mb-2">🔍 查询关键词</label>
            <input 
              v-model="searchQuery" 
              @keyup.enter="queryKnowledge"
              placeholder="例如：直径、长度、温度..."
              class="w-full bg-[#1a0a2e] border border-[#e0aaff]/50 rounded-lg px-4 py-3 text-[#e0e0e0] focus:outline-none focus:border-[#ffd700] transition-colors"
            >
          </div>
          
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-[#e0aaff] mb-2">⚙️ 工序</label>
              <select 
                v-model="selectedProc" 
                class="w-full bg-[#1a0a2e] border border-[#e0aaff]/50 rounded-lg px-4 py-3 text-[#e0e0e0] focus:outline-none focus:border-[#ffd700] transition-colors"
              >
                <option value="">所有工序</option>
                <option v-for="proc in processes" :key="proc" :value="proc">{{ proc }}</option>
              </select>
            </div>
            
            <div>
              <label class="block text-sm font-medium text-[#e0aaff] mb-2">💎 材料</label>
              <select 
                v-model="selectedMaterial" 
                class="w-full bg-[#1a0a2e] border border-[#e0aaff]/50 rounded-lg px-4 py-3 text-[#e0e0e0] focus:outline-none focus:border-[#ffd700] transition-colors"
              >
                <option v-for="mat in materials" :key="mat" :value="mat">{{ mat }}</option>
              </select>
            </div>
          </div>
          
          <button 
            @click="queryKnowledge" 
            class="w-full bg-gradient-to-r from-[#e0aaff] to-[#a0a0ff] text-[#1a0a2e] font-bold py-3 rounded-lg hover:scale-105 transition-transform shadow-lg"
          >
            🔮 查询知识
          </button>
        </div>
        
        <!-- 加载中 -->
        <div v-if="loading" class="text-center mt-6">
          <div class="w-12 h-12 border-4 border-[#e0aaff] border-t-[#ffd700] rounded-full animate-spin mx-auto"></div>
          <p class="text-[#e0aaff] mt-3">巫师正在翻阅魔法卷轴...</p>
        </div>
        
        <!-- 结果展示 -->
        <div v-if="results.length" class="mt-8 space-y-4">
          <h3 class="text-xl font-bold text-[#ffd700]">✨ 查询结果 ({{ results.length }} 条)</h3>
          
          <div v-for="(result, index) in results" :key="index" class="bg-[#1a0a2e]/50 rounded-xl p-5 border border-[#ffd700]/30">
            <div class="flex items-start justify-between mb-2">
              <span class="text-xs font-bold text-[#ffd700] bg-[#2d1b4e]/50 px-2 py-1 rounded">
                {{ result.type === 'param_knowledge' ? '📊 参数区间' : '📜 知识节点' }}
              </span>
              <span class="text-xs text-[#a0a0a0]">{{ result.type === 'param_knowledge' ? result.proc : result.label }}</span>
            </div>
            
            <div v-if="result.type === 'param_knowledge'" class="space-y-2">
              <p class="text-lg font-bold text-[#e0aaff]">{{ result.param }} {{ result.unit }}</p>
              <p class="text-sm text-[#a0a0a0]">
                样本数: {{ result.samples }} | 材料: {{ result.material_group }}
              </p>
              <p class="font-mono text-[#ffd700] bg-[#1a0a2e]/30 rounded px-2 py-1">
                {{ formatInterval(result) }}
              </p>
              <p class="text-xs text-[#a0a0a0]">
                口径: 以 p25~p75 为可信区间，mean 受长尾拉偏
              </p>
            </div>
            
            <div v-else class="text-[#a0a0a0]">
              <p class="font-mono text-sm">{{ result.node_id }}</p>
            </div>
          </div>
        </div>
        
        <!-- 提示 -->
        <div v-if="!loading && !results.length" class="text-center mt-8 text-[#a0a0a0]">
          <p>✨ 输入关键词或选择工序，巫师将为您查找相关知识</p>
          <p class="text-sm mt-2">数据来自知识图谱聚合的真实历史数据</p>
        </div>
      </div>
    </div>
  </div>
</template>
