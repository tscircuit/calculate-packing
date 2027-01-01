import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { getSvgFromGraphicsObject } from "graphics-debug"
import { runTscircuitCode } from "tscircuit"
import { getComponentBounds } from "../../lib/geometry/getComponentBounds"
import { pack } from "../../lib/pack"
import { convertCircuitJsonToPackOutput } from "../../lib/plumbing/convertCircuitJsonToPackOutput"
import { convertPackOutputToPackInput } from "../../lib/plumbing/convertPackOutputToPackInput"
import { getGraphicsFromPackOutput } from "../../lib/testing/getGraphicsFromPackOutput"

const circuitJson = await runTscircuitCode(`
  export default () => (
    <board width="20mm" height="20mm" routingDisabled>
      <platedhole shape="circle" outerDiameter="6mm" holeDiameter="3.2mm" pcbX={0} pcbY={0} />
      <resistor name="R1" resistance="1k" footprint="0402" />
      <resistor name="R2" resistance="2k" footprint="0402" />
      <capacitor name="C1" capacitance="100nF" footprint="0603" />
    </board>
  )
`)
const converted = convertCircuitJsonToPackOutput(circuitJson as CircuitJson)
const packed = pack({
  ...convertPackOutputToPackInput(converted),
  minGap: 0.5,
  packPlacementStrategy: "minimum_sum_squared_distance_to_network",
})

test.failing("components clear the 6 mm mounting hole by 0.5 mm", () => {
  expect(packed.components).toHaveLength(3)
  for (const component of packed.components) {
    const { minX, maxX, minY, maxY } = getComponentBounds(component)
    expect(Math.max(minX, -maxX, minY, -maxY)).toBeGreaterThanOrEqual(3.5)
  }
})

test("packed components relative to the plated mounting hole", async () => {
  const graphics = getGraphicsFromPackOutput(packed)
  // Draw the actual copper and drill even when the obstacle is missing.
  graphics.circles = [
    {
      center: { x: 0, y: 0 },
      radius: 3,
      fill: "rgba(217,119,6,0.35)",
    },
    {
      center: { x: 0, y: 0 },
      radius: 1.6,
      fill: "white",
    },
  ]
  graphics.texts = [
    {
      x: 0,
      y: 3.5,
      text: "6 mm plated mounting hole",
      fontSize: 0.24,
      color: "#92400e",
    },
  ]
  await expect(
    getSvgFromGraphicsObject(graphics, { backgroundColor: "white" }),
  ).toMatchSvgSnapshot(import.meta.path)
})
