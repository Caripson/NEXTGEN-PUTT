import { distance, type Point } from '../course/model'
import { lineDistance2 } from '../course/triangulate'

export function simplifyLine<T extends Point>(path: readonly T[], tolerance: number) {
  if (path.length < 3) return [...path]
  const result = [path[0]]
  const limit = tolerance ** 2
  // Iterative Ramer-Douglas-Peucker. Preserve the points where the user
  // actually turned rather than every collinear pointer sample.
  const ranges = [[0, path.length - 1]]
  while (ranges.length) {
    const [a, b] = ranges.pop()!
    let max = limit,
      index = -1
    for (let i = a + 1; i < b; i++) {
      const d = lineDistance2(path[i], path[a], path[b])
      if (d > max) {
        max = d
        index = i
      }
    }
    if (index < 0) {
      if (distance(result.at(-1)!, path[b]) > 0.002) result.push(path[b])
    } else ranges.push([index, b], [a, index])
  }
  return result
}
