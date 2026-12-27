import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const packages = [
  ['react', 'Component rendering', 'https://github.com/facebook/react'],
  ['react-dom', 'DOM bindings', 'https://github.com/facebook/react'],
  ['scheduler', 'Task scheduling used by React DOM', 'https://github.com/facebook/react'],
  ['three', 'WebGL rendering and geometry primitives', 'https://github.com/mrdoob/three.js'],
  [
    'vite',
    'Build-time bundler and generated browser preload helpers',
    'https://github.com/vitejs/vite',
  ],
]
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const lines = [
  '# Third-party notices',
  '',
  'All game content, course designs, graphics, sound generators, tooling and documentation created for NEXTGEN PUTT are covered by the project MIT license. The distributions below retain their own licenses. The playable application contains no downloaded sound, models, photos, fonts or external services.',
  '',
  'This list covers code included in the static delivery. Local build, testing and analysis tools are installed separately using the lockfile. Their licenses accompany the npm packages.',
  '',
  '| Source | Version | License | Purpose |',
  '| --- | --- | --- | --- |',
]
const texts = new Map<string, string[]>()
for (const [name, usage, repo] of packages) {
  const dir = 'node_modules/' + name
  const { license, version } = JSON.parse(readFileSync(dir + '/package.json', 'utf8'))
  assert.equal(license, 'MIT')
  assert.equal(version, lock.packages[dir].version)
  const text = readFileSync(dir + (name === 'vite' ? '/LICENSE.md' : '/LICENSE'), 'utf8')
    .split('# Licenses of bundled dependencies')[0]
    .trim()
  lines.push('| [' + name + '](' + repo + ') | ' + version + ' | ' + license + ' | ' + usage + ' |')
  const names = texts.get(text) ?? []
  names.push(name)
  texts.set(text, names)
}
for (const [text, names] of texts) lines.push('', '## ' + names.join(', '), '', '~~~text', text, '~~~')
const result = lines.join('\n') + '\n'
if (process.argv.includes('--write')) writeFileSync('THIRD_PARTY_NOTICES.md', result)
else
  assert.equal(
    readFileSync('THIRD_PARTY_NOTICES.md', 'utf8'),
    result,
    'Regenerate third-party notices after a dependency change.',
  )
