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

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeNotes(true) }
    if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); toggleMode() }
  })

  input.addEventListener('input', () => updateWordCount())
}

function toggleMode() {
  notesMode = notesMode === 'source' ? 'render' : 'source'
  applyMode()
}

function applyMode() {
  if (notesMode === 'render') {
    preview.innerHTML = markdownToHtml(input.value) || '<span class="notes-empty">nothing here yet</span>'
    input.style.display = 'none'
    preview.style.display = 'block'
    modeEl.textContent = 'render'
    modeEl.classList.add('active')
  } else {
    input.style.display = ''
    preview.style.display = 'none'
    input.focus()
    modeEl.textContent = 'source'
    modeEl.classList.remove('active')
  }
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
  return true
}

export function isNotesOpen() {
  return panel?.classList.contains('active') ?? false
}
