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
  'All game content, course designs, graphics, sound generators, tooling and documentation created for NEXTGEN PUTT are covered by the project MIT license. The distributions below retain their own licenses. Models, geometry, animation and lighting were created for the game. Original material maps were generated with OpenAI ImageGen and encoded as local WebP files. The welcome page and Studio use captures from the game renderer. All resources are packaged locally.',
  '',
  'Music, club and cup samples, fireworks, crowd cheers and five location effects were created for this game with OpenAI Sound. The First Flight opening theme, the eighteen location tracks, the original stroke and celebration samples and the Expedition effects are part of the project MIT release. Their production notes and prompts are in [art/audio](https://github.com/Caripson/NEXTGEN-PUTT/tree/main/art/audio).',
  '',
  'First Flight is an original animated short. The [renderer, lettering and audio master](https://github.com/Caripson/NEXTGEN-PUTT/tree/main/art/premiere) and the four local encodes share the project MIT license. The reflected sunset uses Qwantani Sunset from the CC0 collection below.',
  '',
  '## CC0 assets',
  '',
  'HDR panoramas by Greg Zaal, with sky edits by Jarod Guest, from [Poly Haven](https://polyhaven.com/license) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The upper hemispheres are stored as logarithmic radiance in the local sky textures.',
  '',
  '- [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)',
  '- [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky)',
  '- [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky)',
  '',
  'Additional environmental and impact sounds are from [SFXMint on Hugging Face](https://huggingface.co/datasets/flreey/sfxmint-cc0-sound-effects) under CC0 1.0, snapshot ce2c4ab553e674f18ca6ec71b5daa3c6491441cf. The original source files and verification hashes are listed in [the audio manifest](https://github.com/Caripson/NEXTGEN-PUTT/blob/main/art/audio/sfxmint.json).',
  '',
  ...Object.entries(
    JSON.parse(readFileSync('art/audio/sfxmint.json', 'utf8')).files as Record<
      string,
      { title: string; url: string }
    >,
  ).map(([file, entry]) => '- [' + entry.title + '](' + entry.url + ') · ' + file),
  '',
  '## Software',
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
