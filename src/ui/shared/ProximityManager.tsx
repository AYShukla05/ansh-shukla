import { useFrame } from '@react-three/fiber'
import type { Vector3 } from 'three'
import { useGameStore } from '../../store/useGameStore'

export interface ProximityStop {
  id: string
  position: [number, number, number]
  triggerRadius: number
}

export function ProximityManager({
  stops,
  getPosition,
}: {
  stops: ProximityStop[]
  getPosition: () => Vector3
}) {
  useFrame(() => {
    const position = getPosition()
    let nearest: string | null = null
    let nearestDist = Infinity

    for (const b of stops) {
      const dx = position.x - b.position[0]
      const dz = position.z - b.position[2]
      const dist = Math.hypot(dx, dz)
      if (dist < b.triggerRadius && dist < nearestDist) {
        nearest = b.id
        nearestDist = dist
      }
    }

    const store = useGameStore.getState()
    if (store.nearBuildingId !== nearest) {
      store.setNearBuilding(nearest)
    }
  })

  return null
}
