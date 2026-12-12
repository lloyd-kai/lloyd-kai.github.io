(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let activeCarousel
  let disposeCarousel

  function init () {
    const carousel = document.getElementById('home-cover-carousel')
    if (!carousel || carousel === activeCarousel) return
    disposeCarousel?.()
    activeCarousel = carousel

    const slides = [...carousel.querySelectorAll('.home-cover-slide')]
    if (slides.length < 2) return

    const controls = new AbortController()
    const { signal } = controls
    const dots = [...carousel.querySelectorAll('.home-cover-dot')]
    const counter = carousel.querySelector('.home-cover-counter')
    const interval = Number(carousel.dataset.interval) || 5000
    const total = String(slides.length).padStart(2, '0')
    let current = Math.max(0, slides.findIndex(slide => slide.classList.contains('active')))
    let timer
    let hovered = carousel.matches(':hover')
    let touchStart
    let swipeTime = -Infinity

    function show (index) {
      current = (index + slides.length) % slides.length
      slides.forEach((slide, i) => {
        slide.classList.toggle('active', i === current)
        slide.inert = i !== current
      })
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === current)
        dot.setAttribute('aria-current', String(i === current))
      })
      counter.textContent = String(current + 1).padStart(2, '0') + ' / ' + total
    }

    function syncTimer () {
      clearInterval(timer)
      if (reducedMotion.matches || hovered || carousel.contains(document.activeElement) || document.hidden || !document.hasFocus()) return
      timer = setInterval(() => show(current + 1), interval)
    }

    function select (index) {
      show(index)
      syncTimer()
    }

    carousel.querySelector('.home-cover-prev').addEventListener('click', () => select(current - 1), { signal })
    carousel.querySelector('.home-cover-next').addEventListener('click', () => select(current + 1), { signal })
    dots.forEach((dot, index) => dot.addEventListener('click', () => select(index), { signal }))
    carousel.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      if (event.target.closest('.home-cover-slide')) carousel.focus()
      select(current + (event.key === 'ArrowRight' ? 1 : -1))
    }, { signal })

    carousel.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') {
        hovered = true
        syncTimer()
      }
    }, { signal })
    carousel.addEventListener('pointerleave', () => {
      hovered = false
      syncTimer()
    }, { signal })
    carousel.addEventListener('focusin', syncTimer, { signal })
    carousel.addEventListener('focusout', () => queueMicrotask(() => {
      if (!signal.aborted) syncTimer()
    }), { signal })
    carousel.addEventListener('touchstart', event => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null
    }, { signal, passive: true })
    carousel.addEventListener('touchend', event => {
      if (!touchStart) return
      const touch = event.changedTouches[0]
      const x = touch.clientX - touchStart.clientX
      const y = touch.clientY - touchStart.clientY
      touchStart = null
      if (Math.abs(x) < 40 || Math.abs(x) < Math.abs(y) * 1.25) return
      swipeTime = performance.now()
      select(current + (x < 0 ? 1 : -1))
    }, { signal, passive: true })
    carousel.addEventListener('click', event => {
      if (!event.target.closest('.home-cover-slide') || performance.now() - swipeTime > 400) return
      event.preventDefault()
      event.stopPropagation()
    }, { signal, capture: true })

    document.addEventListener('visibilitychange', syncTimer, { signal })
    window.addEventListener('blur', syncTimer, { signal })
    window.addEventListener('focus', syncTimer, { signal })
    reducedMotion.addEventListener('change', syncTimer, { signal })
    syncTimer()

    disposeCarousel = () => {
      clearInterval(timer)
      controls.abort()
    }
  }

  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:success', init)
  document.addEventListener('pjax:send', () => {
    disposeCarousel?.()
    activeCarousel = null
    disposeCarousel = null
  })
})()
