import { readTasks, writeTasks } from '../core/storage.js'
import { emit } from '../core/eventbus.js'

function genHistory(streak) {
  const arr = []
  for (let i = 0; i < 7; i++) {
    const idx = 6 - i
    if (idx < streak) arr.push(idx % 3 === 0 ? 'partial' : 'full')
    else arr.push(Math.random() > 0.6 ? (Math.random() > 0.5 ? 'full' : 'partial') : 'none')
  }
  return arr
}

const defaultState = {
  tasks: [
    { id: 't1', title: 'wash the dishes', description: '', col: 'todo', created: Date.now(), noteId: null },
    { id: 't2', title: 'finish weekly report', description: '', col: 'todo', created: Date.now(), noteId: null },
    { id: 't3', title: 'review pull requests', description: '', col: 'progress', created: Date.now(), noteId: null },
    { id: 't4', title: 'sketch dashboard layout', description: '', col: 'done', created: Date.now(), noteId: null },
  ],
  habits: [
    { id: 'h1', name: 'gym', icon: '◈', done: false, streak: 12, history: genHistory(12) },
    { id: 'h2', name: 'walk 8k steps', icon: '◈', done: true, streak: 23, history: genHistory(23) },
    { id: 'h3', name: 'cook at home', icon: '◈', done: false, streak: 5, history: genHistory(5) },
    { id: 'h4', name: 'read 30 min', icon: '◈', done: false, streak: 8, history: genHistory(8) },
  ],
  events: [
    { time: '10:00', name: 'standup w/ team', venue: 'zoom', when: 'now' },
    { time: '13:30', name: 'meeting prof. cm', venue: 'eng-204', when: 'later' },
    { time: '17:00', name: 'gym', venue: 'home', when: 'later' },
  ],
  lastReset: new Date().toDateString(),
}

export let state = structuredClone(defaultState)

export async function loadState() {
  try {
    const data = await readTasks()
    if (!data) { state = structuredClone(defaultState); return }
    data.tasks = (data.tasks || []).map(t => ({ noteId: null, ...t, description: t.description || '' }))
    // daily habit reset
    const today = new Date().toDateString()
    if (data.lastReset !== today) {
      data.habits.forEach(h => { if (h.done) h.streak += 1; h.done = false })
      data.lastReset = today
    }
    state = data
  } catch {
    state = structuredClone(defaultState)
  }
}

export async function saveState() {
  await writeTasks(state)
  emit('state:saved', null)
}

export function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
