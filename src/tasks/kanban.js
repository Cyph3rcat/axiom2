import { state, saveState, escapeHtml } from './state.js'
import { emit } from '../core/eventbus.js'

export const selection = {
  kanbanCardId: null,
  habitIdx: 0,
  editingCardId: null,
  editingHabitId: null,
  termFieldIdx: 0,
  editingField: null,
}

export function renderKanban() {
  for (const col of ['todo', 'progress', 'done']) {
    const root = document.querySelector(`[data-cards="${col}"]`)
    if (!root) return
    const cards = state.tasks.filter(t => t.col === col)
    document.querySelector(`[data-count="${col}"]`).textContent = cards.length
    root.innerHTML = ''
    if (!root.dataset.dragBound) {
      root.addEventListener('dragover', e => onColumnDragOver(e, col))
      root.addEventListener('drop', e => onColumnDrop(e, col))
      root.dataset.dragBound = '1'
    }
    for (const t of cards) {
      const div = document.createElement('div')
      div.className = 'card' + (selection.kanbanCardId === t.id ? ' selected' : '')
      div.dataset.id = t.id
      div.setAttribute('draggable', 'true')
      const hasNote = !!t.description
      div.innerHTML = `
        <div class="card-title">${escapeHtml(t.title)}</div>
        <div class="card-meta">
          <span class="status-tag ${t.col}">${t.col === 'progress' ? 'in progress' : t.col}</span>
          ${hasNote ? '<span class="card-note-dot" title="has notes">◆</span>' : ''}
        </div>`
      div.addEventListener('click', e => {
        e.stopPropagation()
        selection.kanbanCardId = t.id
        emit('panel:focus', 'kanban')
        renderKanban()
        emit('terminal:render', null)
      })
      div.addEventListener('dragstart', onCardDragStart)
      div.addEventListener('dragend', onCardDragEnd)
      div.addEventListener('dragover', onCardDragOver)
      div.addEventListener('dragleave', onCardDragLeave)
      root.appendChild(div)
    }
  }
  const sbTasks = document.getElementById('sb-tasks')
  if (sbTasks) sbTasks.textContent = state.tasks.filter(t => t.col !== 'done').length
}

let dragId = null
let lastDTime = 0

function onCardDragStart(e) {
  dragId = e.currentTarget.dataset.id
  selection.kanbanCardId = dragId
  emit('panel:focus', 'kanban')
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', dragId)
  e.currentTarget.classList.add('dragging')
}

function onCardDragEnd(e) {
  e.currentTarget.classList.remove('dragging')
  document.querySelectorAll('.card.drag-over').forEach(el => el.classList.remove('drag-over'))
  dragId = null
}

function onCardDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over') }
function onCardDragLeave(e) { e.currentTarget.classList.remove('drag-over') }

function onColumnDragOver(e, col) {
  e.preventDefault()
  const container = e.currentTarget
  const dragging = document.querySelector('.card.dragging')
  if (!dragging) return
  const after = getDragAfterElement(container, e.clientY)
  if (after == null) container.appendChild(dragging)
  else container.insertBefore(dragging, after)
}

async function onColumnDrop(e, col) {
  e.preventDefault()
  const id = dragId || e.dataTransfer.getData('text/plain')
  if (!id) return
  const task = state.tasks.find(t => t.id === id)
  if (task) task.col = col
  const ids = Array.from(document.querySelectorAll(`[data-cards="${col}"] .card`)).map(el => el.dataset.id)
  state.tasks = reorderColumn(state.tasks, col, ids)
  await saveState()
  renderKanban()
  emit('terminal:render', null)
}

function getDragAfterElement(container, y) {
  const els = Array.from(container.querySelectorAll('.card:not(.dragging)'))
  return els.reduce((closest, child) => {
    const box = child.getBoundingClientRect()
    const offset = y - box.top - box.height / 2
    if (offset < 0 && offset > closest.offset) return { offset, element: child }
    return closest
  }, { offset: Number.NEGATIVE_INFINITY, element: null }).element
}

function reorderColumn(tasks, col, ids) {
  const ordered = ids.map(id => tasks.find(t => t.id === id)).filter(Boolean)
  let idx = 0
  return tasks.map(t => t.col !== col ? t : ordered[idx++] || t)
}

export async function handleKanbanKey(e) {
  const key = { h: 'ArrowLeft', j: 'ArrowDown', k: 'ArrowUp', l: 'ArrowRight' }[e.key] ?? e.key
  const byCol = {
    todo: state.tasks.filter(t => t.col === 'todo'),
    progress: state.tasks.filter(t => t.col === 'progress'),
    done: state.tasks.filter(t => t.col === 'done'),
  }
  let curCol = 'todo', curIdx = 0
  if (selection.kanbanCardId) {
    const t = state.tasks.find(x => x.id === selection.kanbanCardId)
    if (t) { curCol = t.col; curIdx = byCol[curCol].findIndex(x => x.id === t.id) }
  }
  const cols = ['todo', 'progress', 'done']
  if (key === 'ArrowUp') {
    e.preventDefault()
    const list = byCol[curCol]; if (!list.length) return
    selection.kanbanCardId = list[(curIdx - 1 + list.length) % list.length].id
  } else if (key === 'ArrowDown') {
    e.preventDefault()
    const list = byCol[curCol]; if (!list.length) return
    selection.kanbanCardId = list[(curIdx + 1) % list.length].id
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    e.preventDefault()
    let ci = cols.indexOf(curCol)
    for (let step = 0; step < 3; step++) {
      ci = key === 'ArrowLeft' ? (ci - 1 + 3) % 3 : (ci + 1) % 3
      if (byCol[cols[ci]].length > 0) break
    }
    const list = byCol[cols[ci]]
    if (list.length) selection.kanbanCardId = list[Math.min(curIdx, list.length - 1)].id
  } else if (key === 'Enter') {
    e.preventDefault()
    if (selection.kanbanCardId) {
      selection.editingCardId = selection.kanbanCardId
      selection.termFieldIdx = 0
      selection.editingField = null
      emit('panel:focus', 'terminal')
    }
  } else if (e.key === ' ') {
    e.preventDefault()
    const t = state.tasks.find(x => x.id === selection.kanbanCardId)
    if (t) { const ci = cols.indexOf(t.col); t.col = cols[(ci + 1) % 3]; await saveState() }
  } else if (e.key === 'n') {
    document.getElementById('page-dashboard')?.classList.remove('terminal-hidden')
    const id = 't' + Date.now().toString(36)
    state.tasks.push({ id, title: '', description: '', col: 'todo', created: Date.now(), noteId: null })
    selection.kanbanCardId = id
    selection.editingCardId = id
    selection.termFieldIdx = 0
    selection.editingField = 'title'
    emit('panel:focus', 'terminal')
    await saveState()
  } else if (e.key === 'd') {
    const now = Date.now()
    if (now - lastDTime < 400 && selection.kanbanCardId) {
      state.tasks = state.tasks.filter(x => x.id !== selection.kanbanCardId)
      selection.kanbanCardId = null
      lastDTime = 0
      await saveState()
    } else {
      lastDTime = now
      return
    }
  } else return
  renderKanban()
  emit('terminal:render', null)
}
