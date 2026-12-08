import { expect, test } from "bun:test"
import type { Point } from "@tscircuit/math-utils"
import { getSvgFromGraphicsObject } from "graphics-debug"
import { OutlineSegmentCandidatePointSolver } from "../../lib/OutlineSegmentCandidatePointSolver/OutlineSegmentCandidatePointSolver"
import type { InputComponent, PackedComponent } from "../../lib/types"

// The outline around the packed components comes out of polygon boolean
// operations, so the same corner can come back as 5.31 or as
// 5.3100000000000005. Here the right edge of the outline around U1 has one end
// of each: it is vertical except for noise in the last digit.
test("repro: float noise in an outline corner pushes the candidate away from the outline", () => {
  const packedComponents: PackedComponent[] = [
    {
      componentId: "U1",
      center: { x: 0, y: 0 },
      ccwRotationOffset: 0,
      pads: [
        {
          padId: "U1.1",
          networkId: "N1",
          type: "rect",
          offset: { x: 0, y: 0 },
          size: { x: 8.62, y: 3.54 },
          absoluteCenter: { x: 0, y: 0 },
        },
      ],
    },
  ]

  // U1's pad inflated by minGap
  const outlinePoints: Point[] = [
    { x: -5.31, y: -2.77 },
    { x: 5.3100000000000005, y: -2.77 },
    { x: 5.31, y: 2.77 },
    { x: -5.31, y: 2.77 },
  ]
  const ccwFullOutline = outlinePoints.map(
    (p, i) =>
      [p, outlinePoints[(i + 1) % outlinePoints.length]!] as [Point, Point],
  )

  // 3 wide and 1 tall
  const componentToPack: InputComponent = {
    componentId: "D1",
    pads: [
      {
        padId: "D1.1",
        networkId: "N1",
        type: "rect",
        offset: { x: -1, y: 0 },
        size: { x: 1, y: 1 },
      },
      {
        padId: "D1.2",
        networkId: "N2",
        type: "rect",
        offset: { x: 1, y: 0 },
        size: { x: 1, y: 1 },
      },
    ],
  }

  const solver = new OutlineSegmentCandidatePointSolver({
    outlineSegment: ccwFullOutline[1]!,
    ccwFullOutline,
    componentRotationDegrees: 0,
    packStrategy: "minimum_sum_squared_distance_to_network",
    minGap: 1,
    packedComponents,
    componentToPack,
  })
  solver.solve()

  expect(solver.solved).toBe(true)

  // D1 should sit against the outline: 5.31 + half its width = 6.81.
  // BUG: the segment is not treated as vertical, so D1 is moved out by half
  // its width twice and ends up 1.5 further away than it has to be
  expect(solver.optimalPosition!.x).toBeCloseTo(8.31)
  expect(solver.optimalPosition!.y).toBeCloseTo(0)

  expect(
    getSvgFromGraphicsObject(solver.visualize(), {
      backgroundColor: "white",
    }),
  ).toMatchSvgSnapshot(import.meta.path)
})
