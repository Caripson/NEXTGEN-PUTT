import { en } from '../lang/en'
import { sv } from '../lang/sv'
import { Icon } from './Icon'

/** Keep the spoken name in sync across both entry points. */
export function LanguageButton({
  code,
  change,
  home = false,
}: {
  code: string
  change: () => void
  home?: boolean
}) {
  const hint = code === 'sv' ? sv.switchLanguage : en.switchLanguage
  return (
    <button
      className={home ? 'glass language' : 'lang'}
      onClick={change}
      aria-label={code.toUpperCase() + ' · ' + hint}
      title={hint}
    >
      <Icon name="globe" size={home ? 19 : 18} />
      {code.toUpperCase()}
    </button>
  )
}
