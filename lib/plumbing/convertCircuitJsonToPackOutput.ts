import { cju, getCircuitJsonTree } from "@tscircuit/circuit-json-util"
import type {
  CircuitJson,
  PcbBoard,
  PcbComponent,
  PcbCourtyardCircle,
  PcbCourtyardOutline,
  PcbCourtyardPolygon,
  PcbCourtyardRect,
  PcbHole,
  PcbPlatedHole,
  PcbPort,
  PcbSmtPad,
  PcbVia,
  SourcePort,
  SourceTrace,
} from "circuit-json"
import type {
  ComponentCourtyard,
  InputObstacle,
  OutputPad,
  PackedComponent,
  PackInput,
  PackOutput,
} from "../types"
import { extractPadInfos, type PadExtractionIndex } from "./extractPadInfos"
import { getElementOutsideTree } from "./getElementsOutsideTree"
import { getObstacleFromElement } from "./getObstacleFromElement"

type PcbComponentId = PcbComponent["pcb_component_id"]

interface CircuitJsonPackIndex extends PadExtractionIndex {
  pcbBoard?: PcbBoard
  pcbComponentById: Map<string, PcbComponent>
  pcbPortById: Map<string, PcbPort>
  sourcePortById: Map<string, SourcePort>
  allPlatedHoles: PcbPlatedHole[]
  allHoles: PcbHole[]
  courtyardRectsByComponentId: Map<string, PcbCourtyardRect[]>
  courtyardPolygonsByComponentId: Map<string, PcbCourtyardPolygon[]>
  courtyardOutlinesByComponentId: Map<string, PcbCourtyardOutline[]>
  courtyardCirclesByComponentId: Map<string, PcbCourtyardCircle[]>
  sourceTraces: SourceTrace[]
}

const pushToMapList = <T>(
  map: Map<string, T[]>,
  key: string | undefined,
  value: T,
) => {
  if (!key) return
  let list = map.get(key)
  if (!list) {
    list = []
    map.set(key, list)
  }
  list.push(value)
}

const buildCircuitJsonPackIndex = (
  circuitJson: CircuitJson,
): CircuitJsonPackIndex => {
  const index: CircuitJsonPackIndex = {
    pcbComponentById: new Map(),
    pcbPortById: new Map(),
    sourcePortById: new Map(),
    viasByComponentId: new Map(),
    platedHolesByComponentId: new Map(),
    smtPadsByComponentId: new Map(),
    allPlatedHoles: [],
    allHoles: [],
    courtyardRectsByComponentId: new Map(),
    courtyardPolygonsByComponentId: new Map(),
    courtyardOutlinesByComponentId: new Map(),
    courtyardCirclesByComponentId: new Map(),
    sourceTraces: [],
  }

  for (const elm of circuitJson as any[]) {
    switch (elm.type) {
      case "pcb_board":
        if (!index.pcbBoard) index.pcbBoard = elm
        break
      case "pcb_component":
        if (
          elm.pcb_component_id &&
          !index.pcbComponentById.has(elm.pcb_component_id)
        ) {
          index.pcbComponentById.set(elm.pcb_component_id, elm)
        }
        break
      case "pcb_port":
        if (elm.pcb_port_id && !index.pcbPortById.has(elm.pcb_port_id)) {
          index.pcbPortById.set(elm.pcb_port_id, elm)
        }
        break
      case "source_port":
        if (
          elm.source_port_id &&
          !index.sourcePortById.has(elm.source_port_id)
        ) {
          index.sourcePortById.set(elm.source_port_id, elm)
        }
        break
      case "pcb_via":
        pushToMapList(index.viasByComponentId, elm.pcb_component_id, elm)
        break
      case "pcb_plated_hole":
        index.allPlatedHoles.push(elm)
        pushToMapList(index.platedHolesByComponentId, elm.pcb_component_id, elm)
        break
      case "pcb_hole":
        index.allHoles.push(elm)
        break
      case "pcb_smtpad":
        pushToMapList(index.smtPadsByComponentId, elm.pcb_component_id, elm)
        break
      case "pcb_courtyard_rect":
        pushToMapList(
          index.courtyardRectsByComponentId,
          elm.pcb_component_id,
          elm,
        )
        break
      case "pcb_courtyard_polygon":
        pushToMapList(
          index.courtyardPolygonsByComponentId,
          elm.pcb_component_id,
          elm,
        )
        break
      case "pcb_courtyard_outline":
        pushToMapList(
          index.courtyardOutlinesByComponentId,
          elm.pcb_component_id,
          elm,
        )
        break
      case "pcb_courtyard_circle":
        pushToMapList(
          index.courtyardCirclesByComponentId,
          elm.pcb_component_id,
          elm,
        )
        break
      case "source_trace":
        index.sourceTraces.push(elm)
        break
    }
  }

  return index
}

/**
 * Extract a bounding-box courtyard for a set of pcb_component_ids using the index.
 * Supports pcb_courtyard_rect, pcb_courtyard_polygon, pcb_courtyard_outline,
 * and pcb_courtyard_circle.
 */
const extractCourtyardForComponent = (opts: {
  index: CircuitJsonPackIndex
  pcbComponentIds: string[]
  componentCenter: { x: number; y: number }
}): ComponentCourtyard | undefined => {
  const { index, pcbComponentIds, componentCenter } = opts
  const uniquePcbComponentIds = Array.from(new Set(pcbComponentIds))

  // Courtyard is footprint-level geometry. Do not synthesize one aggregate
  // courtyard from multiple pcb_components.
  if (uniquePcbComponentIds.length !== 1) return undefined

  const pcbComponentId = uniquePcbComponentIds[0]!
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let found = false

  for (const rect of index.courtyardRectsByComponentId.get(pcbComponentId) ??
    []) {
    minX = Math.min(minX, rect.center.x - rect.width / 2)
    maxX = Math.max(maxX, rect.center.x + rect.width / 2)
    minY = Math.min(minY, rect.center.y - rect.height / 2)
    maxY = Math.max(maxY, rect.center.y + rect.height / 2)
    found = true
  }

  for (const polygon of index.courtyardPolygonsByComponentId.get(
    pcbComponentId,
  ) ?? []) {
    for (const pt of polygon.points) {
      minX = Math.min(minX, pt.x)
      maxX = Math.max(maxX, pt.x)
      minY = Math.min(minY, pt.y)
      maxY = Math.max(maxY, pt.y)
    }
    found = true
  }

  for (const outline of index.courtyardOutlinesByComponentId.get(
    pcbComponentId,
  ) ?? []) {
    for (const pt of outline.outline) {
      minX = Math.min(minX, pt.x)
      maxX = Math.max(maxX, pt.x)
      minY = Math.min(minY, pt.y)
      maxY = Math.max(maxY, pt.y)
    }
    found = true
  }

  for (const circle of index.courtyardCirclesByComponentId.get(
    pcbComponentId,
  ) ?? []) {
    minX = Math.min(minX, circle.center.x - circle.radius)
    maxX = Math.max(maxX, circle.center.x + circle.radius)
    minY = Math.min(minY, circle.center.y - circle.radius)
    maxY = Math.max(maxY, circle.center.y + circle.radius)
    found = true
  }

  if (!found) return undefined

  const courtyardCenterX = (minX + maxX) / 2
  const courtyardCenterY = (minY + maxY) / 2

  return {
    offsetFromCenter: {
      x: courtyardCenterX - componentCenter.x,
      y: courtyardCenterY - componentCenter.y,
    },
    width: maxX - minX,
    height: maxY - minY,
  }
}

/* build a single PackedComponent from one or more pcb_components */
const buildPackedComponent = (
  pcbComponents: PcbComponent[],
  componentId: string,
  db: ReturnType<typeof cju>,
  index: CircuitJsonPackIndex,
  getNetworkId: (pcbPortId?: string) => string,
  shouldAddInnerObstacles?: boolean,
  sourcePortToPadIds: Map<string, string[]> = new Map(),
  chipMarginsMap: Record<
    string,
    { left: number; right: number; top: number; bottom: number }
  > = {},
  isStatic = false,
): PackedComponent => {
  const padInfos = pcbComponents.flatMap((pc) => {
    const pads = extractPadInfos(pc, db, getNetworkId, index)
    const margins = chipMarginsMap[pc.pcb_component_id]
    if (!margins) return pads
    return pads.map((p) => ({
      ...p,
      size: {
        x: p.size.x + margins.left + margins.right,
        y: p.size.y + margins.top + margins.bottom,
      },
      absoluteCenter: {
        x: p.absoluteCenter.x + (margins.right - margins.left) / 2,
        y: p.absoluteCenter.y + (margins.top - margins.bottom) / 2,
      },
    }))
  })

  /* ----- determine centre (bbox centre of all pads) ----- */
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of padInfos) {
    minX = Math.min(minX, p.absoluteCenter.x - p.size.x / 2)
    maxX = Math.max(maxX, p.absoluteCenter.x + p.size.x / 2)
    minY = Math.min(minY, p.absoluteCenter.y - p.size.y / 2)
    maxY = Math.max(maxY, p.absoluteCenter.y + p.size.y / 2)
  }
  const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }

  const pads: OutputPad[] = padInfos.map((p) => ({
    padId: p.padId,
    networkId: p.networkId,
    type: "rect",
    size: p.size,
    absoluteCenter: p.absoluteCenter,
    offset: {
      x: p.absoluteCenter.x - center.x,
      y: p.absoluteCenter.y - center.y,
    },
  }))

  for (const padInfo of padInfos) {
    if (!padInfo.pcbPortId) continue

    const sourcePortId = index.pcbPortById.get(
      padInfo.pcbPortId,
    )?.source_port_id
    if (!sourcePortId) continue

    const existingPadIds = sourcePortToPadIds.get(sourcePortId) ?? []
    existingPadIds.push(padInfo.padId)
    sourcePortToPadIds.set(sourcePortId, existingPadIds)
  }

  if (shouldAddInnerObstacles) {
    // Create a pad that represents the inside of the component using the
    // bounds
    const innerPad: OutputPad = {
      padId: `${componentId}-inner`,
      networkId: `${componentId}-inner`,
      type: "rect",
      size: { x: maxX - minX, y: maxY - minY },
      absoluteCenter: center,
      offset: { x: 0, y: 0 },
    }
    pads.push(innerPad)
  }

  const courtyard = extractCourtyardForComponent({
    index,
    pcbComponentIds: pcbComponents.map((pc) => pc.pcb_component_id),
    componentCenter: center,
  })

  return {
    componentId,
    isStatic,
    center,
    ccwRotationOffset: 0,
    pads,
    courtyard,
  } as PackedComponent
}

/* recursively collect every pcb_component underneath a tree node */
const collectPcbComponents = (
  node: any,
  index: CircuitJsonPackIndex,
): PcbComponent[] => {
  if (node.nodeType === "component") {
    const pcbId = node.otherChildElements[0]?.pcb_component_id
    return pcbId ? [index.pcbComponentById.get(pcbId)!] : []
  }
  return node.childNodes.flatMap((n: any) => collectPcbComponents(n, index))
}

export const convertCircuitJsonToPackOutput = (
  circuitJson: CircuitJson,
  opts: {
    source_group_id?: string
    shouldAddInnerObstacles?: boolean
    chipMarginsMap?: Record<
      string,
      { left: number; right: number; top: number; bottom: number }
    >
    obstacles?: InputObstacle[]
    staticPcbComponentIds?: string[]
  } = {},
): PackOutput => {
  const packOutput: PackOutput = {
    components: [],
    minGap: 0,
    packOrderStrategy: "largest_to_smallest",
    packPlacementStrategy: "shortest_connection_along_outline",
    obstacles: opts.obstacles ?? [],
  }

  const tree = getCircuitJsonTree(circuitJson, {
    source_group_id: opts.source_group_id,
  })
  const db = cju(circuitJson)
  const index = buildCircuitJsonPackIndex(circuitJson)
  let unnamedCounter = 0

  const sourcePortToPadIds = new Map<string, string[]>()

  const elementsOutsideTree = getElementOutsideTree(db, tree, {
    platedHoles: index.allPlatedHoles,
    holes: index.allHoles,
  })

  // Extract boundary outline from pcb_board if it exists
  if (index.pcbBoard?.outline) {
    packOutput.boundaryOutline = index.pcbBoard.outline
  }

  const getNetworkId = (pcbPortId?: string): string => {
    if (pcbPortId) {
      const pcbPort = index.pcbPortById.get(pcbPortId)
      if (pcbPort) {
        const sourcePort = index.sourcePortById.get(pcbPort.source_port_id)
        if (sourcePort?.subcircuit_connectivity_map_key) {
          return sourcePort.subcircuit_connectivity_map_key
        }
      }
    }
    return `unnamed${unnamedCounter++}`
  }

  const topLevelNodes = tree.childNodes ?? []

  // Helper function to recursively collect components with relative_to_group_anchor position mode
  const collectRelativeToGroupAnchorComponents = (
    node: any,
  ): PcbComponent[] => {
    const relativeComponents: PcbComponent[] = []

    if (node.nodeType === "component") {
      const pcbComponent = node.otherChildElements.find(
        (e: any) => e.type === "pcb_component",
      ) as PcbComponent | undefined
      if (
        pcbComponent &&
        (pcbComponent as any).position_mode === "relative_to_group_anchor"
      ) {
        relativeComponents.push(pcbComponent)
      }
    }

    // Recursively check child nodes
    for (const child of node.childNodes ?? []) {
      relativeComponents.push(...collectRelativeToGroupAnchorComponents(child))
    }

    return relativeComponents
  }

  const staticComponentIds = new Set(opts.staticPcbComponentIds ?? [])
  const pcbComponentIdsRepresentedByPackedGroups = new Set<PcbComponentId>()

  for (const node of topLevelNodes) {
    if (node.nodeType === "component") {
      const pcbComponent = node.otherChildElements.find(
        (e: any) => e.type === "pcb_component",
      ) as PcbComponent | undefined
      if (!pcbComponent) continue

      // Relative components are normally represented as fixed obstacles. When
      // the caller explicitly marks one static, keep it as a pad-bearing
      // component so network scoring (and layer-aware adapters) can still use
      // its electrical geometry without allowing the solver to move it.
      if (
        (pcbComponent as any).position_mode === "relative_to_group_anchor" &&
        !staticComponentIds.has(pcbComponent.pcb_component_id)
      ) {
        continue
      }

      let shouldAddInnerObstaclesForComp = opts.shouldAddInnerObstacles ?? false

      if (pcbComponent.obstructs_within_bounds === true) {
        shouldAddInnerObstaclesForComp = true
      } else if (pcbComponent.obstructs_within_bounds === false) {
        shouldAddInnerObstaclesForComp = false
      }

      packOutput.components.push(
        buildPackedComponent(
          [pcbComponent],
          pcbComponent.pcb_component_id,
          db,
          index,
          getNetworkId,
          shouldAddInnerObstaclesForComp,
          sourcePortToPadIds,
          opts.chipMarginsMap,
          staticComponentIds.has(pcbComponent.pcb_component_id),
        ),
      )
    } else if (node.nodeType === "group") {
      const pcbComps = collectPcbComponents(node, index)
      if (!pcbComps.length) continue
      for (const pcbComponent of pcbComps) {
        pcbComponentIdsRepresentedByPackedGroups.add(
          pcbComponent.pcb_component_id,
        )
      }
      const compId =
        node.sourceGroup?.source_group_id ??
        node.sourceGroup?.name ??
        `group_${packOutput.components.length}`
      packOutput.components.push(
        buildPackedComponent(
          pcbComps,
          compId,
          db,
          index,
          getNetworkId,
          undefined,
          sourcePortToPadIds,
          opts.chipMarginsMap,
          staticComponentIds.has(compId),
        ),
      )
    }
  }

  // Add components with "relative_to_group_anchor" position mode as obstacles
  const relativeComponents = topLevelNodes.flatMap((node) =>
    collectRelativeToGroupAnchorComponents(node),
  )

  for (const pcbComponent of relativeComponents) {
    // Static relative components were emitted above as packed components.
    if (staticComponentIds.has(pcbComponent.pcb_component_id)) continue

    // A top-level group is represented as one aggregate packed component. Its
    // relatively positioned descendants are already part of that aggregate and
    // must not also be emitted as fixed obstacles.
    if (
      pcbComponentIdsRepresentedByPackedGroups.has(
        pcbComponent.pcb_component_id,
      )
    ) {
      continue
    }

    const courtyard = extractCourtyardForComponent({
      index,
      pcbComponentIds: [pcbComponent.pcb_component_id],
      componentCenter: pcbComponent.center,
    })

    if (courtyard) {
      packOutput.obstacles!.push({
        obstacleId: pcbComponent.pcb_component_id,
        absoluteCenter: {
          x: pcbComponent.center.x + courtyard.offsetFromCenter.x,
          y: pcbComponent.center.y + courtyard.offsetFromCenter.y,
        },
        width: courtyard.width,
        height: courtyard.height,
      })
      continue
    }

    // Get all pads for this component to determine its bounds
    const padInfos = extractPadInfos(pcbComponent, db, getNetworkId, index)

    if (padInfos.length === 0) continue

    // Calculate component bounds from pads
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    for (const pad of padInfos) {
      minX = Math.min(minX, pad.absoluteCenter.x - pad.size.x / 2)
      maxX = Math.max(maxX, pad.absoluteCenter.x + pad.size.x / 2)
      minY = Math.min(minY, pad.absoluteCenter.y - pad.size.y / 2)
      maxY = Math.max(maxY, pad.absoluteCenter.y + pad.size.y / 2)
    }

    const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }
    const width = maxX - minX
    const height = maxY - minY

    packOutput.obstacles!.push({
      obstacleId: pcbComponent.pcb_component_id,
      absoluteCenter: center,
      width: width,
      height: height,
    })
  }

  // Convert all elements outside the tree into obstacles via the shared helper
  for (const element of elementsOutsideTree) {
    const obstacle = getObstacleFromElement(element)
    if (obstacle) {
      packOutput.obstacles!.push(obstacle)
    }
  }

  // Build weightedConnections from source traces that directly connect two ports
  const weightedConnections: NonNullable<PackInput["weightedConnections"]> = []
  const seenConnections = new Set<string>()

  for (const sourceTrace of index.sourceTraces) {
    const connectedPorts = sourceTrace.connected_source_port_ids || []
    const connectedNets = sourceTrace.connected_source_net_ids || []

    const shouldCreateWeightedConnections =
      connectedPorts.length === 2 && connectedNets.length === 0

    if (!shouldCreateWeightedConnections) continue

    const [portA, portB] = connectedPorts
    const padIdsA = portA ? (sourcePortToPadIds.get(portA) ?? []) : []
    const padIdsB = portB ? (sourcePortToPadIds.get(portB) ?? []) : []

    for (const padA of padIdsA) {
      for (const padB of padIdsB) {
        const connectionKey = [padA, padB].sort().join("--")
        if (seenConnections.has(connectionKey)) continue

        weightedConnections.push({
          padIds: [padA, padB],
          weight: 1,
          ignoreWeakConnections: true,
        })
        seenConnections.add(connectionKey)
      }
    }
  }

  if (weightedConnections.length > 0) {
    packOutput.weightedConnections = weightedConnections
  }

  return packOutput
}
