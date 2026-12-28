import { islandSoils, type IslandSoil } from '../course/landform'
import type { Game } from '../game'
import { NumberField, SelectField } from './Fields'

export function IslandFields({
  g,
  soil,
  beach,
  update,
}: {
  g: Game
  soil: IslandSoil
  beach: number
  update: (p: { soil?: IslandSoil; beach?: number }) => void
}) {
  const t = g.lang.sculpt
  return (
    <>
      <SelectField
        name={t.ground}
        options={islandSoils}
        labels={t.soil}
        value={soil}
        change={(soil) => update({ soil })}
      />
      <NumberField
        name={t.shore}
        value={beach}
        min={0.04}
        max={12}
        step={0.05}
        unit="m"
        change={(beach) => update({ beach })}
      />
    </>
  )
}
