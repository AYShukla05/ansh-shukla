import { Html } from '@react-three/drei'
import { useGameStore } from '../../store/useGameStore'
import { buildings } from './buildingLayout'

export function ProximityPrompt() {
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const openPanel = useGameStore((s) => s.openPanel)
  const building = buildings.find((b) => b.id === nearBuildingId)
  if (!building || openSectionId) return null

  const [x, , z] = building.position

  return (
    <Html position={[x, building.height + 1.6, z]} center>
      <button
        type="button"
        className="enter-prompt"
        onClick={() => openPanel(building.id)}
      >
        <span>{building.label}</span>
        <strong>ENTER ↵</strong>
      </button>
    </Html>
  )
}
