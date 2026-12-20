import type { Point } from "@tscircuit/math-utils"

export const expandSegment = (
  segment: [Point, Point],
  amount: number,
): [Point, Point] => {
  const [p1, p2] = segment
  const direction = {
    x: p2.x - p1.x,
    y: p2.y - p1.y,
  }
  const length = Math.hypot(direction.x, direction.y)
  if (!Number.isFinite(length) || length === 0 || !Number.isFinite(amount)) {
    return [
      { x: p1.x, y: p1.y },
      { x: p2.x, y: p2.y },
    ]
  }
  const normalizedDirection = {
    x: direction.x / length,
    y: direction.y / length,
  }

  const expandedSegment: [Point, Point] = [
    {
      x: p1.x - normalizedDirection.x * amount,
      y: p1.y - normalizedDirection.y * amount,
    },
    {
      x: p2.x + normalizedDirection.x * amount,
      y: p2.y + normalizedDirection.y * amount,
    },
  ]
  return expandedSegment
}
