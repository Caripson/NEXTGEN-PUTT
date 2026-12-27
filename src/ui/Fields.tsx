import { useEffect, useState } from 'react'
import { clamp } from '../course/model'
import { localTitle } from '../course/format'
import { Icon } from './Icon'
export function NumberField({
  name,
  value,
  min,
  max,
  step = 0.1,
  unit = '',
  change,
}: {
  name: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  change: (n: number) => void
}) {
  const [local, set] = useState<string>()
  useEffect(() => set(undefined), [value])
  function apply(v: number) {
    set(undefined)
    if (!Number.isFinite(v)) return
    const n = +clamp(v, min, max).toFixed(3)
    if (n !== value) change(n)
  }
  return (
    <div className="numeric">
      <span>
        {name}
        {unit ? ' (' + unit + ')' : ''}
      </span>
      <div>
        <button aria-label={name + ' −'} onClick={() => apply(value - step)} disabled={value <= min}>
          <Icon name="minus" size={16} />
        </button>
        <input
          aria-label={name}
          inputMode="decimal"
          type="text"
          value={local ?? Number(value.toFixed(3))}
          onChange={(e) => set(e.target.value)}
          onBlur={(e) =>
            apply(e.target.value.trim() ? Number(e.target.value.replace(',', '.')) : value)
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'ArrowUp') apply(value + step)
            if (e.key === 'ArrowDown') apply(value - step)
          }}
        />
        <button aria-label={name + ' +'} onClick={() => apply(value + step)} disabled={value >= max}>
          <Icon name="plus" size={16} />
        </button>
      </div>
    </div>
  )
}
export function TextField({
  name,
  value,
  change,
  max = 64,
}: {
  name: string
  value: string
  change: (s: string) => void
  max?: number
}) {
  const [text, set] = useState(value)
  useEffect(() => set(value), [value])
  return (
    <input
      aria-label={name}
      type="text"
      value={text}
      maxLength={max}
      onChange={(e) => set(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onBlur={() => {
        const next = localTitle(text, value, max)
        set(next)
        if (next !== value) change(next)
      }}
    />
  )
}
export function SelectField<T extends string>({
  name,
  options,
  labels,
  value,
  change,
}: {
  name: string
  options: readonly T[]
  labels: readonly string[]
  value: T
  change: (s: T) => void
}) {
  return (
    <label className="prop-field">
      {name}
      <select aria-label={name} value={value} onChange={(e) => change(e.currentTarget.value as T)}>
        {options.map((id, i) => (
          <option key={id} value={id}>
            {labels[i]}
          </option>
        ))}
      </select>
    </label>
  )
}
export function PaintField({
  name,
  value,
  change,
}: {
  name: string
  value: string
  change: (s: string) => void
}) {
  const [local, set] = useState(value)
  useEffect(() => set(value), [value])
  return (
    <label className="prop-field">
      {name}
      <input
        aria-label={name}
        type="color"
        value={local}
        onChange={(e) => {
          set(e.target.value)
          change(e.target.value)
        }}
      />
    </label>
  )
}
