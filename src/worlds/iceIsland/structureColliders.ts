export interface StructureCollider {
  id: string
  x: number
  z: number
  radius: number
}

const colliders = new Map<string, StructureCollider>()
let nextId = 0

export function registerStructureCollider(x: number, z: number, radius: number): string {
  const id = `ice-collider-${nextId++}`
  colliders.set(id, { id, x, z, radius })
  return id
}

export function unregisterStructureCollider(id: string): void {
  colliders.delete(id)
}

export function getStructureColliders(): StructureCollider[] {
  return Array.from(colliders.values())
}
