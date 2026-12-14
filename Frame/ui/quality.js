// Catalogue quality describes the source supplied, not the player's current bitrate.
// VidSrc's show endpoint reports the best release across the series. Never copy
// that value to individual episodes, which have their own independent endpoint.
(() => {
  'use strict'
  const values = ['4K', 'HD', 'SD', 'CAM', 'Unknown']
  const cacheName = 'frame.quality.v1'
  const overrideName = 'frame.quality.labels.v1'
  const hour = 3600000
  const pending = new Map(), queue = [], retryAt = new Map()
  let active = 0, saveTimer, changeTimer

  function readMap(name) {
    try { return new Map(JSON.parse(localStorage.getItem(name) || '[]')) }
    catch { return new Map() }
  }
  const cache = readMap(cacheName), overrides = readMap(overrideName)
  function flush() {
    clearTimeout(saveTimer)
    try { localStorage.setItem(cacheName, JSON.stringify([...cache])) }
    catch { /* Storage is full. Keep the in-memory result. */ }
  }
  window.addEventListener('pagehide', flush)

  function normalize(raw) {
    const label = String(raw || '').trim().toUpperCase()
    if (/CAM|TELESYNC|\b(?:HD)?TS\b/.test(label)) return 'CAM'
    if (/2160|4K|UHD/.test(label)) return '4K'
    if (/720|1080|1440|^(?:FULL |F)?HD$/.test(label)) return 'HD'
    if (/DVD|480|576|360|240|^SD$/.test(label)) return 'SD'
    return 'Unknown'
  }
  function identity(m, v, source) {
    if (!source || source === 'auto') source = v?.yt || m.id.startsWith('ary-') ? 'youtube' : 'vidsrc'
    return [source, m.id, v?.season ?? '', v?.episode ?? '', v?.part ?? ''].join(':')
  }
  function qualityOf(m, v, source) {
    const id = identity(m, v, source)
    return overrides.get(id) || cache.get(id)?.label || 'Unknown'
  }
  function qualityAvailable(m, v, source) {
    const entry = cache.get(identity(m, v, source))
    if (!entry || Date.now() - entry.at > (entry.missing ? hour : 12 * hour)) return null
    return !entry.missing
  }
  async function checkQuality(m, v, source) {
    await lookup(m, v, source)
    return qualityAvailable(m, v, source)
  }
  function notify() {
    clearTimeout(changeTimer)
    changeTimer = setTimeout(() => window.dispatchEvent(new Event('qualitychange')), 180)
  }
  function update(id) {
    for (const node of document.querySelectorAll('[data-quality-key]')) {
      if (node.dataset.qualityKey === id) node.refreshQuality()
    }
    notify()
  }
  function recordQuality(m, v, source, raw, missing = false) {
    const id = identity(m, v, source)
    const label = normalize(raw), changed = cache.get(id)?.label !== label || cache.get(id)?.missing !== missing
    cache.delete(id)
    cache.set(id, {label, raw: String(raw ?? '').slice(0, 24), at: Date.now(), missing})
    if (cache.size > 4000) cache.delete(cache.keys().next().value)
    clearTimeout(saveTimer)
    saveTimer = setTimeout(flush, 350)
    if (changed) update(id)
  }

  function routeFor(m, v, id) {
    if (!id.startsWith('vidsrc:') || !/^tt\d{5,12}$/.test(m.id)) return
    if (!v) return 'info/' + (m.type === 'series' ? 'tv/' : 'movie/') + m.id + '.json'
    if (![v.season, v.episode].every(n => /^\d{1,5}$/.test(n))) return
    return 'info/tv/' + m.id + '/' + v.season + '/' + v.episode + '.json'
  }
  function pump() {
    while (active < 3 && queue.length) {
      const job = queue.shift()
      if (job.nodes.length && !job.nodes.some(n => n.isConnected)) {
        pending.delete(job.id)
        job.resolve()
        continue
      }
      active++
      job.run().finally(() => {
        pending.delete(job.id)
        active--
        job.resolve()
        pump()
      })
    }
  }
  function lookup(m, v, source, node) {
    const id = identity(m, v, source)
    const route = routeFor(m, v, id)
    if (!route || overrides.has(id) || retryAt.get(id) > Date.now()) return
    const old = cache.get(id)
    if (old && Date.now() - old.at < (old.missing || old.label === 'CAM' ? hour : 12 * hour)) return
    const current = pending.get(id)
    if (current) {
      if (!node) current.nodes = []
      else if (current.nodes.length) current.nodes.push(node)
      return current.promise
    }
    const job = Promise.withResolvers()
    job.id = id
    job.nodes = node ? [node] : []
    job.run = async () => {
      try {
        const info = await request(route)
        if (info?.status_code === 404) {
          recordQuality(m, v, source, '', true)
          return
        }
        if (info.imdb_id !== m.id || (v && (+info.season !== +v.season || +info.episode !== +v.episode))) {
          throw Error('Different title or episode')
        }
        recordQuality(m, v, source, info.quality)
      } catch {
        // Do not replace a previous answer with guesses on an outage.
        retryAt.set(id, Date.now() + 15 * 60000)
      }
    }
    pending.set(id, job)
    if (node?.tagName === 'LABEL') queue.unshift(job)
    else queue.push(job)
    pump()
    return job.promise
  }
  function loadQuality(list = []) {
    return Promise.all(list.slice(0, 48).map(m => lookup(m)))
  }
  const observer = new IntersectionObserver(changes => {
    for (const {target, isIntersecting} of changes) {
      if (!target.isConnected || isIntersecting) observer.unobserve(target)
      if (target.isConnected && isIntersecting) target.lookupQuality()
    }
  })
  function bind(node, m, v, source, paint) {
    const id = identity(m, v, source)
    node.dataset.qualityKey = id
    node.lookupQuality = () => lookup(m, v, source, node)
    node.refreshQuality = () => {
      const manual = overrides.get(id), cached = cache.get(id)
      const automatic = cached?.label || 'Unknown'
      node.dataset.quality = manual || automatic
      const scope = v ? 'episode' : m.type === 'series' ? 'series (best available)' : 'movie'
      const origin = id.startsWith('vidsrc:') ? 'VidSrc' : 'Video'
      node.title = manual ? 'Your label for this source and ' + scope :
        cached?.missing ? 'This source does not list this ' + scope :
        automatic === 'Unknown' ? 'No confirmed quality for this source and ' + scope :
        origin + ' · ' + cached.raw + ' · ' + scope
      paint(manual, automatic)
    }
    node.refreshQuality()
    observer.observe(node)
    return node
  }
  function qualityBadge(m, v, source) {
    const badge = document.createElement('span')
    badge.className = 'quality-badge'
    return bind(badge, m, v, source, (manual, auto) => {
      badge.textContent = manual || auto
    })
  }
  function qualityControl(m, v, source) {
    const id = identity(m, v, source)
    const label = document.createElement('label')
    label.className = 'quality-control'
    const select = document.createElement('select')
    select.setAttribute('aria-label', 'Source quality label')
    select.add(new Option('Auto', ''))
    for (const value of values) select.add(new Option(value, value))
    label.append('Quality ', select)
    select.onchange = () => {
      if (select.value) overrides.set(id, select.value)
      else overrides.delete(id)
      try { localStorage.setItem(overrideName, JSON.stringify([...overrides])) }
      catch { /* Retain this session's selection. */ }
      update(id)
      if (!select.value) label.lookupQuality()
    }
    return bind(label, m, v, source, (manual, auto) => {
      select.options[0].textContent = 'Auto · ' + auto
      select.value = manual || ''
    })
  }
  Object.assign(window, {qualityOf, qualityBadge, qualityControl, loadQuality, recordQuality,
    qualityAvailable, checkQuality})
})()
