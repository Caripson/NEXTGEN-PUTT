import { isClockwork } from '../course/kinematics'
import { moverRadius } from '../course/obstacles'
import { WATER, normalize } from '../course/geometry'
import { part, trackTools, obstacles, type Decoration, type Kind, type Part } from '../course/model'
import { collections, isScenery, objects, scenery, type Collection } from '../course/objects'
interface PaletteLabels {
  decors: Record<Decoration, string>
  partNames: Record<Kind, string>
  collections: Record<Shelf, string>
  essentials: string
  details: string
}
export type Tool = Kind | Decoration
export const catalogue: Tool[] = [...trackTools, ...obstacles, 'island', ...scenery]
export const isTool = (id: string): id is Tool => catalogue.includes(id as Tool)
export type Shelf = 'all' | 'track' | 'obstacles' | Collection
export const shelves: Shelf[] = ['all', 'track', 'obstacles', ...collections]
export function groupOf(tool: Tool): Shelf {
  if (tool === 'island') return 'terrain'
  if (isScenery(tool)) return objects[tool].group
  if ((trackTools as readonly Kind[]).includes(tool)) return 'track'
  return 'obstacles'
}
export const nameOf = (t: PaletteLabels, id: Tool) => (isScenery(id) ? t.decors[id] : t.partNames[id])
export const toolOf = (p: Part): Tool => (p.kind === 'decor' ? (p.decor ?? 'palm') : p.kind)
// Airborne props start clear of the ground, with no automatic soil column.
export const clearanceAboveGround = (tool: Tool) =>
  tool === 'balloon' ? 5.8 : tool === 'cableCar' ? 4.8 : 0
export function defaultsFor(tool: Tool): Part {
  if (tool === 'island') return part(tool, 'cursor', 0, 0, -0.19)
  if (tool === 'gate') return { ...part(tool, 'cursor'), speed: 45 }
  if (!isScenery(tool)) return part(tool, 'cursor')
  const { height, floating } = objects[tool]
  const clearance = clearanceAboveGround(tool)
  return {
    ...part('decor', 'cursor'),
    decor: tool,
    height,
    mount: clearance > 0 || tool === 'rorbu' ? 'none' : 'auto',
    y: floating ? WATER : clearance,
  }
}
export const reach = (p: Part) =>
  p.kind === 'decor'
    ? (p.height ?? 3) * objects[p.decor ?? 'palm'].radius
    : isClockwork(p.kind)
      ? moverRadius(normalize(p))
      : p.kind === 'slider'
        ? ((p.width ?? 1.6) + (p.length ?? 0.58)) / 2
        : (p.width ?? p.length ?? 0.65) / 2
export const quick: Tool[] = ['tee', 'cup', 'straight', 'palm', 'pyramid', 'cave']
export const simplify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
export function sections(t: PaletteLabels, shelf: Shelf, search: string, pins: Tool[] = []) {
  const term = simplify(search)
  const standard = shelf === 'all' && !term
  const result: { title: string; tools: Tool[] }[] = []
  const preferred = standard && pins.length ? pins : quick
  if (standard) result.push({ title: t.essentials, tools: preferred })
  for (const group of shelves.slice(1)) {
    if (shelf !== 'all' && group !== shelf) continue
    const tools = catalogue.filter(
      (tool) =>
        groupOf(tool) === group &&
        !(standard && preferred.includes(tool)) &&
        (!term ||
          simplify(
            [nameOf(t, tool), tool, t.collections[group], isScenery(tool) ? t.details : ''].join(' '),
          ).includes(term)),
    )
    if (tools.length) result.push({ title: t.collections[group], tools })
  }
  return result
}
