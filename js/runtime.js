(() => {
  if (window.__siteRuntimeInitialized) return
  window.__siteRuntimeInitialized = true

  let board = null
  let startTime = Number.NaN
  let timerId = null
  const pad = value => String(value).padStart(2, '0')

  function stop () {
    if (timerId !== null) {
      window.clearInterval(timerId)
      timerId = null
    }
  }

  function render () {
    if (!board || !Number.isFinite(startTime)) return
    const elapsed = Math.max(0, Math.floor((Date.now() - startTime) / 1000))
    const days = Math.floor(elapsed / 86400)
    const hours = pad(Math.floor(elapsed / 3600) % 24)
    const minutes = pad(Math.floor(elapsed / 60) % 60)
    const seconds = pad(elapsed % 60)
    board.textContent = '本站运行 ' + days + ' 天 ' + hours + ' 小时 ' + minutes + ' 分 ' + seconds + ' 秒'
  }

  function start () {
    if (document.hidden || !board || !Number.isFinite(startTime)) {
      stop()
      return
    }
    if (timerId === null) {
      timerId = window.setInterval(render, 1000)
    }
  }

  function handleVisibilityChange () {
    if (document.hidden) {
      stop()
    } else {
      render()
      start()
    }
  }

  function init () {
    board = document.getElementById('workboard')
    startTime = Date.parse(board?.dataset.started)
    if (!board || !Number.isFinite(startTime)) {
      stop()
      return
    }
    render()
    start()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true })
  } else {
    init()
  }
  document.addEventListener('pjax:send', stop)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', init)
})()
