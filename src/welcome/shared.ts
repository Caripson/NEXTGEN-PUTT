export const repo = 'https://github.com/Caripson/NEXTGEN-PUTT'
export const play = import.meta.env.BASE_URL + 'play/'
export const pictures = import.meta.glob<string>('./pictures/*.webp', {
  query: '?url&no-inline',
  eager: true,
  import: 'default',
})
export const photo = (id: string) => pictures['./pictures/' + id + '.webp']
export const anchors = ['play', 'expedition', 'studio', 'develop']
export const digits = (n: number) => String(n).padStart(2, '0')
