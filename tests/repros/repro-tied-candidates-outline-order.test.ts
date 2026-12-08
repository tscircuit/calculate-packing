import { expect, test } from "bun:test"
import {
  getSvgFromGraphicsObject,
  stackGraphicsVertically,
} from "graphics-debug"
import { SingleComponentPackSolver } from "../../lib/SingleComponentPackSolver/SingleComponentPackSolver"
import type { InputComponent, PackedComponent } from "../../lib/types"

const getUnconnectedPart = (componentId: string): InputComponent => ({
  componentId,
  availableRotationDegrees: [0],
  pads: [
    {
      padId: `${componentId}.1`,
      networkId: `${componentId}.1`,
      type: "rect",
      offset: { x: 0, y: 0 },
      size: { x: 1, y: 1 },
    },
  ],
})

const getPackedPart = (componentId: string, x: number): PackedComponent => {
  const part = getUnconnectedPart(componentId)
  return {
    ...part,
    center: { x, y: 0 },
    ccwRotationOffset: 0,
    pads: part.pads.map((pad) => ({ ...pad, absoluteCenter: { x, y: 0 } })),
  }
}

// Three identical parts sit in a row and a fourth identical part is placed
// next to them. No part shares a network with another, so every candidate
// position has distance 0 and the choice between them is a tie.
//
// The outline around the row is one closed loop of four segments. A closed
// loop has no first corner: the polygon library may list it from any corner.
// This test lists the same loop from each of its corners in turn. The tie
// must be settled the same way every time.
test("repro-tied-candidates-outline-order - a tie is settled the same way whichever corner the outline list starts at", () => {
  const packedComponents = [
    getPackedPart("U1", 0),
    getPackedPart("U2", 2),
    getPackedPart("U3", 4),
  ]

  const solveWithOutlineListedFromCorner = (startCorner: number) => {
    const solver = new SingleComponentPackSolver({
      componentToPack: getUnconnectedPart("U4"),
      packedComponents,
      packPlacementStrategy: "minimum_sum_squared_distance_to_network",
      minGap: 1,
    })
    solver.setup()
    solver.step() // outline phase: builds the outline and queues its segments
    const listFromStartCorner = (list: unknown[]) =>
      list.push(...list.splice(0, startCorner))
    listFromStartCorner(solver.outlines[0]!)
    listFromStartCorner(solver.queuedOutlineSegments)
    solver.solve()
    return solver
  }

  const solvers = [0, 1, 2, 3].map(solveWithOutlineListedFromCorner)

  for (const solver of solvers) {
    expect(solver.outlines).toHaveLength(1)
    expect(solver.outlines[0]).toHaveLength(4)
    expect(solver.candidateResults).toHaveLength(4)
    expect(solver.candidateResults.map((c) => c.distance)).toEqual([0, 0, 0, 0])
  }

  // The tie goes to the candidate closest to the center of the packed parts.
  // Below and above the row are equally close, so the lower y wins.
  expect(solvers.map((solver) => solver.getResult()!.center)).toEqual([
    { x: 2, y: -2 },
    { x: 2, y: -2 },
    { x: 2, y: -2 },
    { x: 2, y: -2 },
  ])

  expect(
    getSvgFromGraphicsObject(
      stackGraphicsVertically(
        solvers.map((solver) => solver.visualize()),
        {
          titles: solvers.map(
            (_, startCorner) => `outline listed from corner ${startCorner}`,
          ),
        },
      ),
      { backgroundColor: "white", includeTextLabels: ["points"] },
    ),
  ).toMatchSvgSnapshot(import.meta.path)
})
