import type { CircuitJsonTreeNode, cju } from "@tscircuit/circuit-json-util"
import type { AnyCircuitElement, PcbHole, PcbPlatedHole } from "circuit-json"

export const getElementOutsideTree = (
  db: ReturnType<typeof cju>,
  tree: CircuitJsonTreeNode,
  index?: {
    platedHoles: PcbPlatedHole[]
    holes: PcbHole[]
  },
): AnyCircuitElement[] => {
  // Collect all pcb_component_ids that are part of the given tree
  const componentIdsInTree = new Set<string>()

  const collectComponentIds = (node: any) => {
    if (!node) return
    if (node.nodeType === "component") {
      const pcbId = node.otherChildElements?.[0]?.pcb_component_id
      if (pcbId) componentIdsInTree.add(pcbId)
    }
    for (const child of node.childNodes ?? []) collectComponentIds(child)
  }

  collectComponentIds(tree)

  const outside: AnyCircuitElement[] = []

  // Board-level plated holes (e.g., mounting holes)
  const platedHoles = index ? index.platedHoles : db.pcb_plated_hole.list({})
  for (const ph of platedHoles) {
    if (!("pcb_component_id" in ph) || !ph.pcb_component_id) {
      outside.push(ph as AnyCircuitElement)
      continue
    }
    if (!componentIdsInTree.has(ph.pcb_component_id)) {
      outside.push(ph as AnyCircuitElement)
    }
  }

  // Non-plated holes (pcb_hole) are always board-level obstacles
  const holes = index ? index.holes : db.pcb_hole.list({})
  for (const hole of holes) {
    outside.push(hole as AnyCircuitElement)
  }

  return outside
}
