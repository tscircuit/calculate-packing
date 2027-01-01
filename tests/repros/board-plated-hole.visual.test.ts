import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { getSvgFromGraphicsObject } from "graphics-debug"
import { runTscircuitCode } from "tscircuit"
import { getComponentBounds } from "../../lib/geometry/getComponentBounds"
import { pack } from "../../lib/pack"
import { convertCircuitJsonToPackOutput } from "../../lib/plumbing/convertCircuitJsonToPackOutput"
import { convertPackOutputToPackInput } from "../../lib/plumbing/convertPackOutputToPackInput"
import { getGraphicsFromPackOutput } from "../../lib/testing/getGraphicsFromPackOutput"

// CH-NEMA17 motor controller, lower-right corner: MH3 and the two current shunts.
// https://github.com/tscircuit/handbook/tree/0143986714847b2a7891d3873a4f7a48f972e321/guides/product-proposals/source/board
// Use MH3 as the local origin and repack the shunts instead of fixing their positions.
const circuitJson = await runTscircuitCode(`
  const shuntFootprint = "res_p2.9576mm_pw1.2075mm_ph1.701mm_cyw4.6651mm_cyh2.201mm"
  export default () => (
    <board routingDisabled>
      <platedhole shape="circle" outerDiameter="5.6mm" holeDiameter="3.3mm" pcbX={0} pcbY={0} />
      <resistor name="R_ISEN_A" resistance="250mohm" footprint={shuntFootprint} connections={{ pin2: "net.GND" }} />
      <resistor name="R_ISEN_B" resistance="250mohm" footprint={shuntFootprint} connections={{ pin2: "net.GND" }} />
    </board>
  )
`)
const converted = convertCircuitJsonToPackOutput(circuitJson as CircuitJson)
const packed = pack({
  ...convertPackOutputToPackInput(converted),
  minGap: 0.5,
  packPlacementStrategy: "minimum_sum_squared_distance_to_network",
})

test.failing("CH-NEMA17 current shunts clear the M3 mounting hole by 0.5 mm", () => {
  for (const component of packed.components) {
    const { minX, maxX, minY, maxY } = getComponentBounds(component)
    expect(Math.max(minX, -maxX, minY, -maxY)).toBeGreaterThanOrEqual(
      2.8 + packed.minGap,
    )
  }
})

test("CH-NEMA17 current shunts beside MH3", async () => {
  expect(packed.components).toHaveLength(2)
  const graphics = getGraphicsFromPackOutput(packed)
  // Draw the actual copper and drill even when the obstacle is missing.
  graphics.circles = [
    {
      center: { x: 0, y: 0 },
      radius: 2.8,
      fill: "rgba(217,119,6,0.35)",
    },
    {
      center: { x: 0, y: 0 },
      radius: 1.65,
      fill: "white",
    },
  ]
  graphics.texts = [
    ...packed.components.map(({ center }) => ({
      ...center,
      text: "250 mΩ",
      fontSize: 0.19,
      color: "#111827",
    })),
    {
      x: 0,
      y: 3.5,
      text: "CH-NEMA17 · MH3 · 5.6 mm copper",
      fontSize: 0.24,
      color: "#92400e",
    },
  ]
  await expect(
    getSvgFromGraphicsObject(graphics, { backgroundColor: "white" }),
  ).toMatchSvgSnapshot(import.meta.path)
})
