export interface StructureCollider {
  id: string
  x: number
  z: number
  radius: number
}

// Module-level registry, not React state — CameraRig reads this every
// frame via useFrame, so it needs a plain synchronous array rather than
// something that triggers a re-render on every landmark mount/unmount.
const colliders = new Map<string, StructureCollider>()
let nextId = 0

/** Call once from a landmark's own useEffect on mount; call the returned
 * unregister function on cleanup. Returns a stable id so a repeated call
 * (e.g. React StrictMode's double-invoke) doesn't leak duplicate entries. */
export function registerStructureCollider(x: number, z: number, radius: number): string {
  const id = `collider-${nextId++}`
  colliders.set(id, { id, x, z, radius })
  return id
}

export function unregisterStructureCollider(id: string): void {
  colliders.delete(id)
}

export function getStructureColliders(): StructureCollider[] {
  return Array.from(colliders.values())
}
