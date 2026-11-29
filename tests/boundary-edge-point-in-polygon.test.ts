import { expect, test } from "bun:test"
import { isPointInPolygon } from "../lib/math/isPointInPolygon"
import { pack } from "../lib/pack"

test("isPointInPolygon treats all boundary edges and vertices as inside for exact-fit packing", () => {
  const boundary = [
    { x: -5, y: -5 },
    { x: 5, y: -5 },
    { x: 5, y: 5 },
    { x: -5, y: 5 },
  ]

  expect(isPointInPolygon({ x: -5, y: 0 }, boundary)).toBe(true)
  expect(isPointInPolygon({ x: 5, y: 0 }, boundary)).toBe(true)
  expect(isPointInPolygon({ x: 0, y: 5 }, boundary)).toBe(true)
  expect(isPointInPolygon({ x: 5, y: 5 }, boundary)).toBe(true)
  expect(isPointInPolygon({ x: 5.01, y: 0 }, boundary)).toBe(false)

  const packedOutput = pack({
    components: [
      {
        componentId: "U1",
        pads: [
          {
            padId: "U1_body",
            networkId: "net1",
            type: "rect",
            offset: { x: 0, y: 0 },
            size: { x: 10, y: 10 },
          },
        ],
      },
    ],
    minGap: 0,
    packOrderStrategy: "largest_to_smallest",
    packPlacementStrategy: "shortest_connection_along_outline",
    boundaryOutline: boundary,
  })

  expect(packedOutput.components).toHaveLength(1)
  expect(packedOutput.components[0]?.center).toEqual({ x: 0, y: 0 })
})
