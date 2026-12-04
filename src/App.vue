<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

// 状态
const is巫师模式 = ref(false)

// 加载动画
const isLoading = ref(true)

onMounted(() => {
  // 模拟加载完成
  setTimeout(() => {
    isLoading.value = false
  }, 1500)
})
</script>

<template>
  <div id="app" class="min-h-screen bg-gradient-to-br from-[#1a0a2e] via-[#2d1b4e] to-[#0f0518] text-[#e0e0e0] font-sans">
    <!-- 加载动画 -->
    <div v-if="isLoading" class="fixed inset-0 z-50 flex items-center justify-center bg-[#1a0a2e]">
      <div class="animate-spin rounded-full h-16 w-16 border-t-4 border-[#ffd700]"></div>
      <div class="ml-4 text-[#ffd700] text-xl animate-pulse">✨ 正在加载神秘工坊...</div>
    </div>
    
    <!-- 主内容区 -->
    <div v-show="!isLoading" class="min-h-screen">
      <router-view />
    </div>
    
    <!-- 底部装饰 -->
    <div class="fixed bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ffd700] via-[#e0aaff] to-[#ffd700] opacity-50"></div>
  </div>
</template>

<style scoped>
#app {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>
