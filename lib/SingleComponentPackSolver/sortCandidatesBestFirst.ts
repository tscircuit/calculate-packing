import type { Point } from "@tscircuit/math-utils"

/** Candidates whose values differ by no more than this are tied */
const TIE_TOLERANCE = 1e-6

interface Candidate {
  distance: number
  rotation: number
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
 * distance are tied, and a tie goes to the candidate that is
 * 1. closest to the center of the already packed components, then
 * 2. lowest x, then
 * 3. lowest y, then
 * 4. lowest rotation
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
        Math.hypot(
          candidate.optimalPosition.x - packedCenter.x,
          candidate.optimalPosition.y - packedCenter.y,
        ),
        candidate.optimalPosition.x,
        candidate.optimalPosition.y,
        candidate.rotation,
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
