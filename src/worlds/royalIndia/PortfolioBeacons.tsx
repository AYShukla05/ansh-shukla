import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
  type Sprite,
  type SpriteMaterial,
} from 'three'
import { useGameStore } from '../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro } from './cameraMode'
import { districts, type RoyalDistrict } from './districtLayout'
import { elephantState, moveElephantToLandmark } from './elephantState'
import { useRoyalStore } from './royalStore'
import { getTerrainHeight } from './terrainHeight'
import { stopRoyalTour } from './tour'

/** Approximate pinnacle heights above terrain so each hovering Portfolio Crest clears its temple spire cleanly. */
const CREST_HEIGHTS: Record<RoyalDistrict['id'], number> = {
  about: 30, // Brihadeeswarar Vimana
  skills: 19, // Jantar Mantar
  project: 22, // Hawa Mahal
  experience: 22, // Konark Sun Temple
  education: 23, // Kailasa Temple
  contact: 26, // Meenakshi Gopuram
}

function makePortfolioBadgeTexture(sectionLabel: string, accent: string, visited: boolean): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Sleek dark-navy rounded crest card with gold border
    const x = 14
    const y = 14
    const w = 484
    const h = 100
    const r = 24
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
    ctx.fillStyle = visited ? 'rgba(10, 38, 34, 0.92)' : 'rgba(16, 23, 42, 0.92)'
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = visited ? '#34d399' : '#f4c75c'
    ctx.stroke()

    // Small glowing accent diamond on left
    ctx.fillStyle = visited ? '#34d399' : accent
    ctx.beginPath()
    ctx.moveTo(54, 48)
    ctx.lineTo(68, 64)
    ctx.lineTo(54, 80)
    ctx.lineTo(40, 64)
    ctx.closePath()
    ctx.fill()

    // Crisp eyebrow tag
    ctx.font = '700 22px system-ui, -apple-system, sans-serif'
    ctx.fillStyle = visited ? '#6ee7b7' : '#fbbf24'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(visited ? 'PORTFOLIO · VISITED ✓' : 'PORTFOLIO CHAPTER · CLICK', 86, 44)

    // Bold section name
    ctx.font = '800 38px Georgia, serif'
    ctx.fillStyle = '#fff8eb'
    ctx.fillText(sectionLabel.toUpperCase(), 86, 82)
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function SinglePortfolioBeacon({ district, visited }: { district: RoyalDistrict; visited: boolean }) {
  const diamondRef = useRef<Group>(null)
  const ringRef = useRef<Mesh>(null)
  const spriteRef = useRef<Sprite>(null)
  const spriteMatRef = useRef<SpriteMaterial>(null)
  const groupRef = useRef<Group>(null)

  const groundY = useMemo(
    () => Math.max(0.05, getTerrainHeight(district.position[0], district.position[1])),
    [district.position],
  )
  const crestY = CREST_HEIGHTS[district.id]
  const groundRingR = Math.max(10.5, district.triggerRadius * 0.54)
  const primaryColor = visited ? '#34d399' : '#f4c75c'

  const badgeTex = useMemo(
    () => makePortfolioBadgeTexture(district.label, district.accentColor, visited),
    [district.label, district.accentColor, visited],
  )
  useEffect(() => () => badgeTex.dispose(), [badgeTex])

  const onBeaconClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    stopRoyalTour(false)
    cancelArrivalIntro()
    const st = useRoyalStore.getState()
    st.setReelActive(false)
    st.setFollowTrain(false)
    st.setActiveVista(null)
    moveElephantToLandmark(district.position[0], district.position[1], district.facingYaw, district.approachDist)
    cameraModeState.snapPending = true
  }

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    const distToRider = Math.hypot(
      elephantState.position.x - district.position[0],
      elephantState.position.z - district.position[1],
    )
    const distToCam = Math.hypot(
      camera.position.x - district.position[0],
      camera.position.z - district.position[1],
    )

    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 1.15
      diamondRef.current.position.y = crestY + 1.85 + Math.sin(t * 1.8 + district.position[0]) * 0.45
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 2.2) * (distToRider < district.triggerRadius * 1.4 ? 0.045 : 0.018)
      ringRef.current.scale.set(pulse, pulse, 1)
    }
    // Distance-aware fade & scaling so far beacons stay subtle and never crowd behind the arrival Torana
    if (spriteRef.current && spriteMatRef.current) {
      const nearFactor = Math.max(0, Math.min(1, 1 - (distToCam - 42) / 145))
      const sc = 0.68 + nearFactor * 0.36
      spriteRef.current.scale.set(12.8 * sc, 3.2 * sc, 1)
      spriteMatRef.current.opacity = 0.38 + nearFactor * 0.62
    }
  })

  return (
    <group
      ref={groupRef}
      position={[district.position[0], groundY, district.position[1]]}
      name={`portfolio-beacon-${district.id}`}
    >
      {/* Subtle inlaid golden compass ring on ground marking this as a Portfolio Chapter monument */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]} onClick={onBeaconClick}>
        <ringGeometry args={[groundRingR - 0.52, groundRingR, 48]} />
        <meshBasicMaterial
          color={primaryColor}
          transparent
          opacity={visited ? 0.42 : 0.68}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {!visited && district.id === 'about' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.11, 0]}>
          <ringGeometry args={[groundRingR + 0.6, groundRingR + 2.4, 48]} />
          <meshBasicMaterial
            color="#fde68a"
            transparent
            opacity={0.22}
            blending={AdditiveBlending}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Delicate slim translucent sky beam visible across India so the 6 portfolio stops stand out immediately */}
      <mesh position={[0, crestY * 0.68, 0]}>
        <cylinderGeometry args={[0.32, 1.35, crestY * 1.36, 12, 1, true]} />
        <meshBasicMaterial
          color={primaryColor}
          transparent
          opacity={visited ? 0.045 : district.id === 'about' ? 0.12 : 0.085}
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>

      {/* Clickable floating rotating golden (or emerald-visited) diamond finial with high-contrast amber-crimson halo */}
      <group ref={diamondRef} position={[0, crestY + 1.85, 0]} onClick={onBeaconClick}>
        {/* Deep amber-crimson horizontal contrast halo separating gold from sunlit stone */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.95, 0]}>
          <ringGeometry args={[0.9, 2.25, 28]} />
          <meshBasicMaterial
            color={visited ? '#0f766e' : '#9f1239'}
            transparent
            opacity={0.42}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Slim dark-bronze equatorial frame ring for silhouette crispness */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.65, 0.09, 6, 20]} />
          <meshStandardMaterial color={visited ? '#064e3b' : '#7c2d12'} metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh>
          <octahedronGeometry args={[1.38, 0]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={visited ? '#10b981' : '#d97706'}
            emissiveIntensity={visited ? 1.15 : 1.45}
            metalness={0.78}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Distance-aware clickable billboarded crest badge */}
      <sprite
        ref={spriteRef}
        position={[0, crestY + 5.2, 0]}
        scale={[12.8, 3.2, 1]}
        onClick={onBeaconClick}
      >
        <spriteMaterial
          ref={spriteMatRef}
          map={badgeTex}
          transparent
          opacity={0.95}
          depthTest={false}
          depthWrite={false}
        />
      </sprite>
    </group>
  )
}

/** Architectural golden beacons identifying the 6 interactive Portfolio Chapter monuments across India. */
export function PortfolioBeacons() {
  const visitedIds = useGameStore((s) => s.visitedSectionIds)
  return (
    <group name="portfolio-chapter-beacons">
      {districts.map((d) => (
        <SinglePortfolioBeacon key={d.id} district={d} visited={visitedIds.includes(d.id)} />
      ))}
    </group>
  )
}
