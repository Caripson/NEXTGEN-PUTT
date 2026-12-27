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
  match(good.stdout, /frö 1 · i kopp/)
  equal(check('lagoon', ['--shot', '0', '0.05', '0']).status, 1)
  equal(check('temple', ['--shot', '1', 'NaN', '0']).status, 1)
  const tour = check('world-tour')
  equal(tour.status, 0, tour.stderr)
  match(tour.stdout, /9\. Last Light/)
})

test('All source paths shown on the welcome page are present in the checkout', () => {
  const text = readFileSync('src/welcome/Develop.tsx', 'utf8')
  const items = [...text.matchAll(/'(?:\/blob\/main\/)?([A-Za-z0-9._/-]+\.(?:ts|md|json))'/g)]
  if (items.length < 16) throw Error('Review the development guide links')
  for (const [, path] of items) equal(statSync(path).isFile(), true, path)
})
