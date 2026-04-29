import { state, escapeHtml } from './state.js'
import { selection, renderKanban } from './kanban.js'
import { saveState } from './state.js'
import { renderHabits } from './habits.js'
import { openNotes } from './notes.js'
import { markdownToHtml } from '../vault/markdown.js'
import { emit } from '../core/eventbus.js'

let focusedPanel = 'kanban'

export function setFocusedPanel(name) {
  focusedPanel = name
  document.querySelectorAll('[data-panel]').forEach(el => {
    el.classList.toggle('focused', el.dataset.panel === name)
  })
  const sbFocus = document.getElementById('sb-focus')
  if (sbFocus) sbFocus.textContent = name
  renderTerminal()
}

export function getFocusedPanel() { return focusedPanel }

export function renderTerminal() {
  const root = document.getElementById('terminal-content')
  const title = document.getElementById('terminal-title')
  if (!root || !title) return
  let lines = []

  if (focusedPanel === 'terminal' && selection.editingHabitId) {
    const habit = state.habits.find(x => x.id === selection.editingHabitId)
    if (!habit) {
      selection.editingHabitId = null
    } else {
      title.textContent = `~/dashboard/habit/${habit.id} $`
      lines.push(termLine([['prompt', '$'], ['', `edit habit #${habit.id}`]]))
      lines.push(termLine([['arrow', '>'], ['selected', 'name:'], ['edit-input', habit.name]]))
      lines.push(termLine([['dim', '  '], ['key', 'enter'], ['dim', ' save  '], ['key', 'esc'], ['dim', ' cancel']]))
      root.innerHTML = lines.join('\n')
      const inp = root.querySelector('.term-edit-input')
      if (inp) {
        inp.focus()
        inp.setSelectionRange(inp.value.length, inp.value.length)
        inp.addEventListener('keydown', async e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            habit.name = inp.value.trim() || habit.name
            selection.editingHabitId = null
            await saveState()
            renderHabits()
            emit('panel:focus', 'habits')
          } else if (e.key === 'Escape') {
            e.preventDefault()
            if (!habit.name) {
              state.habits = state.habits.filter(x => x.id !== habit.id)
              await saveState()
              renderHabits()
            }
            selection.editingHabitId = null
            renderTerminal()
          }
          e.stopPropagation()
        })
      }
      return
    }
  } else if (focusedPanel === 'terminal' && selection.editingCardId) {
    const card = state.tasks.find(x => x.id === selection.editingCardId)
    if (!card) {
      selection.editingCardId = null
      title.textContent = '~/dashboard $'
      root.innerHTML = termLine([['dim', '  no task selected.']])
      return
    }
    title.textContent = `~/dashboard/task/${card.id} $`
    const fields = ['title', 'status', 'description']
    const sel = fields[selection.termFieldIdx] || 'title'
    lines.push(termLine([['prompt', '$'], ['', `edit task #${card.id}`]]))
    lines.push(termLine([
      ['arrow', '>'],
      [sel === 'title' ? 'selected' : '', 'title:'],
      selection.editingField === 'title' ? ['edit-input', card.title] : ['', card.title || '(untitled)']
    ]))
    const statusLabel = card.col === 'progress' ? 'in progress' : card.col
    lines.push(termLine([
      ['arrow', '>'],
      [sel === 'status' ? 'selected' : '', 'status:'],
      ['status-' + card.col, statusLabel]
    ]))
    lines.push(termLine([
      ['arrow', '>'],
      [sel === 'description' ? 'selected' : '', 'description:'],
      ['', card.description ? card.description.split('\n')[0] : '(empty)']
    ]))
    if (card.description) {
      lines.push(termLine([['dim', '  ────────────────────────']]))
      lines.push(termLineRaw(markdownToHtml(card.description)))
    }
    lines.push(termLine([
      ['dim', '  '], ['key', '↑ ↓'], ['dim', ' switch field  '],
      ['key', 'enter'], ['dim', ' edit  '], ['key', 'esc'], ['dim', ' back']
    ]))
  } else if (focusedPanel === 'kanban') {
    title.textContent = '~/dashboard/kanban $'
    const t = state.tasks.find(x => x.id === selection.kanbanCardId)
    if (t) {
      lines.push(termLine([['prompt', '$'], ['', `cat task/${t.id}`]]))
      lines.push(termLine([['arrow', '>'], ['', 'title:'], ['', t.title]]))
      lines.push(termLine([['arrow', '>'], ['', 'status:'], ['status-' + t.col, t.col === 'progress' ? 'in progress' : t.col]]))
      lines.push(termLine([['arrow', '>'], ['', 'desc:'], ['dim', t.description ? '...' : '(no description)']]))
      if (t.description) {
        lines.push(termLine([['dim', '  ────────────────────────']]))
        lines.push(termLineRaw(markdownToHtml(t.description)))
      }
      lines.push(termLine([
        ['dim', '  '], ['key', '← →'], ['dim', ' move col  '],
        ['key', '↑ ↓'], ['dim', ' cards  '], ['key', 'enter'], ['dim', ' edit  '],
        ['key', 'space'], ['dim', ' next col  '], ['key', 'd'], ['dim', ' delete']
      ]))
    } else {
      lines.push(termLine([['prompt', '$'], ['', 'kanban']]))
      lines.push(termLine([['dim', '  no card selected.']]))
      lines.push(termLine([['dim', '  '], ['key', 'n'], ['dim', ' new task']]))
    }
  } else if (focusedPanel === 'habits') {
    title.textContent = '~/dashboard/habits $'
    const h = state.habits[selection.habitIdx]
    if (h) {
      lines.push(termLine([['prompt', '$'], ['', `cat habit/${h.id}`]]))
      lines.push(termLine([['arrow', '>'], ['', 'name:'], ['', h.name]]))
      lines.push(termLine([['arrow', '>'], ['', 'streak:'], ['info', h.streak + ' days']]))
      lines.push(termLine([['arrow', '>'], ['', 'today:'], [h.done ? 'info' : 'warn', h.done ? 'done ✓' : 'pending']]))
      lines.push(termLine([['dim', '  '], ['key', '↑ ↓'], ['dim', ' habits  '], ['key', 'enter'], ['dim', ' toggle']]))
    }
  } else if (focusedPanel === 'terminal') {
    title.textContent = '~/dashboard $'
    lines.push(termLine([['prompt', '$'], ['', 'help']]))
    lines.push(termLine([['dim', '  global shortcuts:']]))
    lines.push(termLine([['key', 'tab'], ['dim', '       cycle panel']]))
    lines.push(termLine([['key', '1-7'], ['dim', '       jump to panel']]))
    lines.push(termLine([['key', 'esc'], ['dim', '       clear selection']]))
    lines.push(termLine([['dim', '  '], ['prompt', '$'], ['dim', ' click any panel to begin'], ['cursor', '']]))
  } else {
    title.textContent = `~/dashboard/${focusedPanel} $`
    lines.push(termLine([['prompt', '$'], ['', `focus ${focusedPanel}`]]))
    lines.push(termLine([['dim', '  '], ['key', 'tab'], ['dim', ' switch  '], ['key', 'esc'], ['dim', ' clear']]))
  }

  root.innerHTML = lines.join('\n')

  // wire inline title editor
  const inp = root.querySelector('.term-edit-input')
  if (inp) {
    inp.focus()
    inp.setSelectionRange(inp.value.length, inp.value.length)
    inp.addEventListener('keydown', async e => {
      if (e.key === 'Enter') {
        e.preventDefault()
        const card = state.tasks.find(x => x.id === selection.editingCardId)
        if (card && selection.editingField === 'title') card.title = inp.value.trim() || card.title
        selection.editingField = null
        await saveState()
        renderKanban()
        renderTerminal()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        selection.editingField = null
        renderTerminal()
      }
      e.stopPropagation()
    })
  }
}

export async function handleTerminalKey(e) {
  if (!selection.editingCardId || selection.editingField) return
  const key = { h: 'ArrowLeft', j: 'ArrowDown', k: 'ArrowUp', l: 'ArrowRight' }[e.key] ?? e.key
  const fields = ['title', 'status', 'description']
  if (key === 'ArrowUp' || key === 'ArrowLeft') {
    e.preventDefault()
    selection.termFieldIdx = (selection.termFieldIdx - 1 + fields.length) % fields.length
  } else if (key === 'ArrowDown' || key === 'ArrowRight') {
    e.preventDefault()
    selection.termFieldIdx = (selection.termFieldIdx + 1) % fields.length
  } else if (key === 'Enter') {
    e.preventDefault()
    const field = fields[selection.termFieldIdx]
    const card = state.tasks.find(x => x.id === selection.editingCardId)
    if (!card) return
    if (field === 'title') {
      selection.editingField = 'title'
    } else if (field === 'status') {
      const cols = ['todo', 'progress', 'done']
      card.col = cols[(cols.indexOf(card.col) + 1) % cols.length]
      await saveState()
      renderKanban()
    } else if (field === 'description') {
      openNotes(card)
    }
  }
  renderTerminal()
}

function termLine(parts) {
  const html = parts.map(([cls, txt]) => {
    if (cls === 'edit-input') return `<input class="term-edit-input" value="${escapeHtml(txt)}" />`
    if (cls === 'cursor') return `<span class="term-cursor"></span>`
    const c = cls?.startsWith('status-')
      ? `term-status ${cls}`
      : cls === 'selected' ? 'term-selected' : cls ? 'term-' + cls : ''
    return `<span class="${c}">${escapeHtml(txt)}</span>`
  }).join(' ')
  return `<div class="term-line">${html}</div>`
}

function termLineRaw(html) {
  return `<div class="term-line term-markdown">${html}</div>`
}
