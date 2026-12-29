/** Optional local storage starts disabled. A decision only belongs to
 * NEXTGEN PUTT. Never inspect, clear or write keys belonging to other apps
 * that share this GitHub Pages origin. */
export const consentKey = 'ngputt.privacy.v1'
export const settingsKey = 'ngputt.preferences.v1'
export const languageKey = 'ngputt.language.v1'
export const shelfKey = 'ngputt.tools.v1'
export interface StorageChoice {
  preferences: boolean
  history: boolean
}
export const necessary: Readonly<StorageChoice> = { preferences: false, history: false }
export const allStorage: Readonly<StorageChoice> = { preferences: true, history: true }

export function parseChoice(raw: string | null): StorageChoice | undefined {
  try {
    const c = JSON.parse(raw ?? 'null')
    if (c && typeof c.preferences === 'boolean' && typeof c.history === 'boolean')
      return { preferences: c.preferences, history: c.history }
  } catch {
    /* Corrupt decisions never enable either option. */
  }
}
function read() {
  try {
    return parseChoice(localStorage.getItem(consentKey))
  } catch {
    return undefined
  }
}
let current = read()
let memoryOnly = false
const observers = new Set<() => void>()
export const consent = () => current
export const historyAllowed = () => current?.history === true
export const preferencesAllowed = () => current?.preferences === true
export function observeChoice(change: () => void) {
  observers.add(change)
  return () => {
    observers.delete(change)
  }
}
function notify() {
  for (const handle of observers) handle()
}
function refresh() {
  if (memoryOnly) return
  const next = read()
  if (next?.preferences === current?.preferences && next?.history === current?.history) return
  current = next
  notify()
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === consentKey || e.key === null) refresh()
  })
  window.addEventListener('pageshow', refresh)
}
export async function chooseStorage(choice: StorageChoice) {
  current = { preferences: choice.preferences, history: choice.history }
  let saved = true
  try {
    localStorage.setItem(consentKey, JSON.stringify(current))
    if (!current.preferences) {
      localStorage.removeItem(settingsKey)
      const shelf = localStorage.getItem(shelfKey)
      if (shelf) {
        let tools
        try {
          tools = JSON.parse(shelf)
        } catch {
          // Corrupt summaries have no usable pins to preserve.
        }
        if (Array.isArray(tools?.pins) && tools.pins.length)
          localStorage.setItem(shelfKey, JSON.stringify({ pins: tools.pins }))
        else localStorage.removeItem(shelfKey)
      }
    }
  } catch {
    saved = false
  }
  memoryOnly = !saved
  notify()
  if (!choice.history) {
    // Use a single read/write transaction, preserving explicitly starred
    // shots and both in-progress match slots. Skip an unused database.
    try {
      if (
        !indexedDB.databases ||
        (await indexedDB.databases()).some((entry) => entry.name === 'nextgen-putt')
      ) {
        const { Database } = await import('./database')
        const db = new Database(() => {
          saved = false
        })
        await db.forgetAutomatic()
        await db.close()
      }
    } catch {
      saved = false
    }
  }
  return saved
}
