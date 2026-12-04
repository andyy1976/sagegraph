import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'
import GraphVisualizer from '../views/GraphVisualizer.vue'
import KnowledgeExplorer from '../views/KnowledgeExplorer.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,
    meta: { title: '神秘工坊 - SageGraph' }
  },
  {
    path: '/graph',
    name: 'GraphVisualizer',
    component: GraphVisualizer,
    meta: { title: '知识图谱 - SageGraph' }
  },
  {
    path: '/explore',
    name: 'KnowledgeExplorer',
    component: KnowledgeExplorer,
    meta: { title: '知识探索 - SageGraph' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// 路由守卫 - 设置页面标题
router.beforeEach((to, from, next) => {
  const pageTitle = to.meta.title || '神秘工坊 - SageGraph'
  document.title = pageTitle
  next()
})

export default router
