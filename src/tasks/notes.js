import { state, saveState } from './state.js'
import { selection, renderKanban } from './kanban.js'
import { markdownToHtml } from '../vault/markdown.js'
import { emit } from '../core/eventbus.js'

let overlay, panel, input, title, preview, modeEl, wordcountEl
let notesMode = 'source' // 'source' | 'render'

export function initNotes() {
  overlay = document.getElementById('notes-overlay')
  panel = document.getElementById('notes-panel')
  input = document.getElementById('notes-input')
  title = document.getElementById('notes-title')
  preview = document.getElementById('notes-preview')
  modeEl = document.getElementById('notes-mode')
  wordcountEl = document.getElementById('notes-wordcount')

  overlay.addEventListener('click', () => closeNotes(true))
  modeEl?.addEventListener('click', () => toggleMode())

  // Stop all key events from bubbling out of the panel — prevents global panel
  // shortcuts (Tab cycling, j/k navigation, etc.) from firing while notes is open.
  panel.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); closeNotes(true) }
    else if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); toggleMode() }
    // Plain Tab: let the browser handle it normally inside the panel (focus/indent)
  })

  input.addEventListener('input', () => {
    updateWordCount()
    if (notesMode === 'render') {
      preview.innerHTML = markdownToHtml(input.value) || '<span class="notes-empty">nothing here yet</span>'
    }
  })
}

function toggleMode() {
  notesMode = notesMode === 'source' ? 'render' : 'source'
  applyMode()
}

function applyMode() {
  if (notesMode === 'render') {
    // Live preview: textarea stays editable on top, rendered preview below.
    preview.innerHTML = markdownToHtml(input.value) || '<span class="notes-empty">nothing here yet</span>'
    preview.style.display = 'block'
    panel.classList.add('render-mode')
    if (modeEl) { modeEl.textContent = 'live'; modeEl.classList.add('active') }
  } else {
    preview.style.display = 'none'
    panel.classList.remove('render-mode')
    if (modeEl) { modeEl.textContent = 'source'; modeEl.classList.remove('active') }
  }
  input.focus()
  updateWordCount()
}

function updateWordCount() {
  const text = input.value.trim()
  const count = text ? text.split(/\s+/).length : 0
  if (wordcountEl) wordcountEl.textContent = count === 1 ? '1 word' : `${count} words`
}

export function openNotes(card) {
  selection.editingField = 'description'
  title.textContent = `notes: ${card.title || card.id}`
  input.value = card.description || ''
  notesMode = 'source'
  applyMode()
  overlay.classList.add('active')
  panel.classList.add('active')
  updateWordCount()
}

// Update panel content for a different card without closing/reopening.
export function updateNotesForCard(card) {
  if (!panel?.classList.contains('active')) return
  const old = state.tasks.find(x => x.id === selection.editingCardId)
  if (old) old.description = input.value.trim()
  selection.editingCardId = card.id
  title.textContent = `notes: ${card.title || card.id}`
  input.value = card.description || ''
  if (notesMode === 'render') {
    preview.innerHTML = markdownToHtml(input.value) || '<span class="notes-empty">nothing here yet</span>'
  }
  input.focus()
  updateWordCount()
}

export function closeNotes(save) {
  if (!panel?.classList.contains('active')) return false
  const card = state.tasks.find(x => x.id === selection.editingCardId)
  if (save && card) {
    card.description = input.value.trim()
    saveState()
  }
  overlay.classList.remove('active')
  panel.classList.remove('active')
  selection.editingField = null
  renderKanban()
  emit('terminal:render', null)
  requestAnimationFrame(() => { document.querySelector('.terminal')?.focus() })
  return true
}

export function isNotesOpen() {
  return panel?.classList.contains('active') ?? false
}
