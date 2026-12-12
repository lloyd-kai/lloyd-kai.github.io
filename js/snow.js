(() => {
  function init () {
    const canvas = document.getElementById('snow')
    const context = canvas?.getContext('2d')
    if (!context) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarsePointer = window.matchMedia('(pointer: coarse)')
    let width = 0
    let height = 0
    let pointer
    let flakes = []
    let frame = null
    let lastDraw = 0

    function reset (flake, randomHeight = false) {
      flake.x = Math.random() * width
      flake.y = randomHeight ? Math.random() * height : -6
      flake.size = 0.65 + Math.random() * 1.45
      flake.speed = 0.55 + Math.random() * 0.8
      flake.alpha = 0.25 + Math.random() * 0.45
      flake.phase = Math.random() * Math.PI * 2
      flake.drift = 0
      return flake
    }

    function resize () {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      flakes = Array.from({ length: 40 }, () => reset({}, true))
    }

    function draw (timestamp) {
      frame = requestAnimationFrame(draw)
      if (timestamp - lastDraw < 30) return
      lastDraw = timestamp
      context.clearRect(0, 0, width, height)
      for (const flake of flakes) {
        if (pointer) {
          const dx = flake.x - pointer.x
          const dy = flake.y - pointer.y
          const distance = Math.hypot(dx, dy)
          if (distance > 0 && distance < 100) {
            flake.drift += (dx / distance) * (1 - distance / 100) * 0.32
          }
        }
        flake.drift *= 0.96
        flake.phase += 0.04
        flake.x += Math.cos(flake.phase) * 0.35 + flake.drift
        flake.y += flake.speed
        if (flake.y > height + 6 || flake.x < -6 || flake.x > width + 6) reset(flake)
        context.fillStyle = 'rgba(255,255,255,' + flake.alpha + ')'
        context.beginPath()
        context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
        context.fill()
      }
    }

    function syncAnimation () {
      const paused = document.hidden || document.documentElement.dataset.theme === 'dark' || reducedMotion.matches || coarsePointer.matches
      if (paused && frame !== null) {
        cancelAnimationFrame(frame)
        frame = null
        context.clearRect(0, 0, width, height)
      } else if (!paused && frame === null) {
        frame = requestAnimationFrame(draw)
      }
    }

    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', event => { pointer = { x: event.clientX, y: event.clientY } }, { passive: true })
    document.documentElement.addEventListener('pointerleave', () => { pointer = null })
    document.addEventListener('visibilitychange', syncAnimation)
    reducedMotion.addEventListener('change', syncAnimation)
    coarsePointer.addEventListener('change', syncAnimation)
    new MutationObserver(syncAnimation).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    resize()
    syncAnimation()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true })
  else init()
})()
