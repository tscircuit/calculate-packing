import { expect, test } from "bun:test"
import {
  constructOutlinesFromPackedComponents,
  constructSemanticOutlinesFromPackedComponents,
} from "../lib/constructOutlinesFromPackedComponents"
import { setPackedComponentPadCenters } from "../lib/PackSolver2/setPackedComponentPadCenters"
import type { PackedComponent } from "../lib/types"

const getOutlineBounds = (
  outline: Array<[{ x: number; y: number }, { x: number; y: number }]>,
) => {
  const points = outline.flatMap(([p1, p2]) => [p1, p2])
  return {
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxY: Math.max(...points.map((p) => p.y)),
  }
}

test("constructOutlinesFromPackedComponents does not double-rotate 90deg and 270deg pad sizes", () => {
  for (const rotation of [90, 270] as const) {
    const component: PackedComponent = {
      componentId: `C_${rotation}`,
      center: { x: 0, y: 0 },
      ccwRotationOffset: rotation,
      pads: [
        {
          padId: "p1",
          networkId: "n1",
          type: "rect",
          offset: { x: 0, y: 0 },
          size: { x: 4, y: 1 },
          absoluteCenter: { x: 0, y: 0 },
        },
      ],
    }

    // Swaps pad.size from 4x1 to 1x4 for 90deg/270deg rotations.
    setPackedComponentPadCenters(component)

    const outlines = constructOutlinesFromPackedComponents([component], {
      minGap: 0.5,
    })

    expect(outlines.length).toBe(1)
    const bounds = getOutlineBounds(outlines[0]!)

    // Expected outline spans 1 + 2*0.5 = 2 wide and 4 + 2*0.5 = 5 tall.
    expect(bounds.maxX - bounds.minX).toBeCloseTo(2, 5)
    expect(bounds.maxY - bounds.minY).toBeCloseTo(5, 5)
  }
})

test("constructSemanticOutlinesFromPackedComponents preserves 90deg-rotated rectangular pad proportions", () => {
  const component: PackedComponent = {
    componentId: "C_semantic_90",
    center: { x: 10, y: 20 },
    ccwRotationOffset: 90,
    pads: [
      {
        padId: "corner1",
        networkId: "n1",
        type: "rect",
        offset: { x: -10, y: -10 },
        size: { x: 1, y: 1 },
        absoluteCenter: { x: 0, y: 0 },
      },
      {
        padId: "corner2",
        networkId: "n2",
        type: "rect",
        offset: { x: 10, y: 10 },
        size: { x: 1, y: 1 },
        absoluteCenter: { x: 0, y: 0 },
      },
      {
        padId: "interior_rect",
        networkId: "n3",
        type: "rect",
        offset: { x: 0, y: 0 },
        size: { x: 6, y: 2 },
        absoluteCenter: { x: 0, y: 0 },
      },
    ],
  }

  setPackedComponentPadCenters(component)

  const result = constructSemanticOutlinesFromPackedComponents([component], {
    minGap: 0,
  })

  expect(result.obstacleContainingLoops.length).toBe(1)
  const holeBounds = getOutlineBounds(result.obstacleContainingLoops[0]!)

  // 6x2 rotated 90deg must cut a 2 wide x 6 tall hole in free space, not 6x2.
  expect(holeBounds.maxX - holeBounds.minX).toBeCloseTo(2, 5)
  expect(holeBounds.maxY - holeBounds.minY).toBeCloseTo(6, 5)
})

test("constructOutlinesFromPackedComponents keeps 45deg non-cardinal pad rotation intact", () => {
  const component: PackedComponent = {
    componentId: "C_45",
    center: { x: 0, y: 0 },
    ccwRotationOffset: 45,
    pads: [
      {
        padId: "corner1",
        networkId: "n1",
        type: "rect",
        offset: { x: -10, y: -10 },
        size: { x: 1, y: 1 },
        absoluteCenter: { x: 0, y: 0 },
      },
      {
        padId: "corner2",
        networkId: "n2",
        type: "rect",
        offset: { x: 10, y: 10 },
        size: { x: 1, y: 1 },
        absoluteCenter: { x: 0, y: 0 },
      },
      {
        padId: "p1",
        networkId: "n3",
        type: "rect",
        offset: { x: 0, y: 0 },
        size: { x: 4, y: 1 },
        absoluteCenter: { x: 0, y: 0 },
      },
    ],
  }

  setPackedComponentPadCenters(component)

  const result = constructSemanticOutlinesFromPackedComponents([component], {
    minGap: 0,
  })

  expect(result.obstacleContainingLoops.length).toBe(1)
  const bounds = getOutlineBounds(result.obstacleContainingLoops[0]!)
  const expectedSpan = (4 + 1) / Math.SQRT2
  expect(bounds.maxX - bounds.minX).toBeCloseTo(expectedSpan, 4)
  expect(bounds.maxY - bounds.minY).toBeCloseTo(expectedSpan, 4)
})
