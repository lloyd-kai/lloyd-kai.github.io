(() => {
  const hints = [
    ['nick', '输入 QQ 号自动获取头像'],
    ['mail', '回复将发送到此邮箱'],
    ['link', '读者可以通过昵称访问你的网站']
  ]
  let observer
  let timeout
  let host

  function disconnect () {
    observer?.disconnect()
    clearTimeout(timeout)
    observer = null
    host = null
  }

  function init () {
    const container = document.getElementById('twikoo-wrap')
    if (!container) return
    const setPlaceholders = () => hints.map(([field, hint], index) => {
      const input = container.querySelector('input[name="' + field + '"], .tk-meta-input:nth-child(' + (index + 1) + ') input')
      if (!input) return false
      input.placeholder = hint
      return true
    }).every(Boolean)

    if (setPlaceholders()) {
      disconnect()
      return
    }
    if (host === container) return

    disconnect()
    host = container
    observer = new MutationObserver(() => {
      if (setPlaceholders()) disconnect()
    })
    observer.observe(container, { childList: true, subtree: true })
    timeout = setTimeout(disconnect, 10000)
  }

  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:success', init)
  document.addEventListener('twikoo:ready', init)
  document.addEventListener('pjax:send', disconnect)
})()
