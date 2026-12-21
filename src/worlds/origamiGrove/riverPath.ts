/**
 * Lagoon & boardwalk bridge helpers for the asymmetric Origami Grove archipelago.
 * Uses a clean tiered switchback ascent with mid-canyon viewing terraces instead of
 * a cramped multi-spoke hub or one flat straight ramp!
 */

export interface BridgeDeckBox {
  id: string
  x0: number
  z0: number
  x1: number
  z1: number
  y0: number
  y1: number
  halfWidth: number
  archHeight: number
}

// Cleanly routed Yatsuhashi boardwalks + tiered switchback climb with torii landings
export const WALKWAY_SPANS: BridgeDeckBox[] = [
  // SW Arrival Pier -> Central Lotus Landing
  { id: 'yatsuhashi-1', x0: -33, z0: 37, x1: -12, z1: 24, y0: 2.25, y1: 1.85, halfWidth: 3.1, archHeight: 0.55 },
  // Central Lotus Landing -> SE Contact Market approach
  { id: 'yatsuhashi-2', x0: -12, z0: 24, x1: 6, z1: 31, y0: 1.85, y1: 2.15, halfWidth: 3.0, archHeight: 0.45 },
  { id: 'yatsuhashi-3', x0: 6, z0: 31, x1: 16, z1: 38, y0: 2.15, y1: 3.9, halfWidth: 3.2, archHeight: 0.4 },
  // Central Lotus Landing -> East Project Lagoon Pier
  { id: 'yatsuhashi-east', x0: -12, z0: 24, x1: 14, z1: 8, y0: 1.85, y1: 2.15, halfWidth: 3.1, archHeight: 0.9 },

  // Arched crimson Taiko-Bashi drum bridge: Central Landing -> West Tea House cliff
  { id: 'taiko-west', x0: -12, z0: 24, x1: -36, z1: 10, y0: 1.85, y1: 6.25, halfWidth: 3.3, archHeight: 2.7 },
  // Elevated cliff boardwalk: West Tea House -> NW Skills Senbon Torii stairs
  { id: 'bridge-nw', x0: -40, z0: -2, x1: -30, z1: -22, y0: 6.25, y1: 10.1, halfWidth: 3.3, archHeight: 1.0 },

  // Tiered Switchback Climb (3 scenic legs with resting terraces instead of 1 steep straight ramp!):
  // Leg 1: Central Lotus Landing -> Mid-Canyon Waterfall Viewing Terrace
  { id: 'switchback-1', x0: -12, z0: 24, x1: 5, z1: -4, y0: 1.85, y1: 6.45, halfWidth: 3.4, archHeight: 1.35 },
  // Leg 2: Mid-Canyon Viewing Terrace -> Lower Pagoda Gate Landing (NW cross)
  { id: 'switchback-2', x0: 4, z0: -8, x1: -16, z1: -24, y0: 6.5, y1: 10.6, halfWidth: 3.4, archHeight: 1.1 },
  // Leg 3: Skills / Lower Pagoda Gate Landing -> Grand Pagoda Forecourt Mesa
  { id: 'stair-skills-exp', x0: -20, z0: -29, x1: -5, z1: -36, y0: 10.6, y1: 14.95, halfWidth: 3.5, archHeight: 0.7 },

  // Cliff-side timber bridge: Experience Pagoda Mesa -> Waterfall Bell Shrine Summit
  { id: 'stair-exp-summit', x0: 10, z0: -44, x1: 18, z1: -50, y0: 14.8, y1: 20.9, halfWidth: 3.2, archHeight: 0.55 },
]

/** Computes deck elevation if (x, z) stands atop any walkway/bridge span (including dynamic project bridges). */
export function getBridgeDeckHeight(
  x: number,
  z: number,
  extraSpans: BridgeDeckBox[] = [],
): number | null {
  let bestY: number | null = null
  const all = extraSpans.length > 0 ? [...WALKWAY_SPANS, ...extraSpans] : WALKWAY_SPANS
  for (const s of all) {
    const dx = s.x1 - s.x0
    const dz = s.z1 - s.z0
    const lenSq = dx * dx + dz * dz
    if (lenSq < 0.001) continue
    const t = ((x - s.x0) * dx + (z - s.z0) * dz) / lenSq
    if (t < -0.05 || t > 1.05) continue
    const tc = Math.max(0, Math.min(1, t))
    const px = s.x0 + dx * tc
    const pz = s.z0 + dz * tc
    const perp = Math.hypot(x - px, z - pz)
    if (perp <= s.halfWidth) {
      const y = s.y0 + (s.y1 - s.y0) * tc + Math.sin(tc * Math.PI) * s.archHeight
      if (bestY === null || y > bestY) bestY = y
    }
  }
  return bestY
}

/** Convenience helper so legacy modules checking proximity to water edge work seamlessly. */
export function isInsideLagoon(x: number, z: number): boolean {
  return Math.abs(x) < 76 && Math.abs(z) < 62
}
