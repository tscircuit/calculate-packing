import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { pack } from "../../lib/pack"
import { convertCircuitJsonToPackOutput } from "../../lib/plumbing/convertCircuitJsonToPackOutput"
import { convertPackOutputToPackInput } from "../../lib/plumbing/convertPackOutputToPackInput"

const makeResistor = (i: number) => [
  {
    type: "source_component",
    source_component_id: `source_component_${i}`,
    source_group_id: "source_group_0",
    name: `R${i}`,
    ftype: "simple_resistor",
  },
  {
    type: "pcb_component",
    pcb_component_id: `pcb_component_${i}`,
    source_component_id: `source_component_${i}`,
    center: { x: 0, y: 0 },
    layer: "top",
    rotation: 0,
    width: 1.6,
    height: 0.6,
  },
  ...[-0.5, 0.5].map((x, j) => ({
    type: "pcb_smtpad",
    pcb_smtpad_id: `pcb_smtpad_${i}_${j}`,
    pcb_component_id: `pcb_component_${i}`,
    shape: "rect",
    x,
    y: 0,
    width: 0.6,
    height: 0.6,
    layer: "top",
  })),
]

// Board-level plated holes (e.g. plated mounting holes) have no
// pcb_component_id, so they can only enter packing as obstacles
const circuitJson = [
  { type: "source_group", source_group_id: "source_group_0", name: "root" },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "pcb_plated_hole_circle",
    shape: "circle",
    outer_diameter: 6,
    hole_diameter: 3.2,
    x: 0,
    y: 0,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "pcb_plated_hole_pill",
    shape: "pill",
    outer_width: 2,
    outer_height: 4,
    hole_width: 1,
    hole_height: 3,
    ccw_rotation: 90,
    x: 10,
    y: 0,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "pcb_plated_hole_oval",
    shape: "oval",
    outer_width: 3,
    outer_height: 2,
    hole_width: 2,
    hole_height: 1,
    x: -10,
    y: 0,
    layers: ["top", "bottom"],
  },
  {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "pcb_plated_hole_pill_rect",
    shape: "pill_hole_with_rect_pad",
    hole_shape: "pill",
    pad_shape: "rect",
    hole_width: 1,
    hole_height: 2,
    rect_pad_width: 2,
    rect_pad_height: 3,
    hole_offset_x: 0,
    hole_offset_y: 0,
    x: 0,
    y: 10,
    layers: ["top", "bottom"],
  },
  ...makeResistor(0),
  ...makeResistor(1),
] as CircuitJson

test("board-level circle, oval and pill plated holes become packing obstacles", () => {
  const packOutput = convertCircuitJsonToPackOutput(circuitJson, {
    source_group_id: "source_group_0",
  })
  const obstacles = Object.fromEntries(
    packOutput.obstacles!.map((o) => [o.obstacleId, o]),
  )

  expect(obstacles.pcb_plated_hole_circle).toEqual({
    obstacleId: "pcb_plated_hole_circle",
    absoluteCenter: { x: 0, y: 0 },
    width: 6,
    height: 6,
  })
  expect(obstacles.pcb_plated_hole_pill!.absoluteCenter).toEqual({
    x: 10,
    y: 0,
  })
  expect(obstacles.pcb_plated_hole_pill!.width).toBeCloseTo(4)
  expect(obstacles.pcb_plated_hole_pill!.height).toBeCloseTo(2)
  expect(obstacles.pcb_plated_hole_oval!.width).toBeCloseTo(3)
  expect(obstacles.pcb_plated_hole_oval!.height).toBeCloseTo(2)
  expect(obstacles.pcb_plated_hole_pill_rect!.width).toBe(2)
  expect(obstacles.pcb_plated_hole_pill_rect!.height).toBe(3)

  // The packed resistors must not land on the 6mm plated mounting hole ring
  const result = pack({
    ...convertPackOutputToPackInput(packOutput),
    minGap: 0.5,
    packPlacementStrategy: "minimum_sum_squared_distance_to_network",
  })
  for (const component of result.components) {
    for (const pad of component.pads) {
      const halfX = pad.size.x / 2
      const halfY = pad.size.y / 2
      const overlapsRing =
        pad.absoluteCenter.x + halfX > -3 &&
        pad.absoluteCenter.x - halfX < 3 &&
        pad.absoluteCenter.y + halfY > -3 &&
        pad.absoluteCenter.y - halfY < 3
      expect(overlapsRing).toBe(false)
    }
  }
})
