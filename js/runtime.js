(() => {
  let board
  let startTime
  const pad = value => String(value).padStart(2, '0')

  function render () {
    if (!board || !Number.isFinite(startTime)) return
    const elapsed = Math.max(0, Math.floor((new Date() - startTime) / 1000))
    const days = Math.floor(elapsed / 86400)
    const hours = pad(Math.floor(elapsed / 3600) % 24)
    const minutes = pad(Math.floor(elapsed / 60) % 60)
    const seconds = pad(elapsed % 60)
    board.textContent = '本站运行 ' + days + ' 天 ' + hours + ' 小时 ' + minutes + ' 分 ' + seconds + ' 秒'
  }

  function init () {
    board = document.getElementById('workboard')
    startTime = Date.parse(board?.dataset.started)
    render()
  }

  document.addEventListener('DOMContentLoaded', init, { once: true })
  document.addEventListener('pjax:complete', init)
  document.addEventListener('visibilitychange', render)
  setInterval(render, 1000)
})()
