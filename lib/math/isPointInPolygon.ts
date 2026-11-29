import type { Point } from "@tscircuit/math-utils"

/**
 * Check if a point is inside a polygon using the ray casting algorithm
 * @param point The point to check
 * @param polygon Array of points defining the polygon (can be open or closed)
 * @returns true if the point is inside the polygon
 */
export function isPointInPolygon(
  point: Point,
  polygon: Array<{ x: number; y: number }>,
): boolean {
  if (polygon.length < 3) return false

  let inside = false
  const n = polygon.length

  // Ensure polygon is closed for the algorithm
  const poly = [...polygon]
  if (poly[0]!.x !== poly[n - 1]!.x || poly[0]!.y !== poly[n - 1]!.y) {
    poly.push({ ...poly[0]! })
  }

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.x
    const yi = poly[i]!.y
    const xj = poly[j]!.x
    const yj = poly[j]!.y
    const dx = xj - xi
    const dy = yj - yi
    const lengthSq = dx * dx + dy * dy
    if (lengthSq === 0) {
      if (Math.hypot(point.x - xi, point.y - yi) <= 1e-9) return true
      continue
    }
    const projection = ((point.x - xi) * dx + (point.y - yi) * dy) / lengthSq
    const clampedProjection = Math.max(0, Math.min(1, projection))
    const closestX = xi + clampedProjection * dx
    const closestY = yi + clampedProjection * dy
    if (Math.hypot(point.x - closestX, point.y - closestY) <= 1e-9) return true

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi

    if (intersect) inside = !inside
  }

  return inside
}
