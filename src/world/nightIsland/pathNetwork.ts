import { buildings } from '../../scene/buildings/buildingLayout'
import { routeToBuilding, getBuildingAngle, type PathPoint } from './navGraph'

export type { PathPoint }
export { getBuildingAngle }

/**
 * Adapter between the fixed node/edge graph in navGraph.ts and
 * AutoPilotController's per-frame pursuit steering: turns the graph's node
 * sequence into a dense, evenly-spaced sample of the route.
 *
 * This resamples the STRAIGHT polyline through those waypoints, not a
 * spline — RoadLoop.tsx draws the actual road as literal straight trapezoids
 * between hub/doors (see SPOKE_EDGES/RING_EDGES in navGraph.ts), with sharp
 * corners at the hub and at the pre-door spur. A Catmull-Rom curve fit
 * through the same points (tried first) bulges away from those straight
 * segments at every corner to keep its curvature continuous, which reads as
 * the car "cutting a curved, off-road path" instead of following the drawn
 * road. Dense sampling plus AutoPilotController's own turn-rate-limited
 * steering is what actually smooths the cornering motion — the target path
 * itself doesn't need to be pre-curved for that.
 */

// Arc-length spacing between sampled points. Dense enough that pure-pursuit
// steering between consecutive samples still resolves each corner as a
// real (turn-rate-limited) turn rather than a single coarse hop across it.
const SAMPLE_SPACING = 0.8
// A short route (car already near its target) would otherwise resolve to a
// handful of samples — not enough resolution for pursuit steering to track
// smoothly.
const MIN_SAMPLES_PER_ROUTE = 8

function polylineLength(points: PathPoint[]): number {
  let total = 0
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z)
  }
  return total
}

// Evenly-spaced points along the straight-segment polyline through `points`
// — geometrically identical to the drawn road, unlike a spline fit through
// the same vertices.
function resamplePolyline(points: PathPoint[], sampleCount: number): PathPoint[] {
  const segLengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z))
  const total = segLengths.reduce((a, b) => a + b, 0)
  if (total < 1e-6) return points

  const result: PathPoint[] = []
  let segIndex = 0
  let segStart = 0
  for (let s = 0; s <= sampleCount; s++) {
    const target = (s / sampleCount) * total
    while (segIndex < segLengths.length - 1 && segStart + segLengths[segIndex] < target) {
      segStart += segLengths[segIndex]
      segIndex++
    }
    const segLen = segLengths[segIndex] || 1
    const t = segLen > 0 ? Math.min(1, (target - segStart) / segLen) : 0
    const a = points[segIndex]
    const b = points[segIndex + 1]
    result.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
  }
  return result
}

/**
 * Builds the ordered list of waypoints an auto-driven car should follow
 * from its current position to the given building's door: shortest path
 * across the fixed HUB/door graph (navGraph.ts), resampled for smooth
 * pursuit steering. Never a straight line to the target's raw position —
 * the route only ever travels along the graph's defined spokes and ring
 * edges, and the resampled points never leave that polyline.
 */
export function buildAutoDriveRoute(from: PathPoint, targetBuildingId: string): PathPoint[] {
  if (!buildings.some((b) => b.id === targetBuildingId)) return []

  const waypoints = routeToBuilding(from, targetBuildingId)
  if (waypoints.length < 2) return waypoints

  const sampleCount = Math.max(Math.round(polylineLength(waypoints) / SAMPLE_SPACING), MIN_SAMPLES_PER_ROUTE)
  return resamplePolyline(waypoints, sampleCount)
}
