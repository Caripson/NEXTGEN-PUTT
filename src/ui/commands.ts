import { isAnimal } from '../course/fauna'
import { MAX_PARTS } from '../course/format'
import { isMovingTool } from '../course/obstacles'
import { dimensions } from '../editor/reshape'
import type { Game } from '../game'
import type { SymbolName } from './Icon'
import type { Language } from '../lang/en'

export type CompactAction = keyof Language['tools']['short']
export interface Command {
  id: string
  icon: SymbolName
  label: string
  short?: string
  tip: string
  key?: string
  run?: () => void
}

export function commands(g: Game, all = false) {
  const s = g.studio!,
    d = s.d,
    t = g.lang,
    k = t.tools
  const free = d.hole.parts.length < MAX_PARTS
  const track = !!d.course.faces.length
  const tee = d.hole.parts.some((p) => p.kind === 'tee')
  const strip = tee || d.hole.parts.some((p) => p.kind === 'cup')
  const scenic = !d.multiple && d.selected && isAnimal(d.selected)
  const moving = !!scenic || d.hole.parts.some((p) => isMovingTool(p.kind))
  const list: Command[] = []
  const add = (
    id: CompactAction,
    icon: SymbolName,
    label: string,
    tip: string,
    run: () => void,
    key?: string,
    enabled = true,
  ) => {
    if (enabled || all)
      list.push({ id, icon, label, short: k.short[id], tip, key, run: enabled ? run : undefined })
  }
  add(
    'draw',
    'route',
    strip ? t.draw.strip : t.draw.title,
    strip ? t.draw.portHelp : t.draw.tip,
    () => s.startPath(),
    'B',
    free,
  )
  add('area', 'contour', t.sculpt.title, k.area, () => s.startSculpt(), 'U', free)
  add('paint', 'brush', t.paint.title, k.paint, () => s.startLandscape(), 'P')
  add(
    'sets',
    'stacks',
    t.selection.sets,
    k.sets,
    () => {
      s.setsOpen = true
      s.invalidate()
    },
    undefined,
    free,
  )
  add('lab', 'trajectory', t.lab.title, k.lab, () => s.startLab(), 'J', tee)
  add('probe', 'section', t.survey.title, k.probe, () => s.startSurvey(), 'I', track)
  add('camera', 'camera', t.survey.tee, k.camera, () => s.startSurvey(true), undefined, track && tee)
  add(
    'timing',
    'clock',
    scenic ? t.motion.title : t.timing.title,
    scenic ? t.motion.animal : moving ? k.timing : k.missing,
    () => s.startTiming(),
    'T',
    moving,
  )
  if (all) {
    const shape = d.selected && !d.selected.locked && !d.multiple && dimensions(d.selected).length > 0
    if (s.pathSource)
      list.push({
        id: 'revise',
        icon: 'route',
        label: t.draw.revise,
        tip: t.draw.reviseTip,
        key: '⇧ B',
        run: () => s.startPath(true),
      })
    list.push(
      {
        id: 'share',
        label: t.link.title,
        icon: 'share',
        tip: t.link.tip,
        run: () => g.share([d.hole]),
      },
      {
        id: 'sky',
        label: t.sky.title,
        icon: 'sunshine',
        tip: t.sky.tip,
        key: 'W',
        run: () => s.startSky(g.prefs.reduced),
      },
      {
        id: 'material',
        label: t.coat.title,
        icon: 'brush',
        tip: t.coat.desc,
        key: '⇧ P',
        run: track ? () => s.startLandscape(true) : undefined,
      },
      {
        id: 'shape',
        icon: 'ruler',
        label: t.reshape.title,
        tip: shape ? k.shape : k.select,
        key: 'G',
        run: shape ? () => s.toggleShape() : undefined,
      },
      {
        id: 'group',
        icon: 'multi',
        label: t.selection.multi,
        tip: k.multi,
        key: 'M',
        run: () => s.multi(true),
      },
      {
        id: 'name-layer',
        icon: 'layers',
        label: t.layer.create,
        tip: t.layer.groupTip,
        key: '⌘ / Ctrl G',
        run: d.selected ? () => s.nameLayer() : undefined,
      },
      {
        id: 'protect-selection',
        icon: d.anyLocked ? 'unlock' : 'lock',
        label: d.anyLocked ? t.layer.unlock : t.layer.lock,
        tip: t.layer.lockTip,
        key: '⌘ / Ctrl ⇧ G',
        run: d.selected ? () => d.lock(!d.anyLocked) : undefined,
      },
      {
        id: 'layers',
        icon: 'list',
        label: t.selection.layers,
        tip: k.layers,
        key: 'L',
        run: () => s.activate('layers'),
      },
      {
        id: 'scene',
        icon: 'scene',
        label: t.environment,
        tip: k.scene,
        run: () => s.activate('conditions'),
      },
      {
        id: 'checks',
        icon: 'tick',
        label: t.validation,
        tip: k.checks,
        run: () => s.activate('validation'),
      },
      {
        id: 'history',
        icon: 'clock',
        label: t.versions,
        tip: k.history,
        run: () => s.activate('versions'),
      },
      { id: 'inspect', icon: 'cube', label: '3D', tip: k.inspect, key: 'V', run: () => s.inspect() },
    )
  }
  return list
}
