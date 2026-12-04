// 魔法粒子效果系统
import { ref, onMounted, onBeforeUnmount } from 'vue'

export function useMagicParticles(containerId = 'app') {
  const canvas = ref(null)
  let ctx = null
  let particles = []
  let animationId = null
  
  const init = () => {
    const container = document.getElementById(containerId)
    if (!container) return
    
    canvas.value = document.createElement('canvas')
    canvas.value.style.position = 'fixed'
    canvas.value.style.top = '0'
    canvas.value.style.left = '0'
    canvas.value.style.width = '100%'
    canvas.value.style.height = '100%'
    canvas.value.style.pointerEvents = 'none'
    canvas.value.style.zIndex = '0'
    
    container.insertBefore(canvas.value, container.firstChild)
    
    ctx = canvas.value.getContext('2d')
    resize()
    
    // 创建粒子
    createParticles()
    
    // 开始动画
    animate()
  }
  
  const resize = () => {
    if (canvas.value) {
      canvas.value.width = window.innerWidth
      canvas.value.height = window.innerHeight
    }
  }
  
  const createParticles = () => {
    particles = []
    const particleCount = Math.floor(window.innerWidth / 20)
    
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 1,
        vy: (Math.random() - 0.5) * 1,
        size: Math.random() * 3 + 1,
        color: Math.random() > 0.5 ? '#ffd700' : '#e0aaff',
        opacity: Math.random() * 0.5 + 0.2,
        life: Math.random() * 100 + 50,
        maxLife: Math.random() * 100 + 50
      })
    }
  }
  
  const animate = () => {
    if (!ctx || !canvas.value) return
    
    ctx.clearRect(0, 0, canvas.value.width, canvas.value.height)
    
    particles.forEach((p, i) => {
      // 移动
      p.x += p.vx
      p.y += p.vy
      
      // 边界反弹
      if (p.x < 0 || p.x > canvas.value.width) p.vx *= -1
      if (p.y < 0 || p.y > canvas.value.height) p.vy *= -1
      
      // 生命值减少
      p.life--
      
      // 重置生命
      if (p.life <= 0) {
        p.x = Math.random() * canvas.value.width
        p.y = Math.random() * canvas.value.height
        p.life = p.maxLife
      }
      
      // 绘制粒子
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fillStyle = p.color
      ctx.globalAlpha = p.opacity * (p.life / p.maxLife)
      ctx.fill()
      
      // 添加辉光效果
      if (p.life > p.maxLife * 0.7) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.globalAlpha = p.opacity * 0.3 * (p.life / p.maxLife)
        ctx.fill()
      }
    })
    
    ctx.globalAlpha = 1
    animationId = requestAnimationFrame(animate)
  }
  
  const destroy = () => {
    if (animationId) {
      cancelAnimationFrame(animationId)
    }
    if (canvas.value && canvas.value.parentNode) {
      canvas.value.parentNode.removeChild(canvas.value)
    }
    canvas.value = null
  }
  
  onMounted(() => {
    init()
    window.addEventListener('resize', resize)
  })
  
  onBeforeUnmount(() => {
    destroy()
    window.removeEventListener('resize', resize)
  })
  
  return { init, destroy }
}

export default function installParticles(app) {
  app.directive('magic-particles', {
    mounted(el, binding) {
      const containerId = binding.value || 'app'
      useMagicParticles(containerId)
    }
  })
}
