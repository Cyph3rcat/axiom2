const THEME_KEY = 'axiom.theme'

export async function loadTheme(id) {
  try {
    const res = await fetch(`/themes/${id}.json`)
    if (!res.ok) return
    const theme = await res.json()
    applyTheme(theme)
    localStorage.setItem(THEME_KEY, id)
  } catch {
    // theme file not found — stay with current CSS vars
  }
}

function applyTheme(theme) {
  const root = document.documentElement
  root.setAttribute('data-theme', theme.id)
  for (const [k, v] of Object.entries(theme.vars || {})) {
    root.style.setProperty(k, v)
  }
}

export function initTheme() {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved) loadTheme(saved)
  // default vars are already in CSS :root — no action needed
}
