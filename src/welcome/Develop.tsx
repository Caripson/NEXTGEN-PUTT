import { useState } from 'react'
import { Icon } from '../ui/Icon'
import type { WelcomeText } from './content/sv'
import { repo } from './shared'
const commands = 'git clone ' + repo + '.git\ncd NEXTGEN-PUTT\nnpm ci\nnpm run dev'
const modules = [
  [
    'docs/COURSE_FORMAT.md',
    'docs/examples/faraos-vik.ngputt.json',
    'tools/showcase.ts',
    'src/course/format.ts',
    'tests/tour.test.ts',
  ],
  [
    'src/course/objects.ts',
    'src/render/objects/plants.ts',
    'src/render/props.ts',
    'src/lang/sv.ts',
    'src/lang/en.ts',
  ],
  [
    'src/course/obstacles.ts',
    'src/course/geometry.ts',
    'src/render/objects/obstacles.ts',
    'src/simulation/physics.ts',
    'tests/objects.test.ts',
  ],
  [
    'src/course/model.ts',
    'src/render/environments.ts',
    'src/render/krabi.ts',
    'src/render/atmosphere.ts',
    'src/audio/soundscape.ts',
  ],
]
export function Develop({ t }: { t: WelcomeText }) {
  const [status, notify] = useState<'manual' | 'copied'>()
  async function copy() {
    try {
      await navigator.clipboard.writeText(commands)
      notify('copied')
    } catch {
      notify('manual')
    }
  }
  return (
    <section id="develop" className="workshop wrap">
      <div className="half">
        <div className="overline">
          <i />
          {t.open}
        </div>
        <h2>{t.devTitle}</h2>
        <p>{t.devIntro}</p>
        <div className="resources">
          <a className="source-link" href={repo}>
            {t.code}
            <Icon name="arrow" size={17} />
          </a>
          <a className="source-link" href={repo + '/blob/main/docs/EXTENDING.md'}>
            {t.guide}
            <Icon name="arrow" size={17} />
          </a>
          <a className="source-link" href={repo + '/blob/main/CONTRIBUTING.md'}>
            {t.contribute}
            <Icon name="arrow" size={17} />
          </a>
        </div>
        <h3>{t.run}</h3>
        <p className="fine">{t.prereq}</p>
        <div className="terminal">
          <button aria-label={t.copy} title={t.copy} onClick={copy}>
            <Icon name={status === 'copied' ? 'tick' : 'copy'} size={18} />
          </button>
          <pre tabIndex={0}>
            <code>{commands}</code>
          </pre>
        </div>
        <small role="status">{status && t[status]}</small>
        <p className="fine">{t.check}</p>
      </div>
      <div className="projects">
        <h3>{t.task}</h3>
        {t.modules.map(([name, desc], i) => (
          <details key={i} open={i === 0 ? true : undefined}>
            <summary>
              {name}
              <Icon name="plus" size={20} />
            </summary>
            <p>{desc}</p>
            <div>
              {modules[i].map((file) => (
                <a key={file} href={repo + '/blob/main/' + file}>
                  <code>{file}</code>
                  <Icon name="arrow" size={15} />
                </a>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
