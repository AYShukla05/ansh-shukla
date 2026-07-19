import { useFrame } from '@react-three/fiber'
import { buildings } from './buildingLayout'
import { carState } from '../carState'
import { useGameStore } from '../../store/useGameStore'

export function ProximityManager() {
  useFrame(() => {
    let nearest: string | null = null
    let nearestDist = Infinity

    for (const b of buildings) {
      const dx = carState.position.x - b.position[0]
      const dz = carState.position.z - b.position[2]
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
