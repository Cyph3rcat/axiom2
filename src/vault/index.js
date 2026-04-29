import { pickVault, hasVault, listNotes } from '../core/storage.js'
import { markdownToHtml, markdownToText, parseFrontmatter } from './markdown.js'

let currentTab = null

export function initVault() {
  // populated when the vault route is active
}

export async function renderVaultPage(params = {}) {
  const app = document.getElementById('app')
  if (!app) return

  app.innerHTML = `
    <div class="vault-page">
      <div class="vault-header">
        <div class="vault-tabs" id="vault-tabs"></div>
        <div class="vault-actions">
          <button class="kb-btn" id="btn-pick-vault">
            ${hasVault() ? '◆ vault connected' : '○ pick vault folder'}
          </button>
          <button class="kb-btn" id="btn-new-note">+ new note</button>
          <button class="kb-btn" id="btn-canvas-view">⬡ canvas</button>
        </div>
      </div>
      <div class="vault-grid" id="vault-grid">
        ${!hasVault() ? '<div class="vault-empty"><p>pick a vault folder to get started</p></div>' : '<div class="vault-loading">loading...</div>'}
      </div>
    </div>`

  document.getElementById('btn-pick-vault')?.addEventListener('click', async () => {
    const ok = await pickVault()
    if (ok) renderVaultPage(params)
  })

  document.getElementById('btn-canvas-view')?.addEventListener('click', () => {
    const tab = currentTab || 'default'
    window.location.hash = `/vault/${tab}/canvas`
  })

  if (hasVault()) {
    await loadVaultTabs(params.tab)
  }
}

async function loadVaultTabs(activeTab) {
  // In Phase 1, tabs come from the vault directory listing
  // For now we show a placeholder tab system
  const tabsEl = document.getElementById('vault-tabs')
  const gridEl = document.getElementById('vault-grid')

  // Placeholder tabs until we have a real tab management system
  const tabs = ['wealth', 'health', 'projects', 'learning']
  currentTab = activeTab || tabs[0]

  tabsEl.innerHTML = tabs.map(t =>
    `<button class="vault-tab${t === currentTab ? ' active' : ''}" data-tab="${t}">${t}</button>`
  ).join('')

  tabsEl.querySelectorAll('.vault-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab
      window.location.hash = `/vault/${currentTab}`
    })
  })

  const notes = await listNotes(currentTab)
  if (notes.length === 0) {
    gridEl.innerHTML = `<div class="vault-empty"><p>no notes in <strong>${currentTab}</strong> yet</p></div>`
    return
  }

  gridEl.innerHTML = ''
  for (const note of notes) {
    const file = await note.handle.getFile()
    const raw = await file.text()
    const { meta, body } = parseFrontmatter(raw)
    const preview = markdownToText(body).slice(0, 160)
    const title = meta.title || note.name

    const card = document.createElement('div')
    card.className = 'vault-card'
    card.innerHTML = `
      <div class="vault-card-title">${title}</div>
      <div class="vault-card-preview">${preview}</div>
      <div class="vault-card-meta">${new Date(meta.created || Date.now()).toLocaleDateString()}</div>`
    card.addEventListener('click', () => {
      window.location.hash = `/vault/${currentTab}/${note.name}`
    })
    gridEl.appendChild(card)
  }
}
