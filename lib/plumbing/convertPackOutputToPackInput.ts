import type { PackInput, PackOutput } from "../types"

/**
 * Strip all “output only” properties (those added by the pack() solver)
 * so the result can be fed back into pack() again or compared against an
 * original PackInput.  Everything else must be preserved verbatim.
 *
 * NOTE:
 * – PackInput.components is an array of **InputComponent**,
 *   while PackOutput.components is an array of **PackedComponent**.
 *   We therefore have to:
 *     • copy componentId
 *     • copy each pad but drop `absoluteCenter`
 *     • drop `center` and `ccwRotationOffset`
 */
export const convertPackOutputToPackInput = (packed: PackOutput): PackInput => {
  const strippedComponents = packed.components.map((pc) => {
    const rotation = pc.ccwRotationDegrees ?? pc.ccwRotationOffset
    const normalizedRotation = ((rotation % 360) + 360) % 360
    const swapDimensions =
      normalizedRotation === 90 || normalizedRotation === 270

    if (pc.isStatic) {
      return {
        ...pc,
        pads: pc.pads.map((pad) => ({
          ...pad,
          size: swapDimensions
            ? { x: pad.size.y, y: pad.size.x }
            : { ...pad.size },
        })),
      }
    }

    return {
      componentId: pc.componentId,
      availableRotationDegrees: pc.availableRotationDegrees,
      pads: pc.pads.map(({ absoluteCenter: _ac, ...rest }) => ({
        ...rest,
        size: swapDimensions
          ? { x: rest.size.y, y: rest.size.x }
          : { ...rest.size },
      })),
      courtyard: pc.courtyard,
    }
  })

  /* eslint-disable @typescript-eslint/consistent-type-assertions */
  return {
    ...packed,
    // overwrite the components field with strippedComponents
    components: strippedComponents,
  } as unknown as PackInput
}
