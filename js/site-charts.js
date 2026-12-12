(() => {
  let session
  let library

  function loadLibrary (url) {
    if (window.echarts) return Promise.resolve(window.echarts)
    if (!library) {
      library = window.btf.getScript(url).then(() => {
        if (!window.echarts) throw new Error('ECharts is unavailable')
        return window.echarts
      }).catch(error => {
        library = null
        throw error
      })
    }
    return library
  }

  function colors () {
    const style = getComputedStyle(document.documentElement)
    const read = name => style.getPropertyValue('--ink-' + name).trim()
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
    return {
      isDark,
      primary: read('primary'),
      accent: read('accent'),
      sky: read('sky'),
      rose: read('rose'),
      warm: read('warm'),
      text: read('text'),
      secondary: read('text-secondary'),
      surface: read('surface-strong'),
      border: read('border'),
      subtle: read('surface-subtle'),
      font: read('font-sans')
    }
  }

  function optionsFor (key, data, palette, width, height, intervals) {
    const { isDark, primary, accent, sky, rose, warm, text, secondary, surface, border, subtle, font } = palette
    const small = width < (key === 'calendar' ? 570 : 405)
    const seriesColors = isDark
      ? [sky, rose, accent, warm, '#9A90F0', '#74C7E5', '#EB86BE', '#66CC8A', '#7394E2']
      : [sky, rose, accent, warm, '#7C6FD6', '#5CA9E6', '#D86BA6', '#4BA86B', '#5273B8']
    const base = {
      animation: false,
      color: seriesColors,
      textStyle: { color: text, fontFamily: font },
      tooltip: {
        confine: true,
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: text }
      }
    }
    const axis = {
      axisLabel: { color: secondary, fontSize: 11 },
      axisLine: { lineStyle: { color: border } },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: border } }
    }

    switch (key) {
      case 'calendar':
        return {
          ...base,
          tooltip: { ...base.tooltip, formatter: entry => entry.value[0] + ' · ' + entry.value[1] + ' 篇' },
          visualMap: {
            min: 0,
            max: Math.max(1, ...data.days.map(pair => pair[1])),
            orient: 'horizontal',
            left: 'center',
            bottom: 0,
            text: ['多', '少'],
            textStyle: { color: secondary },
            inRange: { color: [subtle, sky, primary] }
          },
          calendar: {
            range: data.range,
            orient: small ? 'vertical' : 'horizontal',
            cellSize: small ? ['auto', Math.max(6, Math.floor((height - 70) / 54))] : ['auto', 20],
            top: small ? 26 : 45,
            left: small ? 45 : 40,
            right: small ? 18 : 20,
            itemStyle: { color: subtle, borderColor: border },
            splitLine: { lineStyle: { color: border, width: 1 } },
            monthLabel: { nameMap: 'cn', color: secondary, fontSize: 10 },
            dayLabel: { nameMap: 'cn', color: secondary, firstDay: 1, fontSize: 10 },
            yearLabel: { show: false }
          },
          series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: data.days }]
        }
      case 'months':
        return {
          ...base,
          grid: { left: 18, right: 16, top: 22, bottom: 8, containLabel: true },
          tooltip: { ...base.tooltip, trigger: 'axis' },
          xAxis: { ...axis, type: 'category', axisLabel: { ...axis.axisLabel, interval: intervals.months }, data: data.months.map(pair => pair[0]) },
          yAxis: { ...axis, type: 'value', minInterval: 1 },
          series: [{ type: 'line', name: '发布篇数', data: data.months.map(pair => pair[1]), symbolSize: 7, itemStyle: { color: sky }, areaStyle: { color: subtle }, lineStyle: { color: sky } }]
        }
      case 'tags': {
        const tags = [...data.tags].reverse()
        return {
          ...base,
          grid: { left: 12, right: 26, top: 15, bottom: 8, containLabel: true },
          tooltip: { ...base.tooltip, trigger: 'axis' },
          xAxis: { ...axis, type: 'value', minInterval: 1, interval: intervals.tags || undefined },
          yAxis: { ...axis, type: 'category', data: tags.map(tag => tag.name) },
          series: [{ type: 'bar', name: '文章', data: tags.map(tag => tag.value), barMaxWidth: 14, itemStyle: { color: sky, barBorderRadius: [0, 5, 5, 0] } }]
        }
      }
      case 'categories':
        return {
          ...base,
          tooltip: { ...base.tooltip, trigger: 'item', formatter: '{b} · {c} 篇' },
          series: [{
            type: 'pie',
            radius: ['36%', small ? '61%' : '68%'],
            data: data.categories,
            label: { color: secondary, formatter: entry => shorten(entry.name, small ? 6 : 12) },
            labelLine: { length: 8, length2: 6, lineStyle: { color: secondary } }
          }]
        }
      case 'radar': {
        const categories = data.categories
        const max = Math.ceil(Math.max(1, ...categories.map(category => category.value)) * 1.2)
        return {
          ...base,
          tooltip: { ...base.tooltip, trigger: 'item' },
          radar: {
            radius: small ? '55%' : '61%',
            indicator: categories.map(category => ({ name: shorten(category.name, small ? 6 : 12), max })),
            name: { textStyle: { color: secondary, fontSize: 11 } },
            axisLine: { lineStyle: { color: border } },
            splitLine: { lineStyle: { color: border } },
            splitArea: { areaStyle: { color: ['transparent', subtle] } }
          },
          series: [{ type: 'radar', data: [{ name: '分类文章数', value: categories.map(category => category.value) }], areaStyle: { color: accent, opacity: 0.18 } }]
        }
      }
      default:
        return base
    }
  }

  function shorten (name, length) {
    return name.length > length ? name.slice(0, length - 1) + '…' : name
  }

  async function init () {
    const grid = document.querySelector('[data-charts-src]')
    if (!grid || session?.grid === grid) return
    teardown()
    const active = { grid, charts: new Map() }
    session = active

    try {
      const data = JSON.parse(grid.dataset.chartData)
      const echarts = await loadLibrary(grid.dataset.chartsSrc)
      if (session !== active || !grid.isConnected) return
      const intervals = { months: Number(grid.dataset.postAxisInterval) || 0, tags: Number(grid.dataset.tagAxisInterval) || 0 }

      function render (element, entry, palette, force = false) {
        const { clientWidth, clientHeight } = element
        if (!force && entry.width === clientWidth && entry.height === clientHeight) return
        entry.width = clientWidth
        entry.height = clientHeight
        entry.chart.resize()
        entry.chart.setOption(optionsFor(element.dataset.chart, data, palette, clientWidth, clientHeight, intervals), true)
      }

      const palette = colors()
      for (const element of grid.querySelectorAll('[data-chart]')) {
        const entry = { chart: echarts.init(element) }
        active.charts.set(element, entry)
        render(element, entry, palette)
        element.nextElementSibling.hidden = true
      }

      const resize = () => {
        if (session !== active) return
        const nextPalette = colors()
        active.charts.forEach((chart, element) => render(element, chart, nextPalette))
      }

      if (typeof ResizeObserver === 'function') {
        active.resizeObserver = new ResizeObserver(resize)
        active.charts.forEach((chart, element) => active.resizeObserver.observe(element))
      } else {
        active.onResize = resize
        window.addEventListener('resize', resize)
      }

      active.themeObserver = new MutationObserver(() => {
        if (session !== active) return
        const nextPalette = colors()
        active.charts.forEach((entry, element) => render(element, entry, nextPalette, true))
      })
      active.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    } catch (error) {
      if (session !== active) return
      teardown()
      grid.querySelectorAll('.stats-chart-status').forEach(status => {
        status.hidden = false
        status.textContent = '图表暂时无法加载，请稍后重试。'
      })
    }
  }

  function teardown () {
    if (!session) return
    session.resizeObserver?.disconnect()
    session.themeObserver?.disconnect()
    if (session.onResize) window.removeEventListener('resize', session.onResize)
    session.charts.forEach(entry => entry.chart.dispose())
    session = null
  }

  document.addEventListener('DOMContentLoaded', init)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:send', teardown)
})()
