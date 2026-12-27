/** Read-only example client of the portable domain code. */
import { readFileSync, statSync } from 'node:fs'
import { ImportError, MAX_BYTES, readCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { validate } from '../src/course/validate'
import { completesCourse } from '../src/editor/draft'
import { strokeCount } from '../src/lang/counts'
import { en } from '../src/lang/en'
import { sv } from '../src/lang/sv'
import type { Shot } from '../src/simulation/physics'

const t = process.argv.slice(3).includes('--sv') ? sv : en
const usage =
  t === sv
    ? 'npm run holecheck -- bana.ngputt.json [--sv] [--hole 1] [--seed 1] [--shot riktning kraft tidssteg]…'
    : 'npm run holecheck -- file.ngputt.json [--sv] [--hole 1] [--seed 1] [--shot yaw power tick]…'

function check(file: string, args: string[]) {
  if (!file || file === '--help') {
    console.log(usage)
    return file === '--help'
  }
  let index = 0,
    seed = 1
  const shots: Shot[] = []
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--sv':
        break
      case '--seed':
        seed = Number(args[++i])
        break
      case '--hole':
        index = Number(args[++i])
        if (!Number.isInteger(index) || index < 1) throw Error(usage)
        break
      case '--shot': {
        const yaw = Number(args[++i]),
          power = Number(args[++i]),
          tick = Number(args[++i])
        if (
          !Number.isFinite(yaw) ||
          !(power > 0 && power <= 1) ||
          !Number.isSafeInteger(tick) ||
          tick < 0 ||
          shots.length >= 8
        )
          throw Error(usage)
        shots.push({ yaw, power, tick })
        break
      }
      default:
        throw Error(usage)
    }
  }
  if (!Number.isSafeInteger(seed)) throw Error(usage)
  const stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile())
    throw Error((t === sv ? 'Ange en lokal banfil' : 'Expected a local course file') + ' · ' + file)
  if (stat.size > MAX_BYTES) throw new ImportError('size')
  const { holes } = readCourse(readFileSync(file, 'utf8'))
  if (index > holes.length || (!index && shots.length && holes.length > 1))
    throw Error(
      (t === sv ? 'Välj ett hål med --hole från 1 till ' : 'Choose a single --hole from 1 to ') +
        holes.length,
    )
  let valid = true
  for (const [j, h] of holes.entries()) {
    if (index && index !== j + 1) continue
    const c = compile(h)
    const issues = validate(h, c)
    console.log(
      j +
        1 +
        '. ' +
        h.name +
        ' · par ' +
        h.par +
        ' · ' +
        h.parts.length +
        ' ' +
        (h.parts.length === 1 ? (t === sv ? 'del' : 'part') : t.parts.toLowerCase()) +
        ' · ' +
        h.conditions.place,
    )
    for (const issue of issues) {
      console.log(
        '  ' + (issue.fatal ? '✗' : '△') + ' ' + (issue.id ?? '') + ' ' + t.problems[issue.key],
      )
      if (issue.fatal) valid = false
    }
    if (shots.length && valid) {
      const sunk = completesCourse(c, seed, shots)
      console.log(
        '  ' +
          (sunk ? '✓' : '✗') +
          ' ' +
          strokeCount(t, shots.length) +
          ' · ' +
          (t === sv ? 'frö ' : 'seed ') +
          seed +
          ' · ' +
          (t === sv ? (sunk ? 'i kopp' : 'miss') : sunk ? 'holed' : 'miss'),
      )
      valid &&= sunk
    }
  }
  return valid
}

try {
  if (!check(process.argv[2], process.argv.slice(3))) process.exitCode = 1
} catch (error) {
  if (error instanceof ImportError) {
    const reason = t.formatErrors[error.reason] + (error.field ? ' (' + error.field + ')' : '')
    console.error(t.invalidFile + ' · ' + reason)
  } else console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
