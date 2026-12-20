import { describe, expect, test } from "bun:test"
import { getComponentCollisionBoxes } from "../lib/PackSolver2/getComponentCollisionBoxes"
import { convexHull } from "../lib/geometry/convexHull"
import { pointInOutline } from "../lib/geometry/pointInOutline"
import { expandSegment } from "../lib/math/expandSegment"
import { getPolygonCentroid } from "../lib/math/getPolygonCentroid"
import { getElementOutsideTree } from "../lib/plumbing/getElementsOutsideTree"
import { makeNumbersRounded } from "../lib/solver-utils/makeNumbersRounded"

describe("makeNumbersRounded", () => {
  test("preserves null values and arrays instead of crashing or converting arrays to objects", () => {
    expect(makeNumbersRounded(null)).toBeNull()
    expect(makeNumbersRounded({ a: null, b: 1.236 })).toEqual({
      a: null,
      b: 1.24,
    })

    const roundedArray = makeNumbersRounded([1.234, { x: 2.567, y: null }])
    expect(Array.isArray(roundedArray)).toBe(true)
    expect(roundedArray).toEqual([1.23, { x: 2.57, y: null }])
  })
})

describe("getPolygonCentroid", () => {
  test("returns origin instead of NaN for an empty polygon", () => {
    expect(getPolygonCentroid([])).toEqual({ x: 0, y: 0 })
  })
})

describe("expandSegment", () => {
  test("preserves coincident endpoints instead of returning NaN coordinates", () => {
    const expanded = expandSegment(
      [
        { x: 3, y: -4 },
        { x: 3, y: -4 },
      ],
      2,
    )
    expect(expanded).toEqual([
      { x: 3, y: -4 },
      { x: 3, y: -4 },
    ])
  })
})

describe("convexHull", () => {
  test("deduplicates identical points and avoids repeated vertices in degenerate hulls", () => {
    expect(
      convexHull([
        { x: 5, y: 5 },
        { x: 5, y: 5 },
        { x: 5, y: 5 },
      ]),
    ).toEqual([{ x: 5, y: 5 }])

    expect(
      convexHull([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 0 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ])
  })
})

describe("pointInOutline", () => {
  test("classifies points on long outline edges as boundary using length-scaled tolerance", () => {
    const longSquare: Array<
      [{ x: number; y: number }, { x: number; y: number }]
    > = [
      [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
      ],
      [
        { x: 1000, y: 0 },
        { x: 1000, y: 1000 },
      ],
      [
        { x: 1000, y: 1000 },
        { x: 0, y: 1000 },
      ],
      [
        { x: 0, y: 1000 },
        { x: 0, y: 0 },
      ],
    ]

    // Point is 5e-11 outside the bottom edge (well within 1e-9 distance tolerance),
    // but |cross| = 1000 * 5e-11 = 5e-8 > 1e-9 unscaled.
    expect(pointInOutline({ x: 500, y: -5e-11 }, longSquare)).toBe("boundary")
  })
})

describe("getComponentCollisionBoxes", () => {
  test("computes rotated axis-aligned courtyard dimensions for non-90-degree rotations", () => {
    const boxes = getComponentCollisionBoxes({
      componentId: "u1",
      center: { x: 0, y: 0 },
      ccwRotationOffset: 45,
      pads: [],
      courtyard: {
        offsetFromCenter: { x: 0, y: 0 },
        width: 10,
        height: 4,
      },
    } as any)

    expect(boxes).toHaveLength(1)
    const expected = (10 + 4) * Math.SQRT1_2
    expect(boxes[0]!.width).toBeCloseTo(expected, 6)
    expect(boxes[0]!.height).toBeCloseTo(expected, 6)
  })
})

describe("getElementOutsideTree", () => {
  test("collects pcb_component_id even when it is not on otherChildElements[0]", () => {
    const platedHole = {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph1",
      pcb_component_id: "pcb_comp_1",
    }
    const db = {
      pcb_plated_hole: { list: () => [platedHole] },
      pcb_hole: { list: () => [] },
    } as any

    const tree = {
      nodeType: "group",
      childNodes: [
        {
          nodeType: "component",
          otherChildElements: [
            { type: "schematic_component", schematic_component_id: "sc1" },
            { type: "pcb_component", pcb_component_id: "pcb_comp_1" },
          ],
          childNodes: [],
        },
      ],
    } as any

    expect(getElementOutsideTree(db, tree)).toEqual([])
  })
})
