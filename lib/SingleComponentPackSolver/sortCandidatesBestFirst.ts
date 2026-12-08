import type { Point } from "@tscircuit/math-utils"

/**
 * Values that differ by no more than this are tied. Distances in a real tie
 * differ by float noise only, which is many orders of magnitude smaller
 */
const TIE_TOLERANCE = 1e-9

interface Candidate {
  distance: number
  rotationIndex: number
  optimalPosition: Point
}

export interface SortCandidatesBestFirstParams<T extends Candidate> {
  candidates: T[]
  /** Center of the already packed components */
  packedCenter: Point
}

/**
 * Orders candidates from best to worst using geometry only, so the result
 * never depends on the order the candidates were generated in.
 *
 * The lowest distance wins. Candidates within TIE_TOLERANCE of the lowest
 * distance are tied, and a tie goes to the candidate that
 * 1. uses the earliest of the component's available rotations (a tie is no
 *    reason to rotate a component), then
 * 2. is closest to the center of the already packed components, then
 * 3. has the lowest x, then
 * 4. has the lowest y
 *
 * Each of these is compared with the same tolerance.
 */
export function sortCandidatesBestFirst<T extends Candidate>({
  candidates,
  packedCenter,
}: SortCandidatesBestFirstParams<T>): T[] {
  const sorted = candidates
    .map((candidate) => ({
      candidate,
      keys: [
        candidate.distance,
        candidate.rotationIndex,
        Math.hypot(
          candidate.optimalPosition.x - packedCenter.x,
          candidate.optimalPosition.y - packedCenter.y,
        ),
        candidate.optimalPosition.x,
        candidate.optimalPosition.y,
      ],
    }))
    .sort((a, b) => {
      for (let i = 0; i < a.keys.length; i++) {
        if (a.keys[i] !== b.keys[i]) return a.keys[i]! - b.keys[i]!
      }
      return 0
    })

  // The exact order above would let float noise decide between candidates
  // that are equal for practical purposes, so the best candidate is picked
  // separately: for each key in turn, keep the candidates tied for the lowest
  let tied = sorted
  for (let i = 0; i < (sorted[0]?.keys.length ?? 0); i++) {
    let lowest = Infinity
    for (const { keys } of tied) lowest = Math.min(lowest, keys[i]!)
    tied = tied.filter(({ keys }) => keys[i]! <= lowest + TIE_TOLERANCE)
  }
  const best = tied[0] ?? sorted[0]
  if (!best) return []

  return [best, ...sorted.filter((entry) => entry !== best)].map(
    ({ candidate }) => candidate,
  )
}
