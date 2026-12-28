import type { Hole } from '../course/model'
import { thumbnail } from '../editor/thumbnail'
const gallery = import.meta.glob<string>('./gallery/*.webp', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})
// A playlist owns an immutable snapshot. Cache by object rather than hole
// ID, which can be shared by different revisions of the same hole.
const imgCache = new WeakMap<Hole, string>()
export function Plan({ h, cover }: { h?: Hole; cover?: string }) {
  const src = gallery['./gallery/' + cover + '.webp']
  if (src) return <img alt="" className="thumb" loading="lazy" decoding="async" src={src} />
  if (!h) return <span className="new-thumb" />
  let image = imgCache.get(h)
  if (!image) {
    image = thumbnail(h)
    imgCache.set(h, image)
  }
  return <img alt="" className="thumb" src={image} />
}
