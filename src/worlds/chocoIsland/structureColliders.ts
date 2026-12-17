export interface StructureCollider {
  id: string
  x: number
  z: number
  /** Camera clearance radius read by CameraRig. */
  radius: number
  /** Whether the character controller collides with this structure. Defaults to true. */
  solid: boolean
  /** Character collision radius when solid is true. Defaults to `radius`. */
  solidRadius: number
}

export interface StructureColliderOptions {
  solid?: boolean
  solidRadius?: number
}

export interface SolidCircle {
  x: number
  z: number
  radius: number
}

// Module-level registries, not React state — CameraRig and Character read
// these every frame via useFrame without triggering React re-renders.
const colliders = new Map<string, StructureCollider>()
const solidGroups = new Map<string, SolidCircle[]>()
let nextId = 0

let cachedStructures: StructureCollider[] = []
let cachedSolids: SolidCircle[] = []
let dirty = false

function syncCaches(): void {
  if (!dirty) return
  cachedStructures = Array.from(colliders.values())
  const solids: SolidCircle[] = []
  for (const c of cachedStructures) {
    if (c.solid && c.solidRadius > 0) {
      solids.push({ x: c.x, z: c.z, radius: c.solidRadius })
    }
  }
  for (const group of solidGroups.values()) {
    for (let i = 0; i < group.length; i++) {
      solids.push(group[i])
    }
  }
  cachedSolids = solids
  dirty = false
}

/** Register a major landmark/structure collider on mount. Defaults to solid
 *  with matching camera and character radii; pass `{ solid: false }` for
 *  camera-only volumes (such as walkable plazas) or a tighter `solidRadius`. */
export function registerStructureCollider(
  x: number,
  z: number,
  radius: number,
  options?: StructureColliderOptions,
): string {
  const id = `collider-${nextId++}`
  const solid = options?.solid ?? true
  const solidRadius = options?.solidRadius ?? radius
  colliders.set(id, { id, x, z, radius, solid, solidRadius })
  dirty = true
  return id
}

export function unregisterStructureCollider(id: string): void {
  if (colliders.delete(id)) dirty = true
}

/** Register a batch of character-only solid circles (e.g. instanced tree trunks,
 *  train cars, arch pillars) without triggering camera collision lift on small
 *  props. Returns a cleanup function suitable for useEffect. */
export function registerSolidCircles(circles: SolidCircle[]): () => void {
  const id = `solids-${nextId++}`
  if (circles.length > 0) {
    solidGroups.set(id, circles)
    dirty = true
  }
  return () => {
    if (solidGroups.delete(id)) dirty = true
  }
}

export function getStructureColliders(): readonly StructureCollider[] {
  syncCaches()
  return cachedStructures
}

export function getSolidCircles(): readonly SolidCircle[] {
  syncCaches()
  return cachedSolids
}

const resolvedOut = { x: 0, z: 0 }

/** Pushes a horizontal point outside every registered solid circle using
 *  iterative relaxation so the character slides cleanly along walls and corners.
 *  Reuses a single return object to avoid per-frame allocations. */
export function resolveCharacterCollisions(
  x: number,
  z: number,
  playerRadius = 1.05,
): { x: number; z: number } {
  syncCaches()
  let rx = x
  let rz = z
  const solids = cachedSolids
  const len = solids.length

  for (let iter = 0; iter < 3; iter++) {
    let moved = false
    for (let i = 0; i < len; i++) {
      const c = solids[i]
      const minDist = c.radius + playerRadius
      const dx = rx - c.x
      if (dx >= minDist || dx <= -minDist) continue
      const dz = rz - c.z
      if (dz >= minDist || dz <= -minDist) continue
      const distSq = dx * dx + dz * dz
      if (distSq < minDist * minDist) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq)
          const push = (minDist - dist) / dist
          rx += dx * push
          rz += dz * push
        } else {
          rz += minDist
        }
        moved = true
      }
    }
    if (!moved) break
  }

  resolvedOut.x = rx
  resolvedOut.z = rz
  return resolvedOut
}
