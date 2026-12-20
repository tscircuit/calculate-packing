import type { Point } from "@tscircuit/math-utils"
import { cross } from "../math/cross"

/** Monotone-chain convex-hull.  O(n log n). */
export const convexHull = (points: Point[]): Point[] => {
  if (points.length <= 1) return [...points]

  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const unique: Point[] = []
  for (const p of sorted) {
    const prev = unique[unique.length - 1]
    if (!prev || prev.x !== p.x || prev.y !== p.y) {
      unique.push(p)
    }
  }
  if (unique.length < 3) return unique

  const lower: Point[] = []
  for (const p of unique) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0
    )
      lower.pop()
    lower.push(p)
  }

  const upper: Point[] = []
  for (let i = unique.length - 1; i >= 0; i--) {
    const p = unique[i]
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p!) <= 0
    )
      upper.pop()
    upper.push(p!)
  }

  upper.pop()
  lower.pop()

  return lower.concat(upper)
}
