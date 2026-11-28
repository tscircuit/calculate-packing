import { computeDistanceBetweenBoxes, type Bounds } from "@tscircuit/math-utils"
import { getComponentBounds } from "../geometry/getComponentBounds"
import { getPolygonCentroid } from "../math/getPolygonCentroid"
import { isPointInPolygon } from "../math/isPointInPolygon"
import type { InputComponent, InputObstacle, PackedComponent } from "../types"
import { getComponentCollisionBoxes } from "./getComponentCollisionBoxes"
import { setPackedComponentPadCenters } from "./setPackedComponentPadCenters"

export function findValidInitialPlacement({
  component,
  minGap,
  obstacles,
  bounds,
  boundaryOutline,
}: {
  component: InputComponent
  minGap: number
  obstacles: InputObstacle[]
  bounds?: Bounds
  boundaryOutline?: Array<{ x: number; y: number }>
}): { valid: PackedComponent | null; fallback: PackedComponent } {
  const candidatePositions: Array<{ x: number; y: number }> = []
  if (boundaryOutline && boundaryOutline.length >= 3) {
    candidatePositions.push(getPolygonCentroid(boundaryOutline))
  } else {
    candidatePositions.push({ x: 0, y: 0 })
    if (bounds) {
      const boundsCenter = {
        x: (bounds.minX + bounds.maxX) / 2,
        y: (bounds.minY + bounds.maxY) / 2,
      }
      if (Math.abs(boundsCenter.x) > 1e-9 || Math.abs(boundsCenter.y) > 1e-9) {
        candidatePositions.push(boundsCenter)
      }
    }
  }

  const candidateRotations =
    component.ccwRotationOffset !== undefined
      ? [component.ccwRotationOffset]
      : component.availableRotationDegrees &&
          component.availableRotationDegrees.length > 0
        ? component.availableRotationDegrees
        : [0, 90, 180, 270]

  let fallback: PackedComponent | null = null

  for (const position of candidatePositions) {
    for (const rotation of candidateRotations) {
      const candidate: PackedComponent = {
        ...component,
        center: position,
        ccwRotationOffset: rotation,
        pads: component.pads.map((pad) => ({
          ...pad,
          absoluteCenter: { x: 0, y: 0 },
        })),
      }
      setPackedComponentPadCenters(candidate)
      if (!fallback) {
        fallback = candidate
      }

      const candidateBoxes = getComponentCollisionBoxes(candidate)
      const tooCloseToObstacles = obstacles.some((obs) => {
        const obsBox = {
          center: { x: obs.absoluteCenter.x, y: obs.absoluteCenter.y },
          width: obs.width,
          height: obs.height,
        }
        return candidateBoxes.some((box) => {
          const { distance } = computeDistanceBetweenBoxes(box, obsBox)
          return distance + 1e-6 < minGap
        })
      })
      if (tooCloseToObstacles) continue

      if (bounds) {
        const componentBounds = getComponentBounds(candidate, 0)
        const outsideBounds =
          componentBounds.minX < bounds.minX - 1e-6 ||
          componentBounds.maxX > bounds.maxX + 1e-6 ||
          componentBounds.minY < bounds.minY - 1e-6 ||
          componentBounds.maxY > bounds.maxY + 1e-6
        if (outsideBounds) continue
      }

      if (boundaryOutline && boundaryOutline.length >= 3) {
        const componentBounds = getComponentBounds(candidate, 0)
        const allPadsInside = candidate.pads.every((pad) =>
          isPointInPolygon(pad.absoluteCenter, boundaryOutline),
        )
        const cornersInside = [
          { x: componentBounds.minX, y: componentBounds.minY },
          { x: componentBounds.minX, y: componentBounds.maxY },
          { x: componentBounds.maxX, y: componentBounds.minY },
          { x: componentBounds.maxX, y: componentBounds.maxY },
        ].every((corner) => isPointInPolygon(corner, boundaryOutline))
        if (!allPadsInside || !cornersInside) continue
      }

      return { valid: candidate, fallback }
    }
  }

  return {
    valid: null,
    fallback: fallback ?? {
      ...component,
      center: { x: 0, y: 0 },
      ccwRotationOffset: 0,
      pads: component.pads.map((pad) => ({
        ...pad,
        absoluteCenter: { x: 0, y: 0 },
      })),
    },
  }
}
