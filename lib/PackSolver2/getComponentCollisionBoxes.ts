import type { PackedComponent } from "../types"
import { rotatePoint } from "../math/rotatePoint"

export interface CollisionBox {
  center: { x: number; y: number }
  width: number
  height: number
}

/**
 * Returns the collision boxes for a component. If the component has a
 * courtyard, returns a single courtyard-derived box (rotated + translated).
 * Otherwise, returns one box per pad (using absoluteCenter).
 */
export function getComponentCollisionBoxes(
  component: PackedComponent,
): CollisionBox[] {
  if (component.courtyard) {
    const courtyard = component.courtyard
    const angleRad = (component.ccwRotationOffset * Math.PI) / 180
    const rotatedOffset = rotatePoint(courtyard.offsetFromCenter, angleRad)

    // For 90/270 degree rotations, swap width and height; for arbitrary
    // rotations, compute the axis-aligned bounding box of the rotated rect
    const normalizedDeg = ((component.ccwRotationOffset % 360) + 360) % 360
    let width = courtyard.width
    let height = courtyard.height
    if (normalizedDeg === 90 || normalizedDeg === 270) {
      width = courtyard.height
      height = courtyard.width
    } else if (normalizedDeg !== 0 && normalizedDeg !== 180) {
      const cos = Math.abs(Math.cos(angleRad))
      const sin = Math.abs(Math.sin(angleRad))
      width = courtyard.width * cos + courtyard.height * sin
      height = courtyard.width * sin + courtyard.height * cos
    }

    return [
      {
        center: {
          x: component.center.x + rotatedOffset.x,
          y: component.center.y + rotatedOffset.y,
        },
        width,
        height,
      },
    ]
  }

  return component.pads.map((p) => ({
    center: { x: p.absoluteCenter.x, y: p.absoluteCenter.y },
    width: p.size.x,
    height: p.size.y,
  }))
}
