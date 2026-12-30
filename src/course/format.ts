import {
  MAX_KNOTS,
  MAX_MOUNDS,
  LAYER_NAME,
  mounts,
  kinds,
  weatherEffects,
  skies,
  panoramas,
  places,
  scenery,
  surfaces,
  trims,
  type CourseFile,
} from './model'
import { MAX_HOLD, MAX_PINS, PIN_LIMIT, routeIssue } from './motion'
import { canRoute } from './fauna'
import { beamLimits } from './beam'
import { validContour } from './contour'
export const MAX_BYTES = 2 * 1024 * 1024
export const MAX_PARTS = 240
export const MAX_HOLES = 27
type Spec =
  | { type: 'number' | 'integer'; minimum: number; maximum: number }
  | {
      type: 'string'
      maxLength?: number
      minLength?: number
      pattern?: string
      enum?: readonly string[]
    }
  | { type: 'boolean' }
  | {
      type: 'object'
      properties: Record<string, Spec>
      required: string[]
      additionalProperties: false
    }
  | { type: 'array'; items: Spec; maxItems: number; minItems: number }
const number = (minimum: number, maximum: number, integer = false): Spec => ({
  type: integer ? 'integer' : 'number',
  minimum,
  maximum,
})
const titlePattern = String.raw`^[^\u0000-\u001f<>{}\\]+$`
const safeTitle = new RegExp(titlePattern)
const string = (maxLength: number, pattern = titlePattern): Spec => ({
  type: 'string',
  minLength: 1,
  maxLength,
  pattern,
})
const options = (values: readonly string[]): Spec => ({ type: 'string', enum: values })
const object = (properties: Record<string, Spec>, required = Object.keys(properties)): Spec => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const array = (items: Spec, maxItems: number, minItems = 1): Spec => ({
  type: 'array',
  items,
  maxItems,
  minItems,
})
const id = string(80, '^[a-zA-Z0-9_-]+$')
const name = string(64)
const unsafeText =
  /(?:https?:|\/\/|javascript:|data:|file:|vbscript:|url\s*\(|on\w+\s*=|=>|[<>]|\b(?:eval|function|alert)\s*\()/i
export function localTitle(text: string, previous: string, max = 64) {
  const value = text
    .replace(/[<>{}\\]/g, '')
    .trim()
    .slice(0, max)
  return value && !unsafeText.test(value) && safeTitle.test(value) ? value : previous
}
const color = string(7, '^#[0-9a-fA-F]{6}$')
const angle = number(-360, 360)
const bool: Spec = { type: 'boolean' }
const part = object(
  {
    id,
    kind: options(kinds),
    layer: string(LAYER_NAME),
    locked: bool,
    x: number(-80, 80),
    y: number(-8, 24),
    z: number(-80, 80),
    yaw: angle,
    width: number(0.1, 24),
    length: number(0.05, 48),
    height: number(0.04, 12),
    rise: number(-12, 12),
    turn: number(-360, 360),
    bank: number(-0.9, 0.9),
    edgeWidth: number(0, 12),
    walls: number(0, 15, true),
    surface: options(surfaces),
    trim: options(trims),
    color,
    speed: number(-240, 240),
    phase: angle,
    shelter: number(0, 1),
    route: object({
      loop: bool,
      pins: array(
        object(
          {
            x: number(-PIN_LIMIT, PIN_LIMIT),
            z: number(-PIN_LIMIT, PIN_LIMIT),
            hold: number(0, MAX_HOLD),
          },
          ['x', 'z'],
        ),
        MAX_PINS,
        2,
      ),
    }),
    lamp: object({
      distance: number(...beamLimits.distance),
      rise: number(...beamLimits.rise),
      radius: number(...beamLimits.radius),
      intensity: number(...beamLimits.intensity),
    }),
    decor: options(scenery),
    mount: options(mounts),
    mirror: bool,
    drape: bool,
    outline: array(
      object({ x: number(-0.5, 0.5), z: number(-0.5, 0.5), rail: bool }, ['x', 'z']),
      MAX_KNOTS,
      3,
    ),
    mounds: array(
      object({
        x: number(-0.5, 0.5),
        z: number(-0.5, 0.5),
        radius: number(0.1, 10),
        height: number(-3, 3),
      }),
      MAX_MOUNDS,
      0,
    ),
  },
  ['id', 'kind', 'x', 'y', 'z', 'yaw'],
)
const baseConditions = {
  place: options(places),
  daylight: number(0, 1),
  cycle: bool,
  wind: number(0, 16),
  bearing: angle,
  gust: number(0, 1),
  vegetation: number(0, 2),
  lights: number(0, 2),
  turf: color,
  border: options(trims),
}
const conditions = object(
  {
    ...baseConditions,
    weather: options(weatherEffects),
    petalDrag: bool,
    sky: object(
      {
        mode: options(skies),
        panorama: options(panoramas),
        azimuth: number(-180, 180),
        phase: number(0, 1),
      },
      ['mode'],
    ),
  },
  Object.keys(baseConditions),
)
const hole = object({
  id,
  revision: number(1, 1e9, true),
  name,
  par: number(1, 8, true),
  conditions,
  parts: array(part, MAX_PARTS, 0),
})
export const schema = object({
  format: options(['ngputt']),
  version: number(1, 1, true),
  name,
  holes: array(hole, MAX_HOLES),
})
export class ImportError extends Error {
  constructor(
    public reason: 'size' | 'json' | 'value' | 'version' | 'duplicate' | 'unsafe',
    public field = '',
  ) {
    super(reason + ' ' + field)
  }
}
function check(v: unknown, spec: Spec, field: string) {
  const fail = (): never => {
    throw new ImportError(field === 'version' ? 'version' : 'value', field)
  }
  switch (spec.type) {
    case 'number':
    case 'integer':
      if (
        typeof v !== 'number' ||
        !Number.isFinite(v) ||
        v < spec.minimum ||
        v > spec.maximum ||
        (spec.type === 'integer' && !Number.isInteger(v))
      )
        fail()
      break
    case 'boolean':
      if (typeof v !== 'boolean') fail()
      break
    case 'string':
      if (typeof v !== 'string') return fail()
      if (unsafeText.test(v)) throw new ImportError('unsafe', field)
      if (
        !v.trim() ||
        v.length > (spec.maxLength ?? 80) ||
        (spec.pattern && !new RegExp(spec.pattern).test(v)) ||
        (spec.enum && !spec.enum.includes(v))
      )
        fail()
      break
    case 'object':
      if (typeof v !== 'object' || !v || Array.isArray(v)) return fail()
      for (const key of spec.required) if (!Object.hasOwn(v, key)) throw new ImportError('value', key)
      for (const [key, val] of Object.entries(v)) {
        if (!Object.hasOwn(spec.properties, key)) throw new ImportError('unsafe', field)
        check(val, spec.properties[key], key)
      }
      break
    case 'array':
      if (!Array.isArray(v) || v.length > spec.maxItems || v.length < spec.minItems) return fail()
      for (const item of v) check(item, spec.items, field)
  }
}
export function readCourse(text: string): CourseFile {
  if (text.length > MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES)
    throw new ImportError('size')
  let data: CourseFile
  try {
    data = JSON.parse(text)
  } catch {
    throw new ImportError('json')
  }
  check(data, schema, 'ngputt')
  for (const h of data.holes) {
    for (const p of h.parts) {
      if (!validContour(p)) throw new ImportError('value', 'outline')
      if (p.route && (!canRoute(p) || routeIssue(p.route))) throw new ImportError('value', 'route')
    }
    if (new Set(h.parts.map((p) => p.id)).size !== h.parts.length) throw new ImportError('duplicate')
  }
  return data
}
export function writeCourse(data: CourseFile) {
  const compact = JSON.stringify(data)
  readCourse(compact)
  const pretty = JSON.stringify(data, null, 2)
  return new TextEncoder().encode(pretty).length > MAX_BYTES ? compact : pretty
}
