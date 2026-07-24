import { buildings, type BuildingConfig } from '../../scene/buildings/buildingLayout'

/**
 * The fixed navigation graph auto-drive routes over: one HUB node at the
 * world center plus one door node per building, joined by exactly two kinds
 * of edge — a spoke from HUB to each door, and a ring edge between each pair
 * of angularly-adjacent buildings. Nothing here is a curve or a sampled
 * circle; it's a plain 6-node graph, small enough that a linear-scan
 * Dijkstra is simpler (and just as fast) as a real priority queue.
 *
 * Kept isolated from RoadLoop.tsx (visuals) and AutoPilotController.tsx
 * (driving) — both just read node/edge positions from here — so a future
 * world can drop in its own graph without touching either.
 */

export interface PathPoint {
  x: number
  z: number
}

export const HUB_NODE_ID = 'HUB'
export const HUB_POINT: PathPoint = { x: 0, z: 0 }

function angleOf(x: number, z: number): number {
  return Math.atan2(x, z)
}

function dist(p: PathPoint, q: PathPoint): number {
  return Math.hypot(p.x - q.x, p.z - q.z)
}

export function doorNodeId(buildingId: string): string {
  return `${buildingId.toUpperCase()}_DOOR`
}

// How far outside a building's own collisionRadius its door node sits —
// clear of Car.tsx's collision push-back so a parked car doesn't jitter,
// while staying well inside every building's triggerRadius so
// ProximityPrompt fires on arrival exactly like a manual approach would.
const DOOR_STOP_MARGIN = 0.3

interface BuildingNav {
  building: BuildingConfig
  nodeId: string
  angle: number
  door: PathPoint
}

// Positions/order for all of this come straight from buildingLayout.ts —
// nothing about which buildings exist, how many, or their angles is
// hardcoded here.
const BUILDING_NAV: BuildingNav[] = buildings.map((b) => {
  const [bx, , bz] = b.position
  const angle = angleOf(bx, bz)
  const buildingRadius = Math.hypot(bx, bz)
  const doorRadius = Math.max(buildingRadius - b.collisionRadius - DOOR_STOP_MARGIN, 1)
  return {
    building: b,
    nodeId: doorNodeId(b.id),
    angle,
    door: { x: Math.sin(angle) * doorRadius, z: Math.cos(angle) * doorRadius },
  }
})

// Ring order is derived by sorting on each building's own angle around the
// hub — spatial adjacency, not buildingLayout.ts's array order — so if that
// array is reordered or grows, the ring still connects true neighbors.
export const RING_NODE_ORDER: BuildingNav[] = [...BUILDING_NAV].sort((a, b) => a.angle - b.angle)

export interface DoorNode {
  buildingId: string
  nodeId: string
  point: PathPoint
}

export const DOOR_NODES: DoorNode[] = BUILDING_NAV.map((n) => ({
  buildingId: n.building.id,
  nodeId: n.nodeId,
  point: n.door,
}))

// The 10 fixed edges: one spoke per building plus one ring edge between
// each pair of ring-adjacent buildings (closing the loop back to the
// first). Exported as plain point pairs so RoadLoop.tsx can render exactly
// what auto-drive actually routes over.
export const SPOKE_EDGES: [PathPoint, PathPoint][] = BUILDING_NAV.map((n) => [HUB_POINT, n.door])
export const RING_EDGES: [PathPoint, PathPoint][] = RING_NODE_ORDER.map((n, i) => [
  n.door,
  RING_NODE_ORDER[(i + 1) % RING_NODE_ORDER.length].door,
])

const BUILDING_ANGLES: Record<string, number> = Object.fromEntries(BUILDING_NAV.map((n) => [n.building.id, n.angle]))

/** The heading a car should face when parked at a building's door — car and
 * building end up facing each other, since Building.tsx rotates each one to
 * face back toward the origin. */
export function getBuildingAngle(buildingId: string): number {
  return BUILDING_ANGLES[buildingId] ?? 0
}

const nodePoints = new Map<string, PathPoint>()
nodePoints.set(HUB_NODE_ID, HUB_POINT)
for (const n of BUILDING_NAV) nodePoints.set(n.nodeId, n.door)

interface GraphEdge {
  a: string
  b: string
  length: number
}

const graphEdges: GraphEdge[] = [
  ...BUILDING_NAV.map((n) => ({ a: HUB_NODE_ID, b: n.nodeId, length: dist(HUB_POINT, n.door) })),
  ...RING_NODE_ORDER.map((n, i) => {
    const next = RING_NODE_ORDER[(i + 1) % RING_NODE_ORDER.length]
    return { a: n.nodeId, b: next.nodeId, length: dist(n.door, next.door) }
  }),
]

const adjacency = new Map<string, { to: string; length: number }[]>()
for (const id of nodePoints.keys()) adjacency.set(id, [])
for (const e of graphEdges) {
  adjacency.get(e.a)!.push({ to: e.b, length: e.length })
  adjacency.get(e.b)!.push({ to: e.a, length: e.length })
}

interface DijkstraEntry {
  dist: number
  prev: string | null
}

// Six nodes total — a linear "smallest unvisited" scan every step is
// simpler than a binary heap and costs nothing measurable at this size.
function dijkstra(startId: string): Map<string, DijkstraEntry> {
  const result = new Map<string, DijkstraEntry>()
  for (const id of nodePoints.keys()) result.set(id, { dist: Infinity, prev: null })
  result.set(startId, { dist: 0, prev: null })
  const visited = new Set<string>()

  while (visited.size < nodePoints.size) {
    let currentId: string | null = null
    let currentDist = Infinity
    for (const [id, entry] of result) {
      if (!visited.has(id) && entry.dist < currentDist) {
        currentDist = entry.dist
        currentId = id
      }
    }
    if (currentId === null) break
    visited.add(currentId)
    for (const edge of adjacency.get(currentId) ?? []) {
      if (visited.has(edge.to)) continue
      const alt = currentDist + edge.length
      const neighbor = result.get(edge.to)!
      if (alt < neighbor.dist) {
        neighbor.dist = alt
        neighbor.prev = currentId
      }
    }
  }
  return result
}

function reconstructPath(result: Map<string, DijkstraEntry>, startId: string, endId: string): string[] {
  const path: string[] = []
  let cur: string | null = endId
  while (cur !== null) {
    path.unshift(cur)
    cur = result.get(cur)?.prev ?? null
  }
  return path[0] === startId ? path : []
}

function shortestPathNodeIds(startId: string, endId: string): string[] {
  if (startId === endId) return [startId]
  return reconstructPath(dijkstra(startId), startId, endId)
}

function projectOntoSegment(p: PathPoint, a: PathPoint, b: PathPoint): { point: PathPoint; t: number } {
  const abx = b.x - a.x
  const abz = b.z - a.z
  const lenSq = abx * abx + abz * abz
  if (lenSq < 1e-9) return { point: a, t: 0 }
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * abx + (p.z - a.z) * abz) / lenSq))
  return { point: { x: a.x + abx * t, z: a.z + abz * t }, t }
}

// Points this close to an edge's endpoint just snap to that node instead of
// being treated as a mid-edge merge — avoids a near-zero-length graph edge
// for a car sitting almost exactly on a node.
const NODE_SNAP_EPS = 0.15

// How far before a door, along the SAME ray as the door itself (the
// building's own facing angle — see getBuildingAngle), the route is forced
// to insert an extra waypoint. A spoke arrival already approaches radially
// (the spoke IS that ray), so this is a no-op there — AutoPilotController's
// final approach already lines up with the door's facing angle by the time
// it arrives. A ring arrival (traveling the chord between two adjacent
// buildings, e.g. clicking Skills while parked at About) does NOT: the
// chord runs in whatever direction connects the two doors, which can be
// wildly different from either building's own facing angle. Without this,
// the car would reach the door already moving in the chord's direction and
// then need a large last-second turn to face the building — which is what
// read as the car "circling the destination" instead of parking, since
// AutoPilotController locks onto the building's fixed facing angle only
// once very close to the door. Forcing the route through this point first
// guarantees the final stretch into every door is radial, regardless of
// which edges (spoke, ring, or both) got the car there.
const PRE_DOOR_SPUR = 2.5

function preDoorSpurPoint(nav: BuildingNav): PathPoint {
  const doorRadius = Math.hypot(nav.door.x, nav.door.z)
  const radius = Math.max(doorRadius - PRE_DOOR_SPUR, 0.5)
  return { x: Math.sin(nav.angle) * radius, z: Math.cos(nav.angle) * radius }
}

type NearestOnGraph = { point: PathPoint; nodeId: string } | { point: PathPoint; edge: { aId: string; bId: string } }

// The car's current entry point onto the graph: the nearest of the 6 nodes,
// or — if the car is mid-transit along a spoke or ring edge — the nearest
// point on that edge, so the very first leg of the route stays on the
// network instead of cutting straight across open ground toward a node.
function findNearestOnGraph(p: PathPoint): NearestOnGraph {
  let best: NearestOnGraph = { point: HUB_POINT, nodeId: HUB_NODE_ID }
  let bestDist = Infinity

  for (const [id, point] of nodePoints) {
    const d = dist(p, point)
    if (d < bestDist) {
      bestDist = d
      best = { point, nodeId: id }
    }
  }

  for (const e of graphEdges) {
    const aPoint = nodePoints.get(e.a)!
    const bPoint = nodePoints.get(e.b)!
    const { point, t } = projectOntoSegment(p, aPoint, bPoint)
    const d = dist(p, point)
    if (d >= bestDist) continue
    bestDist = d
    if (t < NODE_SNAP_EPS) best = { point: aPoint, nodeId: e.a }
    else if (t > 1 - NODE_SNAP_EPS) best = { point: bPoint, nodeId: e.b }
    else best = { point, edge: { aId: e.a, bId: e.b } }
  }

  return best
}

/**
 * Builds the ordered waypoint list from the car's current position to the
 * given building's door, entirely along the fixed graph: merge onto the
 * nearest node or edge, then shortest-path across the graph (Dijkstra) to
 * the building's door node. Every point in the result sits on a real graph
 * node or on the edge the car started from — never a synthetic point off to
 * the side — so the resampled curve in pathNetwork.ts always tracks the
 * drawn road instead of cutting across open ground to rejoin it. Whatever
 * heading the car arrives with, AutoPilotController's own final
 * heading-alignment loop handles squaring it up to the door.
 */
export function routeToBuilding(from: PathPoint, targetBuildingId: string): PathPoint[] {
  const nav = BUILDING_NAV.find((n) => n.building.id === targetBuildingId)
  if (!nav) return []
  const targetId = nav.nodeId

  const nearest = findNearestOnGraph(from)

  let startId: string
  let mergePoint: PathPoint
  if ('nodeId' in nearest) {
    startId = nearest.nodeId
    mergePoint = nearest.point
  } else {
    const { aId, bId } = nearest.edge
    const distFromA = dijkstra(aId)
    const distFromB = dijkstra(bId)
    const costA = dist(nearest.point, nodePoints.get(aId)!) + (distFromA.get(targetId)?.dist ?? Infinity)
    const costB = dist(nearest.point, nodePoints.get(bId)!) + (distFromB.get(targetId)?.dist ?? Infinity)
    startId = costA <= costB ? aId : bId
    mergePoint = nearest.point
  }

  const nodeIdPath = shortestPathNodeIds(startId, targetId)
  const nodePath = nodeIdPath.map((id) => nodePoints.get(id)!)

  // Force the final stretch into the door to be radial (see
  // PRE_DOOR_SPUR above) — but only when the car is actually traveling
  // somewhere. If startId already equals targetId (the car is already
  // essentially parked at this exact door — e.g. re-clicking the building
  // it's already at), nodePath is just the single door point, and
  // inserting a spur would send it 2.5 units away and back for no reason.
  const doorPoint = nodePath[nodePath.length - 1]
  const withSpur =
    startId !== targetId
      ? [...nodePath.slice(0, -1), preDoorSpurPoint(nav), doorPoint]
      : nodePath

  const raw = [mergePoint, ...withSpur]

  // Collapse consecutive near-duplicate points (e.g. the merge point
  // already sitting on the first graph node) so the spline never gets a
  // zero-length segment.
  const result: PathPoint[] = []
  for (const p of raw) {
    const last = result[result.length - 1]
    if (!last || dist(last, p) > 0.05) result.push(p)
  }
  return result
}
