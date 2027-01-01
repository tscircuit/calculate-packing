import type { AnyCircuitElement } from "circuit-json"
import type { InputObstacle } from "../types"

const getRotatedRectBounds = (
  width: number,
  height: number,
  ccwRotationDegrees: number,
) => {
  const angleRad = (ccwRotationDegrees * Math.PI) / 180
  const absCos = Math.abs(Math.cos(angleRad))
  const absSin = Math.abs(Math.sin(angleRad))
  return {
    width: width * absCos + height * absSin,
    height: width * absSin + height * absCos,
  }
}

/**
 * Convert a board-level circuit element into an InputObstacle, or return
 * undefined if the element type is not a recognised obstacle source.
 */
export const getObstacleFromElement = (
  element: AnyCircuitElement,
): InputObstacle | undefined => {
  if (element.type === "pcb_plated_hole") {
    const obstacle = {
      obstacleId: element.pcb_plated_hole_id,
      absoluteCenter: { x: element.x, y: element.y },
    }
    switch (element.shape) {
      case "circle":
        return {
          ...obstacle,
          width: element.outer_diameter,
          height: element.outer_diameter,
        }
      case "oval":
      case "pill":
        return {
          ...obstacle,
          ...getRotatedRectBounds(
            element.outer_width,
            element.outer_height,
            element.ccw_rotation ?? 0,
          ),
        }
      case "circular_hole_with_rect_pad":
      case "pill_hole_with_rect_pad":
        return {
          ...obstacle,
          width: element.rect_pad_width,
          height: element.rect_pad_height,
        }
      case "rotated_pill_hole_with_rect_pad":
        return {
          ...obstacle,
          ...getRotatedRectBounds(
            element.rect_pad_width,
            element.rect_pad_height,
            element.rect_ccw_rotation,
          ),
        }
    }
  }

  if (element.type === "pcb_hole") {
    const { x, y, pcb_hole_id } = element
    const width =
      "hole_diameter" in element ? element.hole_diameter : element.hole_width
    const height =
      "hole_diameter" in element ? element.hole_diameter : element.hole_height
    return {
      obstacleId: pcb_hole_id,
      absoluteCenter: { x, y },
      width,
      height,
    }
  }

  return undefined
}
