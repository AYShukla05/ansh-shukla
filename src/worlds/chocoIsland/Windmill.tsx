import { useEffect, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import type { Group } from 'three'
import { interactionPulseState } from './navigation'
import { playHopSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'
import { getAmbientLandmark } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { candy, cookieMaterialProps, waffleMaterialProps, candyStripeMaterialProps, candyShellMaterialProps, frostyMaterialProps } from './materials/candyPalette'
import { Cherry, GumdropRow, IcingDripTrim } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Candy Windmill — ambient decor. A waffle-cone roof, wafer sail blades
// slowly turning, candy-cane trim. Not a section container.

const A = getAmbientLandmark('windmill')!
const [CX, CZ] = A.position
const GROUND = getTerrainHeight(CX, CZ)

const TOWER_H = 16
const TOP_R = 3.2
const BOT_R = 5

export function Windmill() {
  const sailRef = useRef<Group>(null)
  const gustMultRef = useRef(1)
  useFrame((_, delta) => {
    const target = performance.now() < interactionPulseState.windmillGustUntil ? 3.8 : 1
    gustMultRef.current += (target - gustMultRef.current) * Math.min(1, delta * 3.5)
    if (sailRef.current) sailRef.current.rotation.z += delta * 0.5 * gustMultRef.current
  })

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, 9, { solidRadius: 5.8 })
    return () => {
      unregisterStructureCollider(id)
      document.body.style.cursor = ''
    }
  }, [])

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.windmillGustUntil = performance.now() + 4000
    playHopSound()
    useChocoStore.getState().showToast('Sweet tailwind! Windmill spinning fast')
  }

  return (
    <group
      position={[CX, GROUND, CZ]}
      rotation={[0, -0.6, 0]}
      onClick={handleClick}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <mesh position={[0, -0.6, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[BOT_R + 1.5, BOT_R + 3, 3, 32]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      {/* tapered tower */}
      <mesh position={[0, TOWER_H / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[TOP_R, BOT_R, TOWER_H, 28]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 8)} />
      </mesh>
      {/* candy-cane string courses */}
      {[0.28, 0.62].map((f) => (
        <mesh key={f} position={[0, TOWER_H * f, 0]} castShadow>
          <torusGeometry args={[BOT_R - (BOT_R - TOP_R) * f + 0.2, 0.35, 10, 28]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
      ))}
      {/* windows */}
      {circleRimPoints(1, 4).map(([cx, cz], i) => (
        <mesh key={i} position={[cx * (TOP_R + 1.4) + cx * (BOT_R - TOP_R) * 0.2, TOWER_H * 0.5, cz * (TOP_R + 1.4)]}>
          <sphereGeometry args={[0.9, 14, 12]} />
          <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1} roughness={0.4} />
        </mesh>
      ))}
      {/* waffle-cone roof */}
      <mesh position={[0, TOWER_H + 3, 0]} castShadow>
        <coneGeometry args={[TOP_R + 1.4, 8, 24]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.caramel)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(TOP_R + 1.3, 20)} y={TOWER_H + 0.4} beadRadius={0.34} droop={0.7} />
      <Cherry radius={0.6} position={[0, TOWER_H + 7.6, 0]} />

      {/* sail hub + 4 wafer blades */}
      <group ref={sailRef} position={[0, TOWER_H * 0.62, TOP_R + (BOT_R - TOP_R) * 0.38 + 1]}>
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.7, 0.7, 1.4, 12]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
        </mesh>
        {Array.from({ length: 4 }, (_, i) => (
          <group key={i} rotation={[0, 0, (i / 4) * Math.PI * 2]}>
            <mesh position={[0, 6, 0.2]} castShadow>
              <boxGeometry args={[1.8, 11, 0.4]} />
              <meshStandardMaterial {...waffleMaterialProps(candy.vanillaDeep)} />
            </mesh>
            <mesh position={[1.4, 6, 0.4]} castShadow>
              <boxGeometry args={[0.8, 11, 0.3]} />
              <meshStandardMaterial {...frostyMaterialProps([candy.candyTeal, candy.strawberryDeep, candy.candyYellow, candy.candyPurple][i])} />
            </mesh>
          </group>
        ))}
      </group>
      {/* entry porch steps + arched chocolate door on the front (+Z) */}
      <group position={[0, 0.85, BOT_R - 0.15]}>
        <mesh position={[0, -0.35, 1.1]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.5, 1.8]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
        </mesh>
        <mesh position={[0, 1.15, 0.2]} castShadow>
          <boxGeometry args={[1.8, 2.3, 0.45]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
        </mesh>
        <mesh position={[0, 2.3, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.9, 0.9, 0.45, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
        </mesh>
        <mesh position={[0.45, 1.1, 0.48]}>
          <sphereGeometry args={[0.14, 10, 8]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
        </mesh>
      </group>
      {/* scalloped icing balcony rail around the lower ring */}
      <IcingDripTrim points={circleRimPoints(BOT_R - (BOT_R - TOP_R) * 0.28 + 0.45, 22)} y={TOWER_H * 0.28 + 0.25} beadRadius={0.2} droop={0.18} />
      <GumdropRow points={circleRimPoints(BOT_R + 0.6, 10)} y={0.6} radius={0.4} />
    </group>
  )
}
