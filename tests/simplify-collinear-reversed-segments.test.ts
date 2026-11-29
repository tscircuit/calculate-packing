import { expect, test } from "bun:test"
import { simplifyCollinearSegments } from "../lib/geometry/simplify-collinear-segments"

test("does not merge anti-parallel folded-back segments", () => {
  const reversedInterior = simplifyCollinearSegments([
    [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ],
    [
      { x: 4, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 2 },
    ],
  ])
  expect(reversedInterior).toEqual([
    [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ],
    [
      { x: 4, y: 0 },
      { x: 1, y: 0 },
    ],
    [
      { x: 1, y: 0 },
      { x: 1, y: 2 },
    ],
  ])

  const reversedWrapAround = simplifyCollinearSegments([
    [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    ],
    [
      { x: 4, y: 0 },
      { x: 4, y: 2 },
    ],
    [
      { x: 4, y: 2 },
      { x: 2, y: 0 },
    ],
    [
      { x: 2, y: 0 },
      { x: 0, y: 0 },
    ],
  ])
  expect(reversedWrapAround).toHaveLength(4)
  expect(reversedWrapAround[0]).toEqual([
    { x: 0, y: 0 },
    { x: 4, y: 0 },
  ])
  expect(reversedWrapAround[3]).toEqual([
    { x: 2, y: 0 },
    { x: 0, y: 0 },
  ])
})
