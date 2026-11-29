import { expect, test } from "bun:test"
import { convertPackOutputToPackInput, pack } from "../lib"
import type { PackInput } from "../lib/types"

test("convertPackOutputToPackInput restores unrotated pad sizes for 90 and 270 degree packed components", () => {
  const initialInput: PackInput = {
    minGap: 1,
    packOrderStrategy: "largest_to_smallest",
    packPlacementStrategy: "minimum_sum_squared_distance_to_network",
    components: [
      {
        componentId: "S1",
        isStatic: true,
        center: { x: 0, y: 0 },
        ccwRotationOffset: 90,
        pads: [
          {
            padId: "S1_P1",
            networkId: "NET1",
            type: "rect",
            offset: { x: 3, y: 0 },
            size: { x: 2, y: 6 },
          },
        ],
      },
      {
        componentId: "D1",
        availableRotationDegrees: [270],
        pads: [
          {
            padId: "D1_P1",
            networkId: "NET1",
            type: "rect",
            offset: { x: 2, y: 0 },
            size: { x: 1, y: 5 },
          },
        ],
      },
    ],
  }

  const firstPass = pack(initialInput)
  const firstStatic = firstPass.components.find(
    (component) => component.componentId === "S1",
  )
  const firstDynamic = firstPass.components.find(
    (component) => component.componentId === "D1",
  )
  expect(firstStatic?.pads[0]?.size).toEqual({ x: 6, y: 2 })
  expect(firstDynamic?.pads[0]?.size).toEqual({ x: 5, y: 1 })

  const roundTripInput = convertPackOutputToPackInput(firstPass)
  const roundTripStatic = roundTripInput.components.find(
    (component) => component.componentId === "S1",
  )
  const roundTripDynamic = roundTripInput.components.find(
    (component) => component.componentId === "D1",
  )
  expect(roundTripStatic?.pads[0]?.size).toEqual({ x: 2, y: 6 })
  expect(roundTripDynamic?.pads[0]?.size).toEqual({ x: 1, y: 5 })

  const secondPass = pack(roundTripInput)
  const secondStatic = secondPass.components.find(
    (component) => component.componentId === "S1",
  )
  const secondDynamic = secondPass.components.find(
    (component) => component.componentId === "D1",
  )
  expect(secondStatic?.pads[0]?.size).toEqual({ x: 6, y: 2 })
  expect(secondDynamic?.pads[0]?.size).toEqual({ x: 5, y: 1 })
})
