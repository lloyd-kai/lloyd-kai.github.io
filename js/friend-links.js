(() => {
  const cachePrefix = 'friend-link-meta:v2:'
  const cacheMaxAge = 7 * 24 * 60 * 60 * 1000
  const retryDelay = 60 * 1000
  const pending = new Map()
  const lastFailure = new Map()
  const initialized = new WeakSet()
  const avatarSelector = '.flink-item-icon img, .ft-friend-avatar, .link-card__avatar'

  function httpUrl (value) {
    try {
      const url = new URL(value)
      return /^https?:$/.test(url.protocol) ? url : null
    } catch {
      return null
    }
  }

  function readCache (link) {
    try {
      const cached = JSON.parse(localStorage.getItem(cachePrefix + link) || 'null')
      if (cached && Date.now() - cached.time < cacheMaxAge) return cached.data
    } catch {}
    return null
  }

  function applyMeta (card, meta) {
    const fields = [
      ['autoName', '.flink-item-name, .ft-friend-name, .link-card__name', meta.name],
      ['autoDescr', '.flink-item-desc, .ft-friend-desc, .link-card__desc', meta.descr]
    ]
    for (const [flag, selector, value] of fields) {
      if (card.dataset[flag] !== 'true' || !value) continue
      card.querySelectorAll(selector).forEach(element => {
        element.textContent = value
        element.title = value
      })
    }

    if (card.dataset.autoAvatar === 'true' && meta.avatar) {
      card.querySelectorAll(avatarSelector).forEach(img => {
        img.dataset.metaAvatar = meta.avatar
        img.src = meta.avatar
      })
    }
  }

  function fetchMeta (link) {
    const cached = readCache(link)
    if (cached) return Promise.resolve(cached)
    if (pending.has(link)) return pending.get(link)
    if (Date.now() - (lastFailure.get(link) || 0) < retryDelay) return Promise.resolve(null)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 6000)
    const request = fetch('https://api.microlink.io/?url=' + encodeURIComponent(link), { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Friend metadata unavailable')
        return response.json()
      })
      .then(payload => {
        const data = payload.data || {}
        const meta = {
          name: data.title,
          descr: data.description,
          avatar: httpUrl(data.logo?.url || data.image?.url)?.href
        }
        if (meta.name || meta.descr || meta.avatar) {
          try {
            localStorage.setItem(cachePrefix + link, JSON.stringify({ time: Date.now(), data: meta }))
          } catch {}
        } else {
          lastFailure.set(link, Date.now())
        }
        return meta
      })
      .catch(() => {
        lastFailure.set(link, Date.now())
        return null
      })
      .finally(() => {
        clearTimeout(timeout)
        pending.delete(link)
      })
    pending.set(link, request)
    return request
  }

  function init () {
    document.querySelectorAll('[data-friend-link]').forEach(card => {
      if (initialized.has(card)) return
      initialized.add(card)
      const url = httpUrl(card.dataset.friendLink)
      if (!url) return
      const favicon = new URL('/favicon.ico', url).href
      card.querySelectorAll(avatarSelector).forEach(img => {
        const fallback = new URL(img.dataset.avatarFallback || '/img/friend_404.gif', location.href).href
        img.onerror = () => {
          if (img.src === fallback) return
          if (img.src === img.dataset.metaAvatar) {
            lastFailure.set(url.href, Date.now())
            try {
              localStorage.removeItem(cachePrefix + url.href)
            } catch {}
            delete img.dataset.metaAvatar
          }
          img.src = card.dataset.autoAvatar === 'true' && img.src !== favicon ? favicon : fallback
        }
      })
      if (!['autoName', 'autoDescr', 'autoAvatar'].some(flag => card.dataset[flag] === 'true')) return
      fetchMeta(url.href).then(meta => {
        if (meta && card.isConnected) applyMeta(card, meta)
      })
    })
  }

  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:success', init)
})()
