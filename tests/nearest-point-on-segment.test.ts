import { expect, test } from "bun:test"
import { computeNearestPointOnSegmentForSegmentSet } from "../lib/math/computeNearestPointOnSegmentForSegmentSet"

test("computes exact nearest point for sub-millimeter crossing and zero-length segments", () => {
  const crossing = computeNearestPointOnSegmentForSegmentSet(
    [
      { x: 0, y: 0 },
      { x: 0.0008, y: 0 },
    ],
    [
      [
        { x: 0.0004, y: -0.0004 },
        { x: 0.0004, y: 0.0004 },
      ],
    ],
  )
  expect(crossing.dist).toBeCloseTo(0, 12)
  expect(crossing.nearestPoint.x).toBeCloseTo(0.0004, 12)
  expect(crossing.nearestPoint.y).toBeCloseTo(0, 12)

  const pointTarget = computeNearestPointOnSegmentForSegmentSet(
    [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
    [
      [
        { x: 5, y: 2 },
        { x: 5, y: 2 },
      ],
    ],
  )
  expect(pointTarget.dist).toBeCloseTo(2, 12)
  expect(pointTarget.nearestPoint.x).toBeCloseTo(5, 12)
  expect(pointTarget.nearestPoint.y).toBeCloseTo(0, 12)

  const pointQuery = computeNearestPointOnSegmentForSegmentSet(
    [
      { x: 5, y: 2 },
      { x: 5, y: 2 },
    ],
    [
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    ],
  )
  expect(pointQuery.dist).toBeCloseTo(2, 12)
  expect(pointQuery.nearestPoint).toEqual({ x: 5, y: 2 })
})
