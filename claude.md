# Axiom2 — Life Planning Workspace

## Vision

Axiom2 is a self-hosted life-planning workspace, not a reference collector. It combines:
- **Task dashboard** — keyboard-first kanban, habit tracker, system stats (Notion/tmux aesthetic)
- **Vault** — markdown notes organized by life domains (Google Keep grid + Obsidian canvas hybrid)
- **Canvas** — infinite canvas per domain tab for mind mapping, connecting notes, drawing (Obsidian Canvas + Excalidraw DNA)
- **AI layer** — per-note embedded chat + MCP server for agentic external access (Claude Code, n8n)

The design target is Obsidian's clean workspace feel with n8n's self-host ethos: all your data is files on your disk, any agent or tool can read them, cloud sync just works via Dropbox/iCloud/Git.

---

## Architecture

### Tech Stack
- **Build**: Vite + vanilla JS (ES modules) → single `index.html` output
- **Styling**: CSS custom properties (already in place), `data-theme` attribute, JSON theme manifests
- **Storage**: File System Access API — vault is a folder of `.md` files on disk
- **Markdown**: `marked.js` + `DOMPurify`
- **Canvas**: HTML elements + CSS transforms + SVG connections + canvas drawing layer (Obsidian's actual approach)
- **AI (in-app)**: Direct API calls to Claude/OpenAI, API key in config file
- **AI (external)**: MCP server (`bun run mcp.ts`) exposing vault and tasks as MCP resources/tools

### Folder Structure
```
axiom2/
  src/
    core/
      eventbus.js       ← axiom.on / axiom.emit
      plugin-host.js    ← axiom.register(), dynamic module loader
      theme.js          ← JSON theme loader, sets CSS vars via data-theme
      storage.js        ← File System Access API wrapper
      router.js         ← hash-based router (#/, #/vault, #/vault/:tab)
    tasks/
      index.js          ← registers task panels
      kanban.js
      habits.js
    vault/
      index.js          ← registers vault page
      grid.js           ← Google Keep masonry grid
      tabs.js           ← top-level domain tabs (not tags)
      note.js           ← markdown note editor + frontmatter
      markdown.js       ← marked.js + DOMPurify wrapper
    canvas/
      index.js          ← registers canvas view
      viewport.js       ← pan/zoom container (CSS transforms)
      card.js           ← HTML card positioned absolutely on canvas
      connections.js    ← SVG arrow/link layer
      drawing.js        ← freehand layer (rough.js or canvas API)
    ai/
      chat.js           ← per-note collapsible chat sidebar
      client.js         ← Claude/OpenAI API client, model config
    mcp/
      server.ts         ← Bun MCP server
  themes/
    catppuccin-macchiato.json
  plugins/              ← user-dropped .js plugin files
  vault/                ← actual .md files (user picks this folder)
  tasks.json            ← task/habit state (replaces localStorage)
  index.html
  vite.config.js
  package.json
  mcp.ts
```

---

## Data Model

### Notes — vault files
```
vault/<tab-name>/<note-slug>.md

Frontmatter:
---
id: uuid
created: 2024-01-15T10:30:00Z
taskId: (optional) — links this note to a task
---
# Note Title
markdown content...
```

### Canvas positions — sidecar per tab
```json
// vault/<tab-name>/canvas.json
{
  "cards": [
    { "noteId": "uuid", "x": 120, "y": 340, "collapsed": false, "w": 280, "h": 200 },
    { "type": "title-card", "text": "Q4 Goals", "x": 50, "y": 50, "color": "#c18bff" }
  ],
  "connections": [
    { "from": "uuid", "to": "uuid", "label": "" }
  ]
}
```

### Tasks — tasks.json
```json
{
  "tasks": [
    { "id": "uuid", "title": "", "description": "", "col": "todo|progress|done", "created": "", "noteId": null }
  ],
  "habits": [
    { "id": "uuid", "name": "", "icon": "", "done": false, "streak": 0, "history": [] }
  ],
  "events": []
}
```

**Vault rule**: A task only links to the vault if it has a description. Tasks without descriptions are task-only and never appear in the vault grid or canvas.

---

## Pages / Routes

| Hash route | Content |
|---|---|
| `#/` | Dashboard: kanban, habits, statusbar, terminal panel |
| `#/vault` | Vault: domain tab switcher + Google Keep grid view |
| `#/vault/:tab/canvas` | Infinite canvas for that domain tab |
| `#/vault/:tab/:note` | Single note editor (markdown + AI chat sidebar) |

---

## Vault UI

### Grid view (Google Keep style)
- CSS masonry grid (`columns` property), cards sized to content
- Domain tabs across top — each tab = a folder in the vault
- Card preview: title + first 3 lines + date
- Click → note editor | Double-click → inline expand in grid

### Canvas view (Obsidian Canvas approach)
- Cards are **real HTML divs** positioned absolutely with `transform: translate(x,y)` — not canvas-drawn
- Container pans/zooms via `transform: translate() scale()` tracking pointer events
- SVG layer for connections/arrows (z-index between background and cards)
- `<canvas>` layer beneath everything for freehand drawing (rough.js for sketchy feel)
- Double-click card → expands in place to show full markdown | double-click again → collapses
- Title cards: standalone non-note labels for mind map structure
- Tablet/stylus: PointerEvent API with pressure support

---

## AI Integration

### Embedded chat (per-note)
- Collapsible sidebar inside note editor
- Note content injected as system prompt context
- Model configurable: Claude API, OpenAI, or local Ollama endpoint
- API key in `axiom.config.json` (not localStorage, not committed)

### MCP server (`mcp.ts`)
```
bun run mcp.ts [--vault ./vault]

MCP resources:
  axiom://vault/<tab>/<note>   → markdown content

MCP tools:
  list_notes(tab?)             → note metadata array
  read_note(tab, note)         → markdown string
  create_note(tab, title, md)  → creates .md file
  update_note(tab, note, md)   → writes .md file
  list_tasks(col?)             → task array
  create_task(title, desc?)    → appends to tasks.json
  get_canvas(tab)              → canvas.json content
```

---

## Theming

```json
// themes/catppuccin-macchiato.json
{
  "id": "catppuccin-macchiato",
  "name": "Catppuccin Macchiato",
  "vars": {
    "--base": "#151726",
    "--surface0": "#2b2f45",
    "--surface1": "#3a3f5a",
    "--text": "#e7e9ff",
    "--accent": "#c18bff",
    "--red": "#ff6b7e",
    "--green": "#8ff0a4",
    "--yellow": "#ffd37a",
    "--blue": "#7aa8ff"
  }
}
```

`theme.js` sets `document.documentElement.style.setProperty()` per var and `data-theme` on `<html>`. Drop a new JSON in `/themes/` and it appears in the theme picker.

---

## Plugin System

```javascript
// Plugin interface — plugins register themselves
axiom.register({
  id: 'my-plugin',
  panels: [{ id: 'my-panel', render: (container) => {} }],
  commands: [{ id: 'cmd', label: 'Do thing', run: () => {} }],
  routes: [{ path: '/my-page', render: (container) => {} }],
  onNote: (note) => {},    // called when a note opens
  onTask: (task) => {}     // called when a task changes
})
```

Core does not know what plugins are loaded — they declare themselves. Plugins live in `/plugins/` and are dynamically imported.

---

## Implementation Phases

### Phase 1 — Foundation
- Migrate to Vite + ES modules
- Replace localStorage with `tasks.json` + File System Access API
- Fix `markdownToHtml()` with marked.js + DOMPurify
- Add `data-theme` theming with JSON manifests
- Hash-based router

### Phase 2 — Vault
- Vault page: domain tabs + masonry grid
- Note editor: markdown edit/preview, frontmatter parsing
- Task ↔ Note linking (description → vault note)

### Phase 3 — Canvas
- Viewport (pan/zoom), card drag/position
- SVG connection layer, title cards
- Freehand drawing layer, tablet/stylus support

### Phase 4 — AI
- Per-note chat sidebar (embedded API)
- MCP server with vault + task tools
- Config UI (API keys, model, vault path)

### Phase 5 — Plugin system + polish
- Plugin host + directory loading
- Virtual scrolling for large vaults
- Full mobile/tablet responsive pass

---

## Design Principles

- **Files are the source of truth** — vault is a folder of `.md` files, readable by any tool
- **Agnostic tasks** — task panel works without the vault; vault works without tasks
- **No tags** — domain tabs enforce intentional structure; tagging encourages chaos
- **Keyboard-first** — every action reachable without mouse
- **AI-proof architecture** — file-based storage + MCP server means agents can read, search, and write your vault natively
- **Lightweight** — Vite output is a single HTML file; no framework, no runtime overhead
