(() => {
  const qrControls = new Map()
  const boundQrControls = new WeakMap()
  const flipCards = new WeakSet()
  const shareContainers = new WeakSet()
  let reading
  let progress
  let progressFrame
  let shareLibrary
  let analyticsLoad
  let analyticsCache
  let analyticsUnavailableUntil = 0

  function activeNavigation () {
    const normalize = path => path.replace(/index\.html$/, '').replace(/\/+$/, '') || '/'
    const current = normalize(location.pathname)
    for (const nav of document.querySelectorAll('#menus, #sidebar-menus')) {
      const links = [...nav.querySelectorAll('.site-page[href]')]
      const matches = links.filter(link => {
        const path = normalize(link.pathname)
        const isCatalog = path.endsWith('/categories-tags') && /\/(categories|tags)(\/|$)/.test(current)
        return path === current || (path !== '/' && current.startsWith(path + '/')) || isCatalog
      })
      const active = matches.sort((a, b) => b.pathname.length - a.pathname.length)[0]
      links.forEach(link => {
        link.classList.toggle('is-current', link === active)
        if (link === active) link.setAttribute('aria-current', normalize(link.pathname) === current ? 'page' : 'location')
        else link.removeAttribute('aria-current')
      })
      nav.querySelectorAll('.menus_item > .group').forEach(button => {
        button.classList.toggle('is-current', !!active && button.parentElement === active.closest('.menus_item'))
      })
    }
  }

  function updateProgress () {
    progressFrame = null
    if (!reading || !progress) return
    const bounds = reading.getBoundingClientRect()
    const navHeight = progress.parentElement.offsetHeight
    const distance = Math.max(1, bounds.height - (window.innerHeight - navHeight))
    const amount = Math.max(0, Math.min(1, (navHeight - bounds.top) / distance))
    progress.style.setProperty('--reading-progress', amount)
  }

  function requestProgress () {
    if (reading && progressFrame == null) progressFrame = requestAnimationFrame(updateProgress)
  }

  function bindReading () {
    reading = document.querySelector('[data-reading-content]')
    progress = document.querySelector('#nav .reading-progress')
    requestProgress()
  }

  function bindFlipCards () {
    document.querySelectorAll('[data-flip-card]').forEach(card => {
      if (flipCards.has(card)) return
      flipCards.add(card)
      const button = card.querySelector('[data-flip-toggle]')
      const front = card.querySelector('[data-flip-front]')
      const back = card.querySelector('[data-flip-back]')
      let pinned = false
      let hovered = false
      let hoverDismissed = false

      function update () {
        const flipped = pinned || (hovered && !hoverDismissed)
        card.classList.toggle('is-flipped', flipped)
        button.setAttribute('aria-pressed', String(flipped))
        front.inert = flipped
        back.inert = !flipped
      }

      if (card.id === 'card-wechat') {
        card.addEventListener('pointerenter', event => {
          if (event.pointerType !== 'mouse') return
          hovered = true
          update()
        })
        card.addEventListener('pointerleave', event => {
          if (event.pointerType !== 'mouse') return
          hovered = false
          hoverDismissed = false
          update()
        })
      }

      button.addEventListener('click', () => {
        pinned = !pinned
        hoverDismissed = !pinned && hovered
        update()
      })
    })
  }

  function bindQrPopovers () {
    document.querySelectorAll('[data-qr-popover]').forEach(popover => {
      if (boundQrControls.has(popover)) {
        qrControls.set(popover, boundQrControls.get(popover))
        return
      }
      const trigger = popover.querySelector('[data-qr-trigger]')
      const panel = popover.querySelector('[data-qr-panel]')
      let pinned = false
      let dismissed = false
      let hovered = false

      const setOpen = open => {
        trigger.setAttribute('aria-expanded', String(open))
        popover.classList.toggle('is-open', open)
        panel.hidden = !open
      }

      const close = (returnFocus = false) => {
        pinned = false
        dismissed = hovered
        setOpen(false)
        if (returnFocus) trigger.focus()
      }

      popover.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return
        hovered = true
        if (!dismissed) setOpen(true)
      })
      popover.addEventListener('pointerleave', () => {
        hovered = false
        dismissed = false
        if (!pinned) setOpen(false)
      })
      trigger.addEventListener('click', () => {
        if (pinned) close()
        else {
          qrControls.forEach((closeOther, other) => { if (other !== popover) closeOther() })
          pinned = true
          dismissed = false
          setOpen(true)
        }
      })
      qrControls.set(popover, close)
      boundQrControls.set(popover, close)
    })
  }

  function bindEnvelope () {
    const envelope = document.querySelector('.type-comments #form-wrap')
    if (!envelope || envelope.parentElement.querySelector('.envelope-toggle')) return
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'envelope-toggle'
    button.setAttribute('aria-controls', 'form-wrap')
    envelope.before(button)
    let pinned = false
    let hovered = false

    function setOpen (open) {
      envelope.classList.toggle('is-open', open)
      button.setAttribute('aria-expanded', String(open))
      button.textContent = open ? '合上信封' : '打开信封'
    }

    envelope.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return
      hovered = true
      setOpen(true)
    })
    envelope.addEventListener('pointerleave', () => {
      hovered = false
      setOpen(pinned)
    })
    button.addEventListener('click', () => {
      pinned = !pinned
      setOpen(pinned || hovered)
    })

    const illustration = envelope.querySelector('.headerimg')
    if (illustration) illustration.alt = '紫罗兰信笺插画'
    envelope.querySelectorAll('#beforeimg, #afterimg, .bottomimg').forEach(image => { image.alt = '' })
    setOpen(false)
  }

  function bindShare () {
    for (const container of document.querySelectorAll('[data-share-script]')) {
      if (shareContainers.has(container)) continue
      shareContainers.add(container)
      if (!shareLibrary) {
        shareLibrary = Promise.all([
          window.socialShare || window.btf.getScript(container.dataset.shareScript),
          document.getElementById('ink-share-style') || window.btf.getCSS(container.dataset.shareStyle, 'ink-share-style')
        ]).catch(() => { shareLibrary = null })
      }
      shareLibrary.then(() => {
        if (container.isConnected && !container.childElementCount && typeof window.socialShare === 'function') {
          window.socialShare(container)
        }
      })
    }
  }

  function loadAnalytics (id) {
    if (analyticsCache || analyticsLoad || Date.now() < analyticsUnavailableUntil) return analyticsLoad
    analyticsLoad = new Promise(resolve => {
      // The provider locates its insertion point by this ID, so keep a single loader for all cards.
      const staging = document.createElement('div')
      staging.hidden = true
      const script = document.createElement('script')
      script.id = 'LA-DATA-WIDGET'
      script.crossOrigin = 'anonymous'
      const url = new URL('https://v6-widget.51.la/v6/' + encodeURIComponent(id) + '/quote.js')
      url.searchParams.set('col', 'true')
      url.searchParams.set('theme', '#1E4D4F,#1B2A2C,#4A5E60,#1E4D4F,#FFFFFF,#2F7A6D,12')
      script.src = url.href
      const timeout = setTimeout(finish, 8000)

      function finish () {
        clearTimeout(timeout)
        script.removeEventListener('load', finish)
        script.removeEventListener('error', finish)
        const widget = staging.querySelector('.la-data-widget__container')
        if (widget) {
          widget.removeAttribute('style')
          widget.querySelectorAll('p, span').forEach(element => { element.removeAttribute('style') })
          analyticsCache = widget
        } else {
          analyticsUnavailableUntil = Date.now() + 60 * 1000
        }
        staging.remove()
        analyticsLoad = null
        resolve()
      }

      script.addEventListener('load', finish, { once: true })
      script.addEventListener('error', finish, { once: true })
      staging.append(script)
      document.body.append(staging)
    })
    return analyticsLoad
  }

  async function bindAnalytics () {
    const cards = [...document.querySelectorAll('[data-analytics-id]')]
    if (!cards.length) return
    await loadAnalytics(cards[0].dataset.analyticsId)
    for (const card of cards) {
      if (!card.isConnected || card.querySelector('.la-data-widget__container')) continue
      if (analyticsCache) card.replaceChildren(analyticsCache.cloneNode(true))
      else {
        const status = card.querySelector('[role="status"]')
        if (status) status.textContent = '51LA 访问统计暂不可用。'
      }
    }
  }

  function init () {
    activeNavigation()
    bindReading()
    bindFlipCards()
    bindQrPopovers()
    bindEnvelope()
    bindShare()
    bindAnalytics()
  }

  document.addEventListener('click', event => {
    qrControls.forEach((close, popover) => { if (!popover.contains(event.target)) close() })
  })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    qrControls.forEach((close, popover) => {
      if (popover.classList.contains('is-open')) close(popover.contains(document.activeElement))
    })
  })

  window.addEventListener('scroll', requestProgress, { passive: true })
  window.addEventListener('resize', requestProgress, { passive: true })
  window.addEventListener('load', requestProgress, { once: true })
  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:send', () => {
    if (progressFrame != null) cancelAnimationFrame(progressFrame)
    progressFrame = null
    progress?.style.removeProperty('--reading-progress')
    reading = progress = null
    qrControls.forEach(close => close())
    qrControls.clear()
  })
})()
