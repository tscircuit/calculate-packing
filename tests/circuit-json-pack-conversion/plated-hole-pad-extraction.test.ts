import { expect, test } from "bun:test"
import { cju } from "@tscircuit/circuit-json-util"
import type { AnyCircuitElement } from "circuit-json"
import { extractPadInfos } from "../../lib/plumbing/extractPadInfos"

test("extractPadInfos handles hole_with_polygon_pad, rotated circular_hole_with_rect_pad, and omitted ccw_rotation", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_component",
      pcb_component_id: "comp_1",
      source_component_id: "src_1",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
      layer: "top",
      rotation: 0,
      obstructs_within_bounds: true,
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph_poly",
      pcb_component_id: "comp_1",
      pcb_port_id: "port_1",
      shape: "hole_with_polygon_pad",
      hole_shape: "circle",
      hole_diameter: 1,
      hole_offset_x: 0,
      hole_offset_y: 0,
      x: 5,
      y: -3,
      layers: ["top", "bottom"],
      // Asymmetric relative polygon outline: x in [-1, 3] (width 4, local cx=1), y in [-2, 1] (height 3, local cy=-0.5)
      pad_outline: [
        { x: -1, y: -2 },
        { x: 3, y: -2 },
        { x: 3, y: 1 },
        { x: -1, y: 1 },
      ],
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph_circ_rect_rot90",
      pcb_component_id: "comp_1",
      pcb_port_id: "port_2",
      shape: "circular_hole_with_rect_pad",
      hole_shape: "circle",
      pad_shape: "rect",
      hole_diameter: 0.8,
      rect_pad_width: 4,
      rect_pad_height: 1.5,
      rect_ccw_rotation: 90,
      hole_offset_x: 0,
      hole_offset_y: 0,
      x: -4,
      y: 2,
      layers: ["top", "bottom"],
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph_pill_no_rot",
      pcb_component_id: "comp_1",
      pcb_port_id: "port_3",
      shape: "pill",
      outer_width: 3,
      outer_height: 1.2,
      hole_width: 2,
      hole_height: 0.6,
      x: 0,
      y: 4,
      layers: ["top", "bottom"],
      // ccw_rotation intentionally omitted to verify no NaN bounds
      ccw_rotation: undefined as unknown as number,
    },
  ]

  const db = cju(circuitJson)
  const comp = db.pcb_component.get("comp_1")!
  const pads = extractPadInfos(comp, db, (id) => id ?? "unconnected")

  expect(pads).toHaveLength(3)

  const polyPad = pads.find((p) => p.padId === "ph_poly")
  expect(polyPad).toBeDefined()
  expect(polyPad!.size.x).toBeCloseTo(4, 6)
  expect(polyPad!.size.y).toBeCloseTo(3, 6)
  expect(polyPad!.absoluteCenter.x).toBeCloseTo(6, 6)
  expect(polyPad!.absoluteCenter.y).toBeCloseTo(-3.5, 6)
  expect(polyPad!.networkId).toBe("port_1")

  const rotRectPad = pads.find((p) => p.padId === "ph_circ_rect_rot90")
  expect(rotRectPad).toBeDefined()
  // 90° rotation swaps width 4 and height 1.5
  expect(rotRectPad!.size.x).toBeCloseTo(1.5, 6)
  expect(rotRectPad!.size.y).toBeCloseTo(4, 6)

  const pillPad = pads.find((p) => p.padId === "ph_pill_no_rot")
  expect(pillPad).toBeDefined()
  expect(pillPad!.size.x).toBeCloseTo(3, 6)
  expect(pillPad!.size.y).toBeCloseTo(1.2, 6)
})
