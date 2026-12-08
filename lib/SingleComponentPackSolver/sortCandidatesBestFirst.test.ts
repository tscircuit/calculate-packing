import { expect, test } from "bun:test"
import { sortCandidatesBestFirst } from "./sortCandidatesBestFirst"

const candidate = (
  id: string,
  distance: number,
  x: number,
  y: number,
  rotationIndex = 0,
) => ({ id, distance, rotationIndex, optimalPosition: { x, y } })

const getOrder = (
  candidates: ReturnType<typeof candidate>[],
  packedCenter = { x: 0, y: 0 },
) => sortCandidatesBestFirst({ candidates, packedCenter }).map(({ id }) => id)

test("sortCandidatesBestFirst puts the lowest distance first", () => {
  expect(
    getOrder([
      candidate("far", 3, 0, 0),
      candidate("near", 1, 9, 9, 1),
      candidate("middle", 2, 0, 0),
    ]),
  ).toEqual(["near", "middle", "far"])
})

test("sortCandidatesBestFirst settles a tie by rotation, then closeness to the packed center, then x and y", () => {
  expect(
    getOrder(
      [
        candidate("right", 0, 6, 0),
        candidate("above", 0, 2, 2),
        candidate("center-rotated", 0, 2, 0, 1),
        candidate("left", 0, -2, 0),
        candidate("below", 0, 2, -2),
      ],
      { x: 2, y: 0 },
    ),
  ).toEqual(["below", "above", "left", "right", "center-rotated"])
})

test("sortCandidatesBestFirst treats distances that differ by float noise as a tie", () => {
  // "noisy" is lower only by float noise, so the tie-break decides
  expect(
    getOrder([
      candidate("noisy", 1 - 1e-12, 5, 0),
      candidate("close", 1, 1, 0),
    ])[0],
  ).toBe("close")
  // a real difference is not a tie
  expect(
    getOrder([
      candidate("lower", 1 - 1e-6, 5, 0),
      candidate("close", 1, 1, 0),
    ])[0],
  ).toBe("lower")
})

test("sortCandidatesBestFirst gives the same order for any input order", () => {
  const candidates = [
    candidate("a", 0, 2, -2),
    candidate("b", 0, 6, 0),
    candidate("c", 0, 2, 2),
    candidate("d", 0, -2, 0),
    candidate("e", 1e-12, 2, -2, 1),
    candidate("f", 4, 0, 0),
  ]
  const expected = getOrder(candidates, { x: 2, y: 0 })

  for (let start = 1; start < candidates.length; start++) {
    const rotated = [...candidates.slice(start), ...candidates.slice(0, start)]
    expect(getOrder(rotated, { x: 2, y: 0 })).toEqual(expected)
    expect(getOrder(rotated.reverse(), { x: 2, y: 0 })).toEqual(expected)
  }
})

test("sortCandidatesBestFirst handles an empty list", () => {
  expect(getOrder([])).toEqual([])
})
