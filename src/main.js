import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'

import App from './App.vue'
import './assets/main.css'

// 全局错误处理
const app = createApp(App)

app.config.errorHandler = (err, instance, info) => {
  console.error('[SageGraph] Vue Error:', err, info)
}

// 安装插件
app.use(createPinia())
app.use(router)

// 挂载应用
app.mount('#app')

// 启动时检查后端服务
async function checkBackend() {
  try {
    const response = await fetch('/api/health')
    if (response.ok) {
      console.log('[SageGraph] 后端服务正常')
      // 构建图谱
      const buildResponse = await fetch('/api/graph/build')
      if (buildResponse.ok) {
        const data = await buildResponse.json()
        console.log('[SageGraph] 图谱构建完成:', data.stats)
      }
    }
  } catch (e) {
    console.warn('[SageGraph] 后端服务检查失败:', e.message)
  }
}

// 启动时检查
checkBackend()
