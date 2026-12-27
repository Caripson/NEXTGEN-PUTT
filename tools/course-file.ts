/** The same bounded import for both terminal clients. No writes or remote resources. */
import { readFileSync, statSync } from 'node:fs'
import { ImportError, MAX_BYTES, readCourse } from '../src/course/format'
import type { Language } from '../src/lang/en'
import { sv } from '../src/lang/sv'

export function localHoles(file: string, t: Language) {
  const stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile())
    throw Error((t === sv ? 'Ange en lokal banfil' : 'Expected a local course file') + ' · ' + file)
  try {
    if (stat.size > MAX_BYTES) throw new ImportError('size')
    return readCourse(readFileSync(file, 'utf8')).holes
  } catch (error) {
    if (!(error instanceof ImportError)) throw error
    const reason = t.formatErrors[error.reason] + (error.field ? ' (' + error.field + ')' : '')
    throw Error(t.invalidFile + ' · ' + reason + ' · ' + file, { cause: error })
  }
}
