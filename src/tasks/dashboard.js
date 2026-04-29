import { state } from './state.js'

// ── Dot grid background ──────────────────────────────────────
export function initDotGrid() {
  const canvas = document.getElementById('dot-canvas')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const SPACING = 26, R_BASE = 1, R_HOVER = 2.4, HOVER_R = 130
  const C_BASE = 'rgba(75, 81, 111, 0.35)'
  const C_HOVER = 'rgba(255, 255, 255, 1)'
  const C_MID = 'rgba(180, 200, 255, 0.6)'
  let mouse = { x: -9999, y: -9999 }, dpr = 1, dots = []

  function resize() {
    dpr = window.devicePixelRatio || 1
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    canvas.style.width = window.innerWidth + 'px'
    canvas.style.height = window.innerHeight + 'px'
    ctx.scale(dpr, dpr)
    dots = []
    for (let i = 0; i <= Math.ceil(window.innerWidth / SPACING); i++)
      for (let j = 0; j <= Math.ceil(window.innerHeight / SPACING); j++)
        dots.push({ x: i * SPACING, y: j * SPACING })
  }

  function lerp(a, b, t) { return a + (b - a) * t }
  function lerpColor(c1, c2, t) {
    const p = s => s.match(/[\d.]+/g).map(Number)
    const [a, b] = [p(c1), p(c2)]
    return `rgba(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))},${lerp(a[3], b[3], t).toFixed(3)})`
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr)
    for (const d of dots) {
      const dist = Math.hypot(d.x - mouse.x, d.y - mouse.y)
      let t = dist < HOVER_R ? (1 - dist / HOVER_R) ** 2 : 0
      const r = lerp(R_BASE, R_HOVER, t)
      const color = t > 0.6 ? C_HOVER
        : t > 0.15 ? lerpColor(C_MID, C_HOVER, (t - 0.15) / 0.45)
        : lerpColor(C_BASE, C_MID, t / 0.15)
      ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, Math.PI * 2)
      ctx.fillStyle = color; ctx.fill()
    }
    requestAnimationFrame(draw)
  }

  window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY })
  window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999 })
  window.addEventListener('resize', resize)
  resize(); draw()
}

// ── Upcoming events ──────────────────────────────────────────
export function renderUpcoming() {
  const root = document.getElementById('events')
  if (!root) return
  root.innerHTML = ''
  state.events.forEach(ev => {
    const div = document.createElement('div')
    div.className = 'event' + (ev.when === 'now' ? ' now' : '')
    div.innerHTML = `<div><div class="name">${ev.name}</div><div class="venue">@ ${ev.venue}</div></div><div class="time">${ev.time}</div>`
    root.appendChild(div)
  })
  const el = document.getElementById('upcoming-date')
  if (el) el.textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toLowerCase()
}

// ── ASCII donut (blanked) ────────────────────────────────────
export function renderActivity() {}

// ── System meters ────────────────────────────────────────────
const sys = { cpu: 32, ram: 58, net: 12 }
export function renderSystem() {
  const root = document.getElementById('system-meters')
  if (!root) return
  root.innerHTML = `
    <div class="meter cpu"><div class="label-row"><span class="name">cpu</span><span class="val" id="cpu-val">${sys.cpu}%</span></div><div class="bar-bg"><div class="bar-fill" id="cpu-bar" style="width:${sys.cpu}%"></div></div></div>
    <div class="meter ram"><div class="label-row"><span class="name">ram</span><span class="val" id="ram-val">${sys.ram}%</span></div><div class="bar-bg"><div class="bar-fill" id="ram-bar" style="width:${sys.ram}%"></div></div></div>
    <div class="meter net"><div class="label-row"><span class="name">net</span><span class="val" id="net-val">${sys.net} mb/s</span></div><div class="bar-bg"><div class="bar-fill" id="net-bar" style="width:${Math.min(sys.net * 4, 100)}%"></div></div></div>`
}
export function tickSystem() {
  sys.cpu = Math.max(8, Math.min(95, sys.cpu + (Math.random() - 0.5) * 14))
  sys.ram = Math.max(20, Math.min(92, sys.ram + (Math.random() - 0.5) * 6))
  sys.net = Math.max(0, Math.min(25, sys.net + (Math.random() - 0.5) * 4))
  const cv = document.getElementById('cpu-val'), cb = document.getElementById('cpu-bar')
  const rv = document.getElementById('ram-val'), rb = document.getElementById('ram-bar')
  const nv = document.getElementById('net-val'), nb = document.getElementById('net-bar')
  const cpuR = Math.round(sys.cpu), ramR = Math.round(sys.ram), netR = sys.net.toFixed(1)
  if (cv) { cv.textContent = cpuR + '%'; cb.style.width = cpuR + '%' }
  if (rv) { rv.textContent = ramR + '%'; rb.style.width = ramR + '%' }
  if (nv) { nv.textContent = netR + ' mb/s'; nb.style.width = Math.min(sys.net * 4, 100) + '%' }
}

// ── Tokens graph ─────────────────────────────────────────────
export function renderTokens() {
  const svg = document.getElementById('token-graph')
  if (!svg) return
  svg.innerHTML = ''
  const w = 200, h = 80
  for (let i = 1; i < 4; i++) {
    const y = (h / 4) * i
    svg.innerHTML += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#363a4f" stroke-width="0.5" stroke-dasharray="2,3"/>`
  }
  const inSeries = [40, 55, 30, 65, 50, 70, 60, 75, 68, 82, 78, 90]
  const outSeries = [20, 30, 22, 38, 28, 45, 35, 50, 42, 60, 55, 65]
  function makePath(arr, color) {
    const step = w / (arr.length - 1)
    const d = arr.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(h - (v / 100) * h).toFixed(1)}`).join(' ')
    svg.innerHTML += `<path d="${d} L${w},${h} L0,${h} Z" fill="${color}" opacity="0.15"/>`
    svg.innerHTML += `<path d="${d}" stroke="${color}" stroke-width="1.4" fill="none"/>`
  }
  makePath(inSeries, '#a6da95')
  makePath(outSeries, '#f5a97f')
}

// ── Status bar clock ─────────────────────────────────────────
const startTime = Date.now()
export function tickStatus() {
  const d = new Date()
  const time = document.getElementById('sb-time')
  const uptime = document.getElementById('sb-uptime')
  if (time) time.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
  if (uptime) {
    const up = Math.floor((Date.now() - startTime) / 1000)
    uptime.textContent = `up ${Math.floor(up / 60)}m${String(up % 60).padStart(2, '0')}s`
  }
}

// ── Resize handles ───────────────────────────────────────────
const SIZE_KEYS = {
  'top-row': 'dashboard.size.topRow',
  terminal: 'dashboard.size.terminal',
  habits: 'dashboard.size.habits',
}

export function applySavedSizes() {
  localStorage.removeItem('dashboard.size.kanban')
  const topRow = localStorage.getItem(SIZE_KEYS['top-row'])
  if (topRow) document.documentElement.style.setProperty('--top-row', topRow + 'px')
  const terminal = localStorage.getItem(SIZE_KEYS.terminal)
  if (terminal) document.documentElement.style.setProperty('--terminal-row', terminal + 'px')
  const habits = localStorage.getItem(SIZE_KEYS.habits)
  if (habits) { const el = document.querySelector('.habits'); if (el) el.style.height = habits + 'px' }
}

export function initResizeHandles() {
  document.querySelectorAll('.resize-handle').forEach(handle => {
    handle.addEventListener('mousedown', e => {
      e.preventDefault()
      const type = handle.dataset.resize
      if (type === 'kanban') return
      const startY = e.clientY
      let startSize = 0, target = null
      const getCssVar = (v, def) => parseInt(getComputedStyle(document.documentElement).getPropertyValue(v).trim() || def, 10)
      if (type === 'top-row') startSize = getCssVar('--top-row', '160')
      else if (type === 'terminal') startSize = getCssVar('--terminal-row', '200')
      else if (type === 'habits') { target = document.querySelector('.habits'); startSize = target?.getBoundingClientRect().height || 200 }

      function onMove(ev) {
        // terminal handle is at top: drag up = bigger, drag down = smaller
        const delta = type === 'terminal' ? -(ev.clientY - startY) : (ev.clientY - startY)
        const next = Math.max(120, startSize + delta)
        if (type === 'top-row') { document.documentElement.style.setProperty('--top-row', next + 'px'); localStorage.setItem(SIZE_KEYS['top-row'], next) }
        else if (type === 'terminal') { document.documentElement.style.setProperty('--terminal-row', next + 'px'); localStorage.setItem(SIZE_KEYS.terminal, next) }
        else if (target) { target.style.height = next + 'px'; localStorage.setItem(SIZE_KEYS[type], next) }
      }
      function onUp() { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onUp)
    })
  })
}

// ── Zoom ─────────────────────────────────────────────────────
const ZOOM_KEY = 'dashboard.zoom'
export function handleZoomKey(key) {
  const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1
  const next = key === '+' || key === '=' ? Math.min(1.4, cur + 0.05)
    : key === '-' ? Math.max(0.8, cur - 0.05) : 1
  document.documentElement.style.setProperty('--zoom', next.toFixed(2))
  localStorage.setItem(ZOOM_KEY, next.toFixed(2))
}
export function applySavedZoom() {
  const z = parseFloat(localStorage.getItem(ZOOM_KEY))
  if (!isNaN(z)) document.documentElement.style.setProperty('--zoom', z.toFixed(2))
}

// ── Nav key flash ────────────────────────────────────────────
export function flashKey(k) {
  const el = document.querySelector(`[data-key="${k}"]`)
  if (!el) return
  el.classList.add('pressed')
  setTimeout(() => el.classList.remove('pressed'), 120)
}

// ── Top panel drag reorder ───────────────────────────────────
const TOP_ORDER_KEY = 'dashboard.topPanelOrder'

export function applyTopPanelOrder() {
  const saved = localStorage.getItem(TOP_ORDER_KEY)
  if (!saved) return
  try {
    const order = JSON.parse(saved)
    const container = document.querySelector('.top-panels')
    if (!container) return
    order.forEach(name => {
      const el = container.querySelector(`[data-top-panel="${name}"]`)
      if (el) container.appendChild(el)
    })
  } catch {}
}

export function initTopPanelDrag() {
  const container = document.querySelector('.top-panels')
  if (!container) return
  let dragEl = null

  container.querySelectorAll('[data-top-panel]').forEach(el => {
    el.setAttribute('draggable', 'true')

    el.addEventListener('dragstart', e => {
      dragEl = el
      e.dataTransfer.effectAllowed = 'move'
      requestAnimationFrame(() => el.classList.add('tp-dragging'))
    })

    el.addEventListener('dragend', () => {
      el.classList.remove('tp-dragging')
      container.querySelectorAll('[data-top-panel]').forEach(p => p.classList.remove('tp-over'))
      dragEl = null
      const order = Array.from(container.querySelectorAll('[data-top-panel]')).map(p => p.dataset.topPanel)
      localStorage.setItem(TOP_ORDER_KEY, JSON.stringify(order))
    })

    el.addEventListener('dragover', e => {
      e.preventDefault()
      if (!dragEl || dragEl === el) return
      container.querySelectorAll('[data-top-panel]').forEach(p => p.classList.remove('tp-over'))
      el.classList.add('tp-over')
      const rect = el.getBoundingClientRect()
      if (e.clientX < rect.left + rect.width / 2) container.insertBefore(dragEl, el)
      else container.insertBefore(dragEl, el.nextElementSibling)
    })

    el.addEventListener('dragleave', () => el.classList.remove('tp-over'))
    el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('tp-over') })
  })
}
