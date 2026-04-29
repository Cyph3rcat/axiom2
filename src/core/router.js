import { emit } from './eventbus.js'

const routes = new Map()
let currentRoute = null

export function register(path, handler) {
  routes.set(path, handler)
}

function matchRoute(hash) {
  const path = hash.replace(/^#/, '') || '/'
  if (routes.has(path)) return { handler: routes.get(path), params: {}, path }
  // parametric: /vault/:tab and /vault/:tab/:note
  for (const [pattern, handler] of routes) {
    const patternParts = pattern.split('/')
    const pathParts = path.split('/')
    if (patternParts.length !== pathParts.length) continue
    const params = {}
    const match = patternParts.every((seg, i) => {
      if (seg.startsWith(':')) { params[seg.slice(1)] = pathParts[i]; return true }
      return seg === pathParts[i]
    })
    if (match) return { handler, params, path }
  }
  return null
}

export function navigate(path) {
  window.location.hash = path
}

export function init() {
  function resolve() {
    const match = matchRoute(window.location.hash)
    if (!match) {
      navigate('/')
      return
    }
    if (match.path !== currentRoute) {
      currentRoute = match.path
      emit('route:change', { path: match.path, params: match.params })
      match.handler(match.params)
    }
  }
  window.addEventListener('hashchange', resolve)
  resolve()
}

export function currentPath() {
  return currentRoute
}
