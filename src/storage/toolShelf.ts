import { isTool, type Tool } from '../editor/palette'

import { preferencesAllowed, shelfKey } from './consent'
export { shelfKey } from './consent'

function readList(value: unknown, limit: number) {
  if (!Array.isArray(value)) return []
  const list = new Set<Tool>()
  for (const name of value) {
    if (typeof name === 'string' && isTool(name)) list.add(name)
    if (list.size === limit) break
  }
  return [...list]
}

/** Pins and history belong to the device, never to the course format. */
export class ToolShelf {
  pins: Tool[] = []
  recent: Tool[] = []
  constructor(
    private store?: Pick<Storage, 'getItem' | 'setItem'>,
    private failed?: () => void,
    private remember: () => boolean = () => true,
  ) {
    try {
      const record = JSON.parse(store?.getItem(shelfKey) ?? '{}')
      this.pins = readList(record?.pins, 100)
      if (remember()) this.recent = readList(record?.recent, 8)
    } catch {
      /* Start with an empty shelf if another version wrote malformed data. */
    }
  }
  private persist() {
    try {
      this.store?.setItem(
        shelfKey,
        JSON.stringify({ pins: this.pins, recent: this.remember() ? this.recent : undefined }),
      )
    } catch {
      this.failed?.()
    }
  }
  used(tool: Tool) {
    this.recent = [tool, ...this.recent.filter((x) => x !== tool)].slice(0, 8)
    if (this.remember()) this.persist()
  }
  toggle(tool: Tool) {
    this.pins = this.pins.includes(tool) ? this.pins.filter((x) => x !== tool) : [tool, ...this.pins]
    this.persist()
  }
  static load(failed: () => void) {
    try {
      return new ToolShelf(localStorage, failed, preferencesAllowed)
    } catch {
      failed()
      return new ToolShelf()
    }
  }
}
