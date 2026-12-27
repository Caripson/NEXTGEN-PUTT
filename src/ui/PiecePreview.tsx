import { isScenery } from '../course/objects'
import type { Tool } from '../editor/palette'
import { tips as en } from '../lang/parts-en'
import { tips as sv } from '../lang/parts-sv'
import { PartArt } from './PartArt'

export function tip(tool: Tool, lang: string, fallback: string) {
  return tool === 'decor' ? fallback : ((lang === 'sv' ? sv[tool] : en[tool]) ?? fallback)
}

const thumbs = import.meta.glob<string>('./previews/*.webp', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})

export function PiecePreview({ tool }: { tool: Tool }) {
  const src = thumbs['./previews/' + tool + '.webp']
  if (src)
    return (
      <img
        draggable={false}
        loading="lazy"
        decoding="async"
        className="part-preview"
        src={src}
        alt=""
      />
    )
  return <PartArt kind={isScenery(tool) ? 'decor' : tool} />
}
