import { state, saveState, escapeHtml } from './state.js'
import { selection } from './kanban.js'
import { emit } from '../core/eventbus.js'

let lastDTime = 0

export function renderHabits() {
  const root = document.getElementById('habit-list')
  if (!root) return
  root.innerHTML = ''
  state.habits.forEach((h, i) => {
    const div = document.createElement('div')
    div.className = 'habit-card' + (h.done ? ' done' : '') + (i === selection.habitIdx ? ' selected' : '')
    div.dataset.id = h.id
    div.innerHTML = `
      <div class="habit-name">${escapeHtml(h.name)}</div>
      <div class="habit-streak-num">${h.streak}d</div>`
    div.addEventListener('click', e => {
      e.stopPropagation()
      selection.habitIdx = i
      emit('panel:focus', 'habits')
      renderHabits()
      emit('terminal:render', null)
    })
    root.appendChild(div)
  })

  // streak heatmap
  const streakRoot = document.getElementById('habit-streak')
  if (!streakRoot) return
  streakRoot.innerHTML = ''
  let fullDays = 0
  for (let i = 0; i < 7; i++) {
    const day = document.createElement('div')
    day.className = 'day'
    let fullCount = 0, partialCount = 0
    state.habits.forEach(h => {
      const v = (h.history || []).slice(-7)[i]
      if (v === 'full') fullCount++
      else if (v === 'partial') partialCount++
    })
    if (fullCount >= state.habits.length * 0.6) { day.classList.add('full'); fullDays++ }
    else if (fullCount + partialCount > 0) day.classList.add('partial')
    if (i === 6) day.classList.add('today')
    streakRoot.appendChild(day)
  }
  const pct = document.getElementById('streak-pct')
  if (pct) pct.textContent = Math.round((fullDays / 7) * 100) + '%'
  const doneCount = state.habits.filter(h => h.done).length
  const sbHabits = document.getElementById('sb-habits')
  if (sbHabits) sbHabits.textContent = `${doneCount}/${state.habits.length}`
  const meta = document.getElementById('habits-meta')
  if (meta) meta.textContent = `${doneCount}/${state.habits.length} done`
}

export async function handleHabitKey(e) {
  const key = { h: 'ArrowLeft', j: 'ArrowDown', k: 'ArrowUp', l: 'ArrowRight' }[e.key] ?? e.key
  if (key === 'ArrowUp') {
    e.preventDefault()
    selection.habitIdx = (selection.habitIdx - 1 + state.habits.length) % state.habits.length
  } else if (key === 'ArrowDown') {
    e.preventDefault()
    selection.habitIdx = (selection.habitIdx + 1) % state.habits.length
  } else if (key === 'Enter') {
    e.preventDefault()
    const h = state.habits[selection.habitIdx]
    if (!h.history || h.history.length !== 7) h.history = Array(7).fill('none')
    h.done = !h.done
    h.history[6] = h.done ? 'full' : 'none'
    if (h.done) burstFrom(document.querySelector(`.habit-card[data-id="${h.id}"]`))
    await saveState()
  } else if (e.key === 'd') {
    const now = Date.now()
    if (now - lastDTime < 400) {
      const h = state.habits[selection.habitIdx]
      if (h) {
        state.habits = state.habits.filter(x => x.id !== h.id)
        selection.habitIdx = Math.min(selection.habitIdx, state.habits.length - 1)
        lastDTime = 0
        await saveState()
      }
    } else {
      lastDTime = now
    }
  } else return
  renderHabits()
  emit('terminal:render', null)
}

function burstFrom(el) {
  if (!el) return
  const rect = el.getBoundingClientRect()
  const burst = document.createElement('div')
  burst.className = 'burst'
  burst.style.left = (rect.left + rect.width - 20) + 'px'
  burst.style.top = (rect.top + rect.height / 2) + 'px'
  document.body.appendChild(burst)
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div')
    p.className = 'particle'
    const angle = (i / 14) * Math.PI * 2
    const dist = 20 + Math.random() * 24
    p.style.setProperty('--dx', Math.cos(angle) * dist + 'px')
    p.style.setProperty('--dy', Math.sin(angle) * dist + 'px')
    p.style.background = ['#a6da95', '#8bd5ca', '#c6a0f6', '#f5bde6'][i % 4]
    burst.appendChild(p)
  }
  setTimeout(() => burst.remove(), 700)
}
