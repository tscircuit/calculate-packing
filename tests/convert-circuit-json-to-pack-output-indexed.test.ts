import { cju } from "@tscircuit/circuit-json-util"
import { expect, test } from "bun:test"
import { convertCircuitJsonToPackOutput } from "../lib/plumbing/convertCircuitJsonToPackOutput"
import { extractPadInfos } from "../lib/plumbing/extractPadInfos"

test("convertCircuitJsonToPackOutput indexed extraction preserves pads, courtyards, weighted connections, and outside obstacles", () => {
  const circuitJson = [
    {
      type: "source_group",
      source_group_id: "root",
      name: "root",
    },
    {
      type: "pcb_board",
      pcb_board_id: "board1",
      center: { x: 0, y: 0 },
      width: 40,
      height: 40,
      thickness: 1.6,
      num_layers: 2,
      outline: [
        { x: -20, y: -20 },
        { x: 20, y: -20 },
        { x: 20, y: 20 },
        { x: -20, y: 20 },
      ],
    },
    {
      type: "source_component",
      source_component_id: "sc1",
      source_group_id: "root",
      name: "U1",
      ftype: "simple_chip",
    },
    {
      type: "pcb_component",
      pcb_component_id: "pc1",
      source_component_id: "sc1",
      center: { x: 0, y: 0 },
      rotation: 0,
      width: 2,
      height: 2,
      layer: "top",
    },
    {
      type: "source_port",
      source_port_id: "sp1",
      source_component_id: "sc1",
      name: "pin1",
      subcircuit_connectivity_map_key: "net_sig",
    },
    {
      type: "pcb_port",
      pcb_port_id: "pp1",
      pcb_component_id: "pc1",
      source_port_id: "sp1",
      x: -0.5,
      y: 0,
      layers: ["top"],
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad1",
      pcb_component_id: "pc1",
      pcb_port_id: "pp1",
      shape: "rect",
      x: -0.5,
      y: 0,
      width: 0.6,
      height: 0.6,
      layer: "top",
    },
    {
      type: "pcb_via",
      pcb_via_id: "via1",
      pcb_component_id: "pc1",
      x: 0.5,
      y: 0,
      hole_diameter: 0.3,
      outer_diameter: 0.6,
      layers: ["top", "bottom"],
    },
    {
      type: "pcb_courtyard_circle",
      pcb_courtyard_circle_id: "cc1",
      pcb_component_id: "pc1",
      center: { x: 0, y: 0 },
      radius: 1.5,
      layer: "top",
    },
    {
      type: "source_component",
      source_component_id: "sc2",
      source_group_id: "root",
      name: "U2",
      ftype: "simple_chip",
    },
    {
      type: "pcb_component",
      pcb_component_id: "pc2",
      source_component_id: "sc2",
      center: { x: 5, y: 0 },
      rotation: 0,
      width: 2,
      height: 2,
      layer: "top",
    },
    {
      type: "source_port",
      source_port_id: "sp2",
      source_component_id: "sc2",
      name: "pin1",
      subcircuit_connectivity_map_key: "net_sig",
    },
    {
      type: "pcb_port",
      pcb_port_id: "pp2",
      pcb_component_id: "pc2",
      source_port_id: "sp2",
      x: 5,
      y: 0,
      layers: ["top", "bottom"],
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "ph2",
      pcb_component_id: "pc2",
      pcb_port_id: "pp2",
      shape: "circle",
      x: 5,
      y: 0,
      hole_diameter: 0.5,
      outer_diameter: 1.0,
      layers: ["top", "bottom"],
    },
    {
      type: "source_trace",
      source_trace_id: "st1",
      connected_source_port_ids: ["sp1", "sp2"],
      connected_source_net_ids: [],
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "mount_hole",
      hole_shape: "circle",
      x: 15,
      y: 15,
      hole_diameter: 3.2,
    },
  ] as any

  const output = convertCircuitJsonToPackOutput(circuitJson, {
    source_group_id: "root",
  })

  expect(output.boundaryOutline).toHaveLength(4)
  expect(output.components).toHaveLength(2)

  const comp1 = output.components.find((c) => c.componentId === "pc1")!
  expect(comp1.pads.map((p) => p.padId)).toEqual(["via1", "pad1"])
  expect(comp1.pads.find((p) => p.padId === "pad1")!.networkId).toBe("net_sig")
  expect(comp1.courtyard).toEqual({
    offsetFromCenter: { x: 0, y: 0 },
    width: 3,
    height: 3,
  })

  const comp2 = output.components.find((c) => c.componentId === "pc2")!
  expect(comp2.pads.map((p) => p.padId)).toEqual(["ph2"])
  expect(comp2.pads[0]!.networkId).toBe("net_sig")

  expect(output.weightedConnections).toEqual([
    {
      padIds: ["pad1", "ph2"],
      weight: 1,
      ignoreWeakConnections: true,
    },
  ])
  expect(output.obstacles?.some((o) => o.obstacleId === "mount_hole")).toBe(
    true,
  )

  // Calling extractPadInfos directly without an index remains backwards-compatible
  const db = cju(circuitJson)
  const fallbackPads = extractPadInfos(
    db.pcb_component.get("pc1")!,
    db,
    (id) => id ?? "unnamed",
  )
  expect(fallbackPads.map((p) => p.padId)).toEqual(["via1", "pad1"])
})
