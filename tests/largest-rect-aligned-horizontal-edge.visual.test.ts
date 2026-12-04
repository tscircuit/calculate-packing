import { expect, test } from "bun:test"
import { getSvgFromGraphicsObject } from "graphics-debug"
import { LargestRectOutsideOutlineFromPointSolver } from "../lib/LargestRectOutsideOutlineFromPointSolver"

test("LargestRectOutsideOutlineFromPointSolver - stepped L-shape aligned with shelf y (visual)", async () => {
  const outline = [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 20, y: 10 },
    { x: 10, y: 10 },
    { x: 10, y: 20 },
    { x: 0, y: 20 },
  ]

  const solver = new LargestRectOutsideOutlineFromPointSolver({
    ccwFullOutline: outline,
    origin: { x: 25, y: 10 },
    globalBounds: { minX: -10, maxX: 30, minY: -10, maxY: 30 },
    mode: "outside",
  })

  const rect = solver.getLargestRect()
  expect(rect).not.toBeNull()
  expect(rect!.w * rect!.h).toBeCloseTo(400, 6)

  await expect(
    getSvgFromGraphicsObject(solver.visualize(), {
      backgroundColor: "white",
    }),
  ).toMatchSvgSnapshot(import.meta.path)
})
