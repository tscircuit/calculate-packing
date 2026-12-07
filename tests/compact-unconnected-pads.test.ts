import { expect, test } from "bun:test"
import { pack } from "../lib"

test("eight electrically isolated pads share a compact footprint and keep their clearance", () => {
  const result = pack({
    components: Array.from({ length: 8 }, (_, i) => ({
      componentId: `J${i}`,
      availableRotationDegrees: [0],
      pads: [
        {
          padId: `pad${i}`,
          networkId: `isolated${i}`,
          type: "rect",
          offset: { x: 0, y: 0 },
          size: { x: 1, y: 1 },
        },
      ],
    })),
    packOrderStrategy: "largest_to_smallest",
    packPlacementStrategy: "minimum_sum_squared_distance_to_network",
    minGap: 1,
  })
  const centers = result.components.map((c) => c.center)
  expect(centers).toHaveLength(8)
  const span = (axis: "x" | "y") =>
    Math.max(...centers.map((p) => p[axis])) -
    Math.min(...centers.map((p) => p[axis])) +
    1
  expect(span("x") + span("y")).toBeLessThanOrEqual(14)
  for (const [i, a] of centers.entries()) {
    for (const b of centers.slice(i + 1)) {
      const dx = Math.max(0, Math.abs(a.x - b.x) - 1)
      const dy = Math.max(0, Math.abs(a.y - b.y) - 1)
      expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(1 - 1e-6)
    }
  }
})
