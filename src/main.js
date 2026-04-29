import './style.css'
import { on, emit } from './core/eventbus.js'
import { register, init as initRouter, navigate } from './core/router.js'
import { initTheme } from './core/theme.js'
import { loadState, state, saveState } from './tasks/state.js'
import { renderKanban, selection, handleKanbanKey } from './tasks/kanban.js'
import { renderHabits, handleHabitKey } from './tasks/habits.js'
import { renderTerminal, handleTerminalKey, setFocusedPanel, getFocusedPanel } from './tasks/terminal.js'
import { initNotes, closeNotes, isNotesOpen, updateNotesForCard } from './tasks/notes.js'
import {
  initDotGrid, renderUpcoming, renderActivity, renderSystem, renderTokens,
  tickSystem, tickStatus, applySavedSizes, applySavedZoom, initResizeHandles,
  handleZoomKey, flashKey, initTopPanelDrag, applyTopPanelOrder,
} from './tasks/dashboard.js'
import { renderVaultPage } from './vault/index.js'

const PANEL_ORDER = ['kanban', 'habits', 'terminal', 'upcoming', 'activity', 'system', 'tokens', 'nav']

// ── Pages ────────────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === id))
}

// ── Dashboard route ──────────────────────────────────────────
register('/', () => {
  showPage('page-dashboard')
  renderAll()
  setFocusedPanel('kanban')
})

// ── Vault routes ─────────────────────────────────────────────
register('/vault', () => { showPage('page-vault'); renderVaultPage() })
register('/vault/:tab', (p) => { showPage('page-vault'); renderVaultPage(p) })
register('/vault/:tab/:note', (p) => { showPage('page-vault'); renderVaultPage(p) })

// ── Panel focus via event bus ────────────────────────────────
on('panel:focus', name => setFocusedPanel(name))
on('terminal:render', () => renderTerminal())

// ── Click to focus panels ────────────────────────────────────
document.querySelectorAll('[data-panel]').forEach(el => {
  el.addEventListener('click', () => emit('panel:focus', el.dataset.panel))
})

// ── Keyboard ─────────────────────────────────────────────────
const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'])
document.addEventListener('keydown', e => {
  const active = document.activeElement
  if (active?.classList.contains('term-edit-input')) return
  // Notes panel handles its own keys via stopPropagation — nothing reaches here when it's open.

  if (e.ctrlKey && e.key === '`') {
    e.preventDefault()
    document.getElementById('page-dashboard')?.classList.toggle('terminal-hidden')
    return
  }
  if (e.ctrlKey && ['+', '=', '-', '0'].includes(e.key)) {
    e.preventDefault(); handleZoomKey(e.key); return
  }
  if (ARROW_KEYS.has(e.key)) flashKey(e.key)

  if (e.key === 'Tab') {
    e.preventDefault()
    const cur = PANEL_ORDER.indexOf(getFocusedPanel())
    const next = e.shiftKey ? (cur - 1 + PANEL_ORDER.length) % PANEL_ORDER.length : (cur + 1) % PANEL_ORDER.length
    emit('panel:focus', PANEL_ORDER[next])
    return
  }

  if (e.key === 'Escape') {
    if (isNotesOpen()) { closeNotes(true); return }
    if (getFocusedPanel() === 'terminal' && selection.editingCardId) {
      selection.editingField = null; selection.editingCardId = null
      emit('panel:focus', 'kanban'); return
    }
    selection.kanbanCardId = null; selection.editingCardId = null
    renderKanban(); renderTerminal(); return
  }

  if (/^[1-7]$/.test(e.key)) { emit('panel:focus', PANEL_ORDER[Number(e.key) - 1]); return }

  const panel = getFocusedPanel()
  if (panel === 'kanban') {
    const prevId = selection.kanbanCardId
    handleKanbanKey(e)
    if (isNotesOpen() && selection.kanbanCardId !== prevId) {
      if (!selection.kanbanCardId) {
        closeNotes(false)
      } else {
        const nc = state.tasks.find(x => x.id === selection.kanbanCardId)
        if (nc) { updateNotesForCard(nc); saveState() }
      }
    }
  } else if (panel === 'habits') handleHabitKey(e)
  else if (panel === 'terminal') handleTerminalKey(e)
})

// ── Toolbar buttons ──────────────────────────────────────────
document.getElementById('btn-new')?.addEventListener('click', e => {
  e.stopPropagation()
  document.getElementById('page-dashboard')?.classList.remove('terminal-hidden')
  const id = 't' + Date.now().toString(36)
  state.tasks.push({ id, title: '', description: '', col: 'todo', created: Date.now(), noteId: null })
  selection.kanbanCardId = id; selection.editingCardId = id
  selection.termFieldIdx = 0; selection.editingField = 'title'
  saveState(); renderKanban(); emit('panel:focus', 'terminal')
})
document.getElementById('btn-shred')?.addEventListener('click', e => {
  e.stopPropagation()
  if (selection.kanbanCardId) {
    state.tasks = state.tasks.filter(x => x.id !== selection.kanbanCardId)
    selection.kanbanCardId = null; saveState(); renderKanban(); renderTerminal()
  }
})
document.getElementById('btn-archive')?.addEventListener('click', e => {
  e.stopPropagation()
  if (selection.kanbanCardId) {
    const t = state.tasks.find(x => x.id === selection.kanbanCardId)
    if (t) { t.col = 'done'; selection.kanbanCardId = null; saveState(); renderKanban(); renderTerminal() }
  }
})

document.getElementById('btn-new-habit')?.addEventListener('click', e => {
  e.stopPropagation()
  const id = 'h' + Date.now().toString(36)
  state.habits.push({ id, name: '', icon: '', done: false, streak: 0, history: Array(7).fill('none') })
  selection.habitIdx = state.habits.length - 1
  selection.editingHabitId = id
  saveState(); renderHabits(); emit('panel:focus', 'terminal')
})
document.getElementById('btn-shred-habit')?.addEventListener('click', e => {
  e.stopPropagation()
  const h = state.habits[selection.habitIdx]
  if (h) {
    if (selection.editingHabitId === h.id) selection.editingHabitId = null
    state.habits = state.habits.filter(x => x.id !== h.id)
    selection.habitIdx = Math.min(selection.habitIdx, state.habits.length - 1)
    saveState(); renderHabits(); emit('terminal:render', null)
  }
})

// ── Vault nav link ───────────────────────────────────────────
document.getElementById('nav-vault')?.addEventListener('click', e => {
  e.preventDefault(); navigate('/vault')
})
document.getElementById('nav-dashboard')?.addEventListener('click', e => {
  e.preventDefault(); navigate('/')
})

// ── Render all dashboard panels ──────────────────────────────
function renderAll() {
  renderUpcoming()
  renderActivity()
  renderSystem()
  renderTokens()
  renderKanban()
  renderHabits()
  renderTerminal()
}

// ── Boot ─────────────────────────────────────────────────────
async function boot() {
  initTheme()
  applySavedZoom()
  applySavedSizes()
  applyTopPanelOrder()
  await loadState()
  initDotGrid()
  initNotes()
  initResizeHandles()
  initTopPanelDrag()
  setInterval(tickSystem, 1400)
  setInterval(tickStatus, 1000)
  tickStatus()
  initRouter()
}

boot()
