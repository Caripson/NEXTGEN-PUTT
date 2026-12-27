import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { equal, match } from 'node:assert/strict'
import { proofArguments } from '../src/editor/draft'
import { readFileSync, statSync } from 'node:fs'

function check(name: string, args: string[] = []) {
  const cmd = [
    '--import',
    'tsx',
    'tools/holecheck.ts',
    'public/examples/' + name + '.ngputt.json',
    ...args,
  ]
  return spawnSync(process.execPath, cmd, { encoding: 'utf-8' })
}

test('holecheck runs the saved Studio commands at full precision with no browser', () => {
  const args = proofArguments({ seed: 1, shots: [{ yaw: -1.230000000000003, power: 0.46, tick: 0 }] })
  equal(args, '--seed 1 --shot -1.230000000000003 0.46 0')
  const good = check('lagoon', ['--sv', ...args.split(' ')])
  equal(good.status, 0, good.stderr + good.stdout)
  match(good.stdout, /1 slag · frö 1 · i kopp/)
  const short = check('lagoon', ['--shot', '0', '0.05', '0'])
  equal(short.status, 1)
  match(short.stdout, /1 stroke · seed 1 · miss/)
  const retry = check('lagoon', ['--shot', '0', '0.05', '0', '--shot', '0', '0.05', '0'])
  equal(retry.status, 1)
  match(retry.stdout, /2 strokes · seed 1 · miss/)
  equal(check('temple', ['--shot', '1', 'NaN', '0']).status, 1)
  const tour = check('world-tour')
  equal(tour.status, 0, tour.stderr)
  match(tour.stdout, /9\. Last Light/)
  const noHole = check('world-tour', [...args.split(' '), '--sv'])
  equal(noHole.status, 1)
  match(noHole.stderr, /Välj ett hål med --hole från 1 till 9/)
  const missing = check('missing-course', ['--sv'])
  equal(missing.status, 1)
  match(missing.stderr, /Ange en lokal banfil/)
})

test('All source paths shown on the welcome page are present in the checkout', () => {
  const text = readFileSync('src/welcome/Develop.tsx', 'utf8')
  const items = [...text.matchAll(/'(?:\/blob\/main\/)?([A-Za-z0-9._/-]+\.(?:ts|md|json))'/g)]
  if (items.length < 16) throw Error('Review the development guide links')
  for (const [, path] of items) equal(statSync(path).isFile(), true, path)
})
