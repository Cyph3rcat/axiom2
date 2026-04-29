// File System Access API wrapper with localStorage fallback.
// When a vault directory is picked, tasks.json lives there.
// Without a picked directory, falls back to localStorage.

const TASKS_KEY = 'axiom.tasks.v1'
let vaultDir = null // FileSystemDirectoryHandle

export function hasVault() {
  return vaultDir !== null
}

export async function pickVault() {
  if (!('showDirectoryPicker' in window)) {
    alert('File System Access API not supported in this browser. Using local storage.')
    return false
  }
  try {
    vaultDir = await window.showDirectoryPicker({ mode: 'readwrite' })
    localStorage.setItem('axiom.vaultGranted', '1')
    return true
  } catch {
    return false
  }
}

export async function readTasks() {
  if (vaultDir) {
    try {
      const fh = await vaultDir.getFileHandle('tasks.json', { create: false })
      const file = await fh.getFile()
      return JSON.parse(await file.text())
    } catch {
      return null
    }
  }
  const raw = localStorage.getItem(TASKS_KEY)
  return raw ? JSON.parse(raw) : null
}

export async function writeTasks(data) {
  if (vaultDir) {
    try {
      const fh = await vaultDir.getFileHandle('tasks.json', { create: true })
      const writable = await fh.createWritable()
      await writable.write(JSON.stringify(data, null, 2))
      await writable.close()
      return
    } catch (e) {
      console.error('writeTasks (fs):', e)
    }
  }
  localStorage.setItem(TASKS_KEY, JSON.stringify(data))
}

export async function listNotes(tab) {
  if (!vaultDir) return []
  try {
    const tabDir = await vaultDir.getDirectoryHandle(tab, { create: false })
    const notes = []
    for await (const [name, handle] of tabDir) {
      if (handle.kind === 'file' && name.endsWith('.md')) {
        notes.push({ name: name.replace(/\.md$/, ''), handle })
      }
    }
    return notes
  } catch {
    return []
  }
}

export async function readNote(tab, slug) {
  if (!vaultDir) return null
  try {
    const tabDir = await vaultDir.getDirectoryHandle(tab, { create: false })
    const fh = await tabDir.getFileHandle(`${slug}.md`, { create: false })
    return await (await fh.getFile()).text()
  } catch {
    return null
  }
}

export async function writeNote(tab, slug, content) {
  if (!vaultDir) return false
  try {
    const tabDir = await vaultDir.getDirectoryHandle(tab, { create: true })
    const fh = await tabDir.getFileHandle(`${slug}.md`, { create: true })
    const writable = await fh.createWritable()
    await writable.write(content)
    await writable.close()
    return true
  } catch (e) {
    console.error('writeNote:', e)
    return false
  }
}

export async function readCanvas(tab) {
  if (!vaultDir) return null
  try {
    const tabDir = await vaultDir.getDirectoryHandle(tab, { create: false })
    const fh = await tabDir.getFileHandle('canvas.json', { create: false })
    return JSON.parse(await (await fh.getFile()).text())
  } catch {
    return null
  }
}

export async function writeCanvas(tab, data) {
  if (!vaultDir) return false
  try {
    const tabDir = await vaultDir.getDirectoryHandle(tab, { create: true })
    const fh = await tabDir.getFileHandle('canvas.json', { create: true })
    const writable = await fh.createWritable()
    await writable.write(JSON.stringify(data, null, 2))
    await writable.close()
    return true
  } catch {
    return false
  }
}
