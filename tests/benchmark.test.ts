import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { deepEqual, equal, match, ok } from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readCourse, writeCourse } from '../src/course/format'
import { levels } from '../src/rules/match'

test('Benchmark preserves imported playlist positions, captures replayable commands and separates tour results', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'ngputt-trials-'))
  const cli = (tool: string, ...args: string[]) =>
    spawnSync(
      process.execPath,
      ['--import', import.meta.resolve('tsx'), resolve('tools/' + tool + '.ts'), ...args],
      {
        encoding: 'utf8',
        cwd,
        env: { ...process.env, TRIALS: '1' },
      },
    )
  try {
    const source = resolve('public/examples/lagoon.ngputt.json')
    const data = readCourse(readFileSync(source, 'utf8'))
    const course = writeCourse({ ...data, holes: [data.holes[0], data.holes[0]] })
    const file = 'Two laps.ngputt.json'
    writeFileSync(join(cwd, file), course)
    const result = cli('benchmark', file, source, '--sv')
    equal(result.status, 0, result.stderr)
    match(result.stdout, /snittslag/)
    match(result.stdout, /1\.2 Crystal Lagoon Master/)
    match(result.stdout, /2\.1 Crystal Lagoon Master/)
    equal(readFileSync(join(cwd, file), 'utf8'), course)
    equal(existsSync(join(cwd, '.artifacts/ai-results.json')), false)
    const report = join(cwd, '.artifacts/studio-results.json')
    const raw = readFileSync(report, 'utf8')
    const rows = JSON.parse(raw) as {
      source: { file: number; position: number }
      level: string
      finished: boolean
      holecheck: string
    }[]
    equal(rows.length, 3 * levels.length)
    for (const [file, position] of [
      [1, 1],
      [1, 2],
      [2, 1],
    ]) {
      const excerpt = rows.filter((r) => r.source.file === file && r.source.position === position)
      deepEqual(
        excerpt.map((r) => r.level),
        [...levels],
      )
    }
    const last = rows.find((r) => r.source.position === 2 && r.level === 'Master')
    ok(last?.finished)
    match(last.holecheck, /^--hole 2 --seed 1729 --shot /)
    const proof = cli('holecheck', file, ...last.holecheck.split(' '))
    equal(proof.status, 0, proof.stderr)
    match(proof.stdout, /1 stroke · seed 1729 · holed/)
    writeFileSync(join(cwd, file), '{')
    const broken = cli('benchmark', file, '--sv')
    equal(broken.status, 1)
    match(broken.stderr, /Ogiltig JSON/)
    const draft = writeCourse({ ...data, holes: [{ ...data.holes[0], parts: [] }] })
    writeFileSync(join(cwd, file), draft)
    equal(cli('benchmark', file).status, 1)
    equal(readFileSync(report, 'utf8'), raw)
  } finally {
    rmSync(cwd, { force: true, recursive: true })
  }
})
