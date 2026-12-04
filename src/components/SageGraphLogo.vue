<template>
  <div class="sagegraph-logo flex items-center justify-center">
    <div class="relative">
      <!-- 外层光环 -->
      <div class="absolute inset-0 rounded-full border-2 border-[#ffd700] opacity-30 animate-spin-slow"></div>
      <div class="absolute -inset-2 rounded-full border border-[#e0aaff] opacity-20 animate-pulse"></div>
      
      <!-- 中心图标 -->
      <div class="relative text-[#ffd700] text-6xl font-bold">
        <span class="inline-block animate-bounce" style="animation-delay: 0s">🎃</span>
        <span class="inline-block ml-2 text-4xl text-[#e0aaff]" style="vertical-align: middle;">SG</span>
      </div>
      
      <!-- 内层光环 -->
      <div class="absolute inset-1 rounded-full border border-[#a0a0a0] opacity-20"></div>
    </div>
  </div>
</template>

<script setup>
// SageGraph Logo 组件
</script>

<style scoped>
.sagegraph-logo {
  width: 120px;
  height: 120px;
}

.animate-spin-slow {
  animation: spin 8s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>
