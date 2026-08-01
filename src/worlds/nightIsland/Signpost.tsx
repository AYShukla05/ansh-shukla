import { useMemo } from 'react'
import * as THREE from 'three'
import { buildings } from './buildings/buildingLayout'
import { DistanceFadeLabel } from './DistanceFadeLabel'

const SIGNPOST_POSITION: [number, number, number] = [-2, 0, -2.3]
const SIGN_SPACING = 0.42
const SIGN_START_Y = 0.5
const POST_HEIGHT = SIGN_START_Y + buildings.length * SIGN_SPACING + 0.5

const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']

function compassArrow(yaw: number) {
  const deg = ((yaw * 180) / Math.PI + 360) % 360
  return COMPASS_ARROWS[Math.round(deg / 45) % 8]
}

// A flat arrow silhouette (shaft + triangular head) rather than a separate
// box+cone: unambiguous which way it points from any camera angle, unlike
// a thin cone whose apex direction is hard to read at a glance.
function useArrowGeometry() {
  return useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-0.12, 0.5)
    shape.lineTo(0.12, 0.5)
    shape.lineTo(0.12, -0.15)
    shape.lineTo(0.28, -0.15)
    shape.lineTo(0, -0.6)
    shape.lineTo(-0.28, -0.15)
    shape.lineTo(-0.12, -0.15)
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false })
  }, [])
}

export function Signpost() {
  const arrowGeometry = useArrowGeometry()

  return (
    <group position={SIGNPOST_POSITION}>
      <mesh position={[0, POST_HEIGHT / 2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, POST_HEIGHT, 6]} />
        <meshStandardMaterial color="#3b4664" flatShading />
      </mesh>

      {buildings.map((building, i) => {
        const dx = building.position[0] - SIGNPOST_POSITION[0]
        const dz = building.position[2] - SIGNPOST_POSITION[2]
        const yaw = Math.atan2(dx, dz)
        const y = SIGN_START_Y + i * SIGN_SPACING

        return (
          <group key={building.id} position={[0, y, 0]} rotation={[0, yaw, 0]}>
            <mesh geometry={arrowGeometry} rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <meshStandardMaterial
                color={building.color}
                emissive={building.color}
                emissiveIntensity={1.4}
                flatShading
              />
            </mesh>
            {/* distanceFactor scales the label with distance the same way
                the arrow mesh itself does — without it, fixed-size screen
                labels stay full-size while perspective shrinks the real gap
                between them, so from any normal driving distance they'd
                collapse into an illegible pile.
                fadeStart/fadeEnd were originally measured from the camera,
                which trails the car by a roughly constant ~5-6 units — so
                parked anywhere within about two building-widths of the
                signpost, the camera was already far enough away that the
                fade barely engaged, and all 5 arrows stayed visible well
                past where the player had actually driven off toward a
                specific building (this was the real source of "5 labels
                stacked together" reports — not the per-building labels,
                which already fade correctly, but this cluster). Measuring
                from the car instead, with a tighter range matching the
                per-building labels, makes it read as "spawn orientation
                aid" that actually fades once you've driven toward a
                destination, not a fixture visible from half the island. */}
            <DistanceFadeLabel
              position={[0, 0.1, 0.15]}
              distanceFactor={6}
              fadeStart={4}
              fadeEnd={8}
              measureFromCar
              className="sign-label"
            >
              <span className="sign-arrow">{compassArrow(yaw)}</span>
              {building.label}
            </DistanceFadeLabel>
          </group>
        )
      })}
    </group>
  )
}
