import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { allWalkwaySpans, districts, goldenCranes, projectPavilions } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { MOOD_PALETTES, orig } from './palette'
import { SUMMIT_POS, WATER_LEVEL } from './islandConfig'
import { computeUnfoldTarget, seededHash, subUnfold } from './unfoldMath'
import { travelerState } from './travelerState'
import { useOrigamiStore } from './origamiStore'
import { playPaperFoldSound } from './origamiAudio'
import type { WashiTextureSet } from './origamiTextures'
import type { BridgeDeckBox } from './riverPath'

/** Signature layered Japanese flared pagoda roof with corner fold ridges, dark bracket eaves & hanging fūrin bells! */
export function FlaredRoof({
  width,
  height,
  color,
  sides = 4,
  trimColor = orig.yakisugi,
  withFinial = false,
}: {
  width: number
  height: number
  color: string
  sides?: number
  trimColor?: string
  withFinial?: boolean
}) {
  const cornerCount = sides === 4 ? 4 : sides
  const cornerOffset = sides === 4 ? Math.PI / 4 : 0
  return (
    <group>
      {/* Wide lower skirt eaves */}
      <mesh position={[0, height * 0.25, 0]} rotation={[0, cornerOffset, 0]} castShadow>
        <coneGeometry args={[width * 1.12, height * 0.62, sides]} />
        <meshStandardMaterial color={color} roughness={0.58} flatShading />
      </mesh>
      {/* Stepped upper curved cap */}
      <mesh position={[0, height * 0.64, 0]} rotation={[0, cornerOffset, 0]} castShadow>
        <coneGeometry args={[width * 0.72, height * 0.72, sides]} />
        <meshStandardMaterial color={color} roughness={0.54} flatShading />
      </mesh>
      {/* Deep dark lacquered eave fascia + wooden soffit bracket block */}
      <mesh position={[0, -0.06, 0]} rotation={[0, cornerOffset, 0]} castShadow>
        <cylinderGeometry args={[width * 0.78, width * 0.88, 0.28, sides]} />
        <meshStandardMaterial color={trimColor} roughness={0.68} flatShading />
      </mesh>
      <mesh position={[0, -0.24, 0]} rotation={[0, cornerOffset, 0]} castShadow>
        <cylinderGeometry args={[width * 0.62, width * 0.56, 0.22, sides]} />
        <meshStandardMaterial color={orig.cedar} roughness={0.78} flatShading />
      </mesh>
      {/* Crisp origami hip-fold ridges, upturned corner finials & hanging wind bells */}
      {Array.from({ length: cornerCount }, (_, i) => {
        const a = (i / cornerCount) * Math.PI * 2 + cornerOffset
        const rx = Math.sin(a) * width * 0.96
        const rz = Math.cos(a) * width * 0.96
        const mx = Math.sin(a) * width * 0.48
        const mz = Math.cos(a) * width * 0.48
        return (
          <group key={i}>
            {/* Folded ridge spine descending to each roof tip */}
            <mesh
              position={[mx, height * 0.48, mz]}
              rotation={[Math.cos(a) * 0.58, a, -Math.sin(a) * 0.0]}
              castShadow
            >
              <boxGeometry args={[0.14, 0.14, width * 1.1]} />
              <meshStandardMaterial color={orig.yakisugi} roughness={0.52} flatShading />
            </mesh>
            {/* Gold upturned corner ornament */}
            <mesh position={[rx, 0.16, rz]} castShadow>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color={orig.goldBright} metalness={0.72} roughness={0.26} flatShading />
            </mesh>
            {/* Tiny hanging gold fūrin bell */}
            <mesh position={[rx * 0.94, -0.34, rz * 0.94]}>
              <coneGeometry args={[0.13, 0.34, 4]} />
              <meshStandardMaterial color={orig.gold} metalness={0.72} roughness={0.3} flatShading />
            </mesh>
          </group>
        )
      })}
      {withFinial && (
        <group position={[0, height * 1.02, 0]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.08, 0.24, 1.48, 6]} />
            <meshStandardMaterial color={orig.goldBright} metalness={0.78} roughness={0.24} flatShading />
          </mesh>
          <mesh position={[0, 1.32, 0]}>
            <octahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color={orig.goldBright} metalness={0.85} roughness={0.2} flatShading />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** Crisp folded Origami Kitsune (guardian fox) sculpture with vermilion ears, bib & curled tail! */
export function OrigamiKitsune({
  position,
  rotationY = 0,
  scale = 1,
}: {
  position: [number, number, number]
  rotationY?: number
  scale?: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Stone plinth */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.48, 1.65]} />
        <meshStandardMaterial color={orig.cliffDark} roughness={0.86} flatShading />
      </mesh>
      {/* Seated folded ivory fox torso */}
      <mesh position={[0, 1.02, -0.05]} rotation={[-0.18, 0, 0]} castShadow>
        <coneGeometry args={[0.52, 1.32, 4]} />
        <meshStandardMaterial color={orig.washiIvory} roughness={0.58} flatShading />
      </mesh>
      {/* Vermilion shrine bib (yodarekake) */}
      <mesh position={[0, 1.18, 0.32]} rotation={[0.45, 0, 0]} castShadow>
        <coneGeometry args={[0.26, 0.46, 3]} />
        <meshStandardMaterial color={orig.vermilion} roughness={0.54} flatShading />
      </mesh>
      {/* Folded geometric fox head & pointed snout */}
      <mesh position={[0, 1.68, 0.16]} rotation={[Math.PI / 2, 0, 0]} scale={[0.85, 1.18, 0.72]} castShadow>
        <octahedronGeometry args={[0.44, 0]} />
        <meshStandardMaterial color={orig.washiIvory} roughness={0.55} flatShading />
      </mesh>
      {/* Vermilion-tipped folded ears */}
      {[-0.26, 0.26].map((ex) => (
        <mesh key={ex} position={[ex, 2.08, 0.04]} rotation={[-0.15, 0, ex > 0 ? -0.25 : 0.25]} castShadow>
          <coneGeometry args={[0.14, 0.54, 3]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.55} flatShading />
        </mesh>
      ))}
      {/* Sweeping origami curled tail */}
      <mesh position={[0, 1.25, -0.62]} rotation={[0.55, 0, 0]} scale={[0.55, 1.25, 0.55]} castShadow>
        <octahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial color={orig.washiCream} roughness={0.6} flatShading />
      </mesh>
    </group>
  )
}

/** Swaying catenary garland of warm glowing paper chochin lanterns with soft additive halos! */
export function LanternGarland({
  from,
  to,
  count = 6,
  sag = 1.6,
}: {
  from: [number, number, number]
  to: [number, number, number]
  count?: number
  sag?: number
}) {
  const matRef = useRef<MeshStandardMaterial>(null)
  const haloRef = useRef<MeshBasicMaterial>(null)
  const groupRef = useRef<Group>(null)

  const bulbs = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count
      const x = MathUtils.lerp(from[0], to[0], t)
      const z = MathUtils.lerp(from[2], to[2], t)
      const yBase = MathUtils.lerp(from[1], to[1], t)
      const y = yBase - Math.sin(t * Math.PI) * sag
      return { x, y, z, red: i % 2 === 0 }
    })
  }, [from, to, count, sag])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useOrigamiStore.getState().mood
    if (matRef.current) {
      const g = Math.max(0.85, MOOD_PALETTES[mood].lanternGlow * 0.9)
      matRef.current.emissiveIntensity = MathUtils.damp(matRef.current.emissiveIntensity, g, 4, dt)
    }
    if (haloRef.current) {
      const targetOp = mood === 'dusk' ? 0.34 : mood === 'golden' ? 0.22 : 0.08
      haloRef.current.opacity = MathUtils.damp(haloRef.current.opacity, targetOp, 3.5, dt)
    }
    if (groupRef.current) {
      groupRef.current.children.forEach((b, i) => {
        b.rotation.z = Math.sin(clock.elapsedTime * 1.4 + i * 0.9) * 0.08
      })
    }
  })

  return (
    <group ref={groupRef}>
      {bulbs.map((b, i) => (
        <group key={i} position={[b.x, b.y, b.z]}>
          <mesh>
            <cylinderGeometry args={[0.3, 0.28, 0.62, 6]} />
            <meshStandardMaterial
              ref={i === 0 ? matRef : undefined}
              color={b.red ? '#ff9f70' : '#ffe399'}
              emissive={b.red ? '#ff6933' : '#ffad3b'}
              emissiveIntensity={1.8}
              roughness={0.42}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.92, 8, 6]} />
            <meshBasicMaterial
              ref={i === 0 ? haloRef : undefined}
              color={b.red ? '#ff8547' : '#ffbe55'}
              transparent
              opacity={0.14}
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.08, 6]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.34, 0]}>
            <cylinderGeometry args={[0.24, 0.18, 0.08, 6]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Composite lacquered vermilion & gold Torii Gate grounded cleanly at (x, y, z). */
export function OrigamiTorii({
  position,
  rotationY = 0,
  scale = 1,
}: {
  position: [number, number, number]
  rotationY?: number
  scale?: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {[-3.0, 3.0].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.52, 0.68, 1.0, 6]} />
            <meshStandardMaterial color={orig.cliffDark} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 4.1, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.38, 0.44, 7.2, 6]} />
            <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 6.2, 0]} castShadow>
        <boxGeometry args={[8.8, 0.52, 0.56]} />
        <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
      </mesh>
      <mesh position={[0, 7.8, 0]} castShadow>
        <boxGeometry args={[10.4, 0.68, 0.88]} />
        <meshStandardMaterial color={orig.vermilionDark} roughness={0.5} flatShading />
      </mesh>
      <mesh position={[0, 8.2, 0]} scale={[1.06, 0.25, 1.05]} castShadow>
        <boxGeometry args={[10.4, 0.68, 0.94]} />
        <meshStandardMaterial color={orig.yakisugi} roughness={0.62} flatShading />
      </mesh>
      {[-5.35, 5.35].map((x) => (
        <mesh key={x} position={[x, 8.1, 0]} rotation={[0, 0, x > 0 ? 0.36 : -0.36]} castShadow>
          <boxGeometry args={[1.45, 0.56, 0.9]} />
          <meshStandardMaterial color={orig.vermilionDark} roughness={0.52} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 7.0, 0.14]} castShadow>
        <boxGeometry args={[1.2, 1.42, 0.2]} />
        <meshStandardMaterial color={orig.yakisugi} roughness={0.6} flatShading />
      </mesh>
      <mesh position={[0, 7.0, 0.26]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial color={orig.goldBright} metalness={0.72} roughness={0.28} flatShading />
      </mesh>
    </group>
  )
}

/** Real-time unfolding boardwalks, zigzag Yatsuhashi spans & tiered switchback bridges! */
function UnfoldingWalkwaySpan({
  spec,
  textures,
}: {
  spec: BridgeDeckBox
  textures: WashiTextureSet
}) {
  const plankRefs = useRef<(Group | null)[]>([])
  const unfoldRef = useRef(0.95)
  const playedOpenRef = useRef(false)

  const dx = spec.x1 - spec.x0
  const dz = spec.z1 - spec.z0
  const spanLen = Math.hypot(dx, dz)
  const cx = (spec.x0 + spec.x1) * 0.5
  const cz = (spec.z0 + spec.z1) * 0.5
  const yaw = Math.atan2(dx, dz)
  const plankCount = Math.max(6, Math.min(18, Math.round(spanLen / 2.85)))
  const isRedBridge =
    spec.id === 'taiko-west' ||
    spec.id === 'switchback-1' ||
    spec.id === 'switchback-2' ||
    spec.id === 'stair-skills-exp'

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const dist = Math.hypot(travelerState.x - cx, travelerState.z - cz)
    const override = useOrigamiStore.getState().unfoldAllOverride
    const target = computeUnfoldTarget(dist, 28, 78, override, 0.84)
    const prev = unfoldRef.current
    unfoldRef.current = MathUtils.damp(prev, target, 4.6, dt)

    if (prev < 0.9 && unfoldRef.current >= 0.9 && !playedOpenRef.current) {
      playedOpenRef.current = true
      playPaperFoldSound(0.95)
    } else if (unfoldRef.current < 0.86) {
      playedOpenRef.current = false
    }

    const u = unfoldRef.current
    for (let i = 0; i < plankCount; i++) {
      const grp = plankRefs.current[i]
      if (!grp) continue
      const t = plankCount <= 1 ? 0.5 : i / (plankCount - 1)
      const localU = subUnfold(u, t * 0.08, 0.82 + t * 0.18)
      const zLocal = (t - 0.5) * spanLen
      const yDeck = spec.y0 + (spec.y1 - spec.y0) * t + Math.sin(t * Math.PI) * spec.archHeight
      // Crisp pleated accordion origami fold settling flat as you approach!
      grp.position.set(0, yDeck - 0.16 - (1 - localU) * 0.25, zLocal)
      grp.rotation.x = (1 - localU) * (i % 2 === 0 ? 0.22 : -0.22)
    }
  })

  return (
    <group position={[cx, 0, cz]} rotation={[0, yaw, 0]}>
      {/* Grounded dark cedar support pilings into lagoon bed */}
      {Array.from({ length: Math.max(2, Math.floor(plankCount / 2)) }, (_, pi) => {
        const t = (pi + 0.5) / Math.max(2, Math.floor(plankCount / 2))
        const zLocal = (t - 0.5) * spanLen
        const yDeck = spec.y0 + (spec.y1 - spec.y0) * t + Math.sin(t * Math.PI) * spec.archHeight
        const postH = Math.max(1.2, yDeck - WATER_LEVEL + 2.5)
        return [-spec.halfWidth + 0.35, spec.halfWidth - 0.35].map((xp) => (
          <mesh key={`${pi}-${xp}`} position={[xp, yDeck - postH * 0.5 - 0.2, zLocal]} castShadow>
            <cylinderGeometry args={[0.24, 0.28, postH, 5]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.82} flatShading />
          </mesh>
        ))
      })}

      {/* Unfolding cedar/lacquer boardwalk planks */}
      {Array.from({ length: plankCount }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            plankRefs.current[i] = el
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[spec.halfWidth * 2, 0.34, (spanLen / plankCount) * 1.18]} />
            <meshStandardMaterial
              color={isRedBridge ? (i % 2 === 0 ? orig.cedarLight : orig.hinoki) : i % 2 === 0 ? orig.cedarPath : orig.cedarLight}
              map={textures.washiAlbedo}
              roughness={0.8}
              flatShading
            />
          </mesh>
          {/* Low crisp lacquered rails */}
          {[-spec.halfWidth + 0.16, spec.halfWidth - 0.16].map((rx) => (
            <group key={rx}>
              <mesh position={[rx, 0.72, 0]} castShadow>
                <boxGeometry args={[0.24, 0.26, (spanLen / plankCount) * 1.04]} />
                <meshStandardMaterial color={isRedBridge ? orig.vermilion : orig.yakisugi} roughness={0.58} flatShading />
              </mesh>
              {i % 2 === 0 && (
                <group position={[rx, 0.45, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.28, 0.9, 0.28]} />
                    <meshStandardMaterial color={isRedBridge ? orig.vermilionDark : orig.yakisugi} roughness={0.62} flatShading />
                  </mesh>
                  <mesh position={[0, 0.52, 0]}>
                    <octahedronGeometry args={[0.2, 0]} />
                    <meshStandardMaterial color={orig.goldBright} metalness={0.62} roughness={0.3} flatShading />
                  </mesh>
                </group>
              )}
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

export function UnfoldingBridges({ textures }: { textures: WashiTextureSet }) {
  const midY = getTerrainHeight(5.5, -6.5)
  const lowerY = getTerrainHeight(-18, -26)
  return (
    <group>
      {allWalkwaySpans.map((span) => (
        <UnfoldingWalkwaySpan key={span.id} spec={span} textures={textures} />
      ))}

      {/* Mid-Canyon Waterfall Viewing Terrace Torii, Lanterns & Guardian Fox! */}
      <group position={[5.5, midY - 0.2, -6.5]}>
        <OrigamiTorii position={[0, 0, -1.8]} rotationY={Math.atan2(-16, -20)} scale={0.82} />
        <OrigamiLantern position={[-3.8, 0, 2.2]} scale={0.88} />
        <OrigamiLantern position={[3.8, 0, 2.2]} scale={0.88} />
        <OrigamiKitsune position={[3.4, 0, -0.4]} rotationY={-0.65} scale={0.82} />
      </group>

      {/* Lower Pagoda Gate Landing Torii */}
      <group position={[-18, lowerY - 0.2, -26]}>
        <OrigamiTorii position={[0, 0, 0]} rotationY={Math.atan2(14, -10)} scale={0.78} />
      </group>

      {/* Signature Senbon Torii tunnel ascending the NW Skills Cliff */}
      {[0, 1, 2, 3].map((i) => {
        const t = i / 3
        const x = MathUtils.lerp(-35, -29, t)
        const z = MathUtils.lerp(-14, -25, t)
        const y = Math.max(getTerrainHeight(x, z), 7.8 + t * 2.5)
        return (
          <OrigamiTorii
            key={i}
            position={[x, y - 0.3, z]}
            rotationY={Math.atan2(6, -11)}
            scale={0.76}
          />
        )
      })}
    </group>
  )
}

/** Traditional stone-and-paper Toro lantern with soft warm halo bloom! */
export function OrigamiLantern({
  position,
  scale = 1,
}: {
  position: [number, number, number]
  scale?: number
}) {
  const bulbMatRef = useRef<MeshStandardMaterial>(null)
  const haloMatRef = useRef<MeshBasicMaterial>(null)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useOrigamiStore.getState().mood
    const p = MOOD_PALETTES[mood]
    if (bulbMatRef.current) {
      bulbMatRef.current.emissiveIntensity = MathUtils.damp(
        bulbMatRef.current.emissiveIntensity,
        p.lanternGlow,
        3.5,
        dt,
      )
    }
    if (haloMatRef.current) {
      const targetOp = mood === 'dusk' ? 0.38 : mood === 'golden' ? 0.24 : 0.08
      haloMatRef.current.opacity = MathUtils.damp(haloMatRef.current.opacity, targetOp, 3.5, dt)
    }
  })

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.68, 0.56, 6]} />
        <meshStandardMaterial color={orig.cliffDark} roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.28, 1.15, 6]} />
        <meshStandardMaterial color={orig.cliffMid} roughness={0.84} flatShading />
      </mesh>
      <mesh position={[0, 2.02, 0]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial
          ref={bulbMatRef}
          color="#ffe9b3"
          emissive="#ff9f3c"
          emissiveIntensity={0.95}
          roughness={0.35}
          flatShading
        />
      </mesh>
      <mesh position={[0, 2.02, 0]}>
        <sphereGeometry args={[1.38, 8, 6]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#ffaa3d"
          transparent
          opacity={0.12}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      <mesh position={[0, 2.6, 0]} castShadow>
        <coneGeometry args={[0.96, 0.58, 6]} />
        <meshStandardMaterial color={orig.cliffDark} roughness={0.85} flatShading />
      </mesh>
    </group>
  )
}

/** Rich autumn-and-jade grove of Crimson Maples, Deep Pines, Vibrant Sakura, Bamboo, and sea-stack pines! */
export function OrigamiGroveFoliage() {
  const trees = useMemo(() => {
    const list: Array<{
      x: number
      y: number
      z: number
      scale: number
      rot: number
      type: 'maple' | 'pine' | 'sakura' | 'bamboo'
    }> = []

    for (let i = 0; i < 168; i++) {
      const x = (seededHash(i * 19 + 1) - 0.5) * 164
      const z = (seededHash(i * 19 + 2) - 0.5) * 136
      const y = getTerrainHeight(x, z)
      if (y < WATER_LEVEL + 0.8) continue
      const slopeDiff = Math.max(
        Math.abs(getTerrainHeight(x + 2.2, z) - y),
        Math.abs(getTerrainHeight(x - 2.2, z) - y),
        Math.abs(getTerrainHeight(x, z + 2.2) - y),
        Math.abs(getTerrainHeight(x, z - 2.2) - y),
      )
      if (slopeDiff > 1.7) continue
      if (districts.some((d) => Math.hypot(x - d.position[0], z - d.position[1]) < 12.5)) continue
      if (projectPavilions.some((p) => Math.hypot(x - p.position[0], z - p.position[1]) < 11)) continue
      if (Math.hypot(x - -36, z - 44) < 16.5) continue
      if (Math.hypot(x - 5.5, z - -6.5) < 8.5) continue
      if (Math.hypot(x - -18, z - -26) < 8.0) continue
      if (Math.hypot(x - SUMMIT_POS[0], z - SUMMIT_POS[1]) < 10.5) continue
      if (
        allWalkwaySpans.some((s) => {
          const dx = s.x1 - s.x0
          const dz = s.z1 - s.z0
          const lenSq = dx * dx + dz * dz
          const t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (z - s.z0) * dz) / Math.max(0.01, lenSq)))
          return Math.hypot(x - (s.x0 + dx * t), z - (s.z0 + dz * t)) < s.halfWidth + 3.4
        })
      ) {
        continue
      }

      const roll = i % 10
      const type =
        x < -16 && z < -18 && roll < 6
          ? 'bamboo'
          : roll < 3
            ? 'maple'
            : roll < 6
              ? 'pine'
              : roll < 8
                ? 'sakura'
                : 'bamboo'

      list.push({
        x,
        y,
        z,
        scale: 0.85 + seededHash(i * 19 + 7) * 0.82,
        rot: seededHash(i * 19 + 9) * Math.PI * 2,
        type,
      })
    }
    return list
  }, [])

  // Perched bonsai pines & warm beacon lanterns atop the new East & South lagoon sea-stacks
  const seaStackDecor = useMemo(
    () => [
      { x: 58, z: 36, s: 1.25 },
      { x: 68, z: -4, s: 1.35 },
      { x: 38, z: 62, s: 1.18 },
      { x: -8, z: 62, s: 1.12 },
      { x: -60, z: 32, s: 1.2 },
    ],
    [],
  )

  const lanternSpots: Array<[number, number, number]> = [
    [-33, Math.max(WATER_LEVEL, getTerrainHeight(-33, 39)), 39],
    [-40, Math.max(WATER_LEVEL, getTerrainHeight(-40, 39)), 39],
    [-14.5, Math.max(WATER_LEVEL, getTerrainHeight(-14.5, 25)), 25],
    [-9.5, Math.max(WATER_LEVEL, getTerrainHeight(-9.5, 22)), 22],
    [13, Math.max(WATER_LEVEL, getTerrainHeight(13, 38)), 38],
    [25, Math.max(WATER_LEVEL, getTerrainHeight(25, 39)), 39],
  ]

  return (
    <group>
      {trees.map((tr, idx) => (
        <group key={idx} position={[tr.x, tr.y - 0.55, tr.z]} rotation={[0, tr.rot, 0]} scale={tr.scale}>
          {tr.type === 'bamboo' ? (
            <>
              {[
                [0, 0, 7.2],
                [0.65, 0.35, 5.8],
                [-0.58, 0.4, 6.4],
                [0.25, -0.62, 5.2],
              ].map(([bx, bz, bh], bi) => (
                <group key={bi} position={[bx, 0, bz]}>
                  <mesh position={[0, bh * 0.5, 0]} castShadow>
                    <cylinderGeometry args={[0.14, 0.18, bh, 5]} />
                    <meshStandardMaterial color={bi % 2 === 0 ? orig.bambooGreen : orig.bambooBright} roughness={0.68} flatShading />
                  </mesh>
                  <mesh position={[0, bh * 0.92, 0]} scale={[1.8, 0.45, 1.8]}>
                    <octahedronGeometry args={[0.75, 0]} />
                    <meshStandardMaterial color={orig.pineLight} roughness={0.74} flatShading />
                  </mesh>
                </group>
              ))}
            </>
          ) : (
            <>
              <mesh position={[0, 2.0, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.52, 4.1, 5]} />
                <meshStandardMaterial color={orig.yakisugi} roughness={0.85} flatShading />
              </mesh>
              {tr.type === 'maple' ? (
                <>
                  <mesh position={[0, 4.4, 0]} scale={[1.38, 0.78, 1.38]} castShadow>
                    <dodecahedronGeometry args={[2.05, 0]} />
                    <meshStandardMaterial color={orig.crimsonMaple} roughness={0.74} flatShading />
                  </mesh>
                  <mesh position={[1.2, 3.85, 0.7]} scale={[0.98, 0.68, 0.98]} castShadow>
                    <dodecahedronGeometry args={[1.45, 0]} />
                    <meshStandardMaterial color={orig.crimsonBright} roughness={0.74} flatShading />
                  </mesh>
                  <mesh position={[-1.05, 5.05, -0.5]} scale={[0.9, 0.62, 0.9]} castShadow>
                    <dodecahedronGeometry args={[1.35, 0]} />
                    <meshStandardMaterial color={orig.mapleGold} roughness={0.72} flatShading />
                  </mesh>
                </>
              ) : tr.type === 'sakura' ? (
                <>
                  <mesh position={[0, 4.4, 0]} scale={[1.32, 0.8, 1.32]} castShadow>
                    <dodecahedronGeometry args={[2.0, 0]} />
                    <meshStandardMaterial color={orig.sakuraMid} roughness={0.74} flatShading />
                  </mesh>
                  <mesh position={[1.15, 3.9, 0.65]} scale={[0.95, 0.7, 0.95]} castShadow>
                    <dodecahedronGeometry args={[1.42, 0]} />
                    <meshStandardMaterial color={orig.sakuraLight} roughness={0.74} flatShading />
                  </mesh>
                  <mesh position={[-1.0, 4.95, -0.5]} scale={[0.88, 0.64, 0.88]} castShadow>
                    <dodecahedronGeometry args={[1.38, 0]} />
                    <meshStandardMaterial color={orig.sakuraDeep} roughness={0.76} flatShading />
                  </mesh>
                </>
              ) : (
                <>
                  <mesh position={[0, 3.5, 0]} castShadow>
                    <coneGeometry args={[2.55, 2.8, 5]} />
                    <meshStandardMaterial color={orig.pineDeep} roughness={0.8} flatShading />
                  </mesh>
                  <mesh position={[0, 5.15, 0]} rotation={[0, 0.6, 0]} castShadow>
                    <coneGeometry args={[1.95, 2.5, 5]} />
                    <meshStandardMaterial color={orig.pineMid} roughness={0.78} flatShading />
                  </mesh>
                  <mesh position={[0, 6.7, 0]} rotation={[0, 1.2, 0]} castShadow>
                    <coneGeometry args={[1.35, 2.2, 5]} />
                    <meshStandardMaterial color={orig.pineLight} roughness={0.76} flatShading />
                  </mesh>
                </>
              )}
            </>
          )}
        </group>
      ))}

      {/* Crowned East & South sea-stacks so every camera turn discovers a framed composition */}
      {seaStackDecor.map((st, idx) => {
        const y = getTerrainHeight(st.x, st.z)
        return (
          <group key={idx} position={[st.x, y - 0.5, st.z]}>
            <group scale={st.s}>
              <mesh position={[0, 2.1, 0]} rotation={[0.14, 0, -0.1]} castShadow>
                <cylinderGeometry args={[0.26, 0.5, 4.3, 5]} />
                <meshStandardMaterial color={orig.yakisugi} roughness={0.85} flatShading />
              </mesh>
              <mesh position={[0.4, 4.0, 0]} castShadow>
                <coneGeometry args={[2.6, 2.6, 5]} />
                <meshStandardMaterial color={orig.pineDeep} roughness={0.78} flatShading />
              </mesh>
              <mesh position={[-0.2, 5.6, 0.1]} castShadow>
                <coneGeometry args={[1.8, 2.2, 5]} />
                <meshStandardMaterial color={orig.pineLight} roughness={0.74} flatShading />
              </mesh>
            </group>
            <OrigamiLantern position={[-2.2, 0.3, 1.8]} scale={0.95} />
          </group>
        )
      })}

      {lanternSpots.map((pos, idx) => (
        <OrigamiLantern key={idx} position={pos} scale={0.98} />
      ))}
    </group>
  )
}

/** Crisp folded golden origami crane sculpture. */
export function OrigamiCraneMesh({
  color = orig.goldBright,
  scale = 1,
  flapSpeed = 2.4,
  phase = 0,
  emissive = false,
}: {
  color?: string
  scale?: number
  flapSpeed?: number
  phase?: number
  emissive?: boolean
}) {
  const leftRef = useRef<Mesh>(null)
  const rightRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const a = Math.sin(clock.elapsedTime * flapSpeed + phase) * 0.42
    if (leftRef.current) leftRef.current.rotation.z = 0.25 + a
    if (rightRef.current) rightRef.current.rotation.z = -0.25 - a
  })

  return (
    <group scale={scale}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.52, 0.88, 0.36]} castShadow>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive ? orig.gold : '#000000'}
          emissiveIntensity={emissive ? 0.65 : 0}
          metalness={emissive ? 0.72 : 0.15}
          roughness={emissive ? 0.26 : 0.56}
          flatShading
        />
      </mesh>
      <mesh ref={leftRef} position={[-0.78, 0.18, 0]} rotation={[0, 0, 0.25]} scale={[1.25, 0.08, 0.72]} castShadow>
        <coneGeometry args={[0.85, 1.45, 3]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive ? orig.gold : '#000000'}
          emissiveIntensity={emissive ? 0.5 : 0}
          metalness={emissive ? 0.65 : 0.1}
          roughness={0.32}
          flatShading
        />
      </mesh>
      <mesh ref={rightRef} position={[0.78, 0.18, 0]} rotation={[0, Math.PI, -0.25]} scale={[1.25, 0.08, 0.72]} castShadow>
        <coneGeometry args={[0.85, 1.45, 3]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive ? orig.gold : '#000000'}
          emissiveIntensity={emissive ? 0.5 : 0}
          metalness={emissive ? 0.65 : 0.1}
          roughness={0.32}
          flatShading
        />
      </mesh>
      <mesh position={[0, 0.55, 0.85]} rotation={[0.6, 0, 0]} castShadow>
        <coneGeometry args={[0.16, 0.95, 4]} />
        <meshStandardMaterial color={color} metalness={emissive ? 0.6 : 0.1} roughness={0.35} flatShading />
      </mesh>
      <mesh position={[0, 0.48, -0.82]} rotation={[-0.65, 0, 0]} castShadow>
        <coneGeometry args={[0.15, 0.88, 4]} />
        <meshStandardMaterial color={color} metalness={emissive ? 0.6 : 0.1} roughness={0.35} flatShading />
      </mesh>
    </group>
  )
}

export function GoldenCraneCollectibles() {
  const collectedCranes = useOrigamiStore((s) => s.collectedCranes)
  const groupRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    goldenCranes.forEach((c, idx) => {
      const grp = groupRefs.current[idx]
      if (!grp) return
      grp.position.y = c.position[1] + Math.sin(t * 2.2 + idx * 1.3) * 0.45
      grp.rotation.y = t * 1.2 + idx
    })
  })

  return (
    <group>
      {goldenCranes.map((c, idx) => {
        if (collectedCranes.includes(c.id)) return null
        return (
          <group
            key={c.id}
            ref={(el) => {
              groupRefs.current[idx] = el
            }}
            position={c.position}
          >
            <OrigamiCraneMesh color={orig.goldBright} scale={1.18} flapSpeed={3.2} phase={idx} emissive />
            <mesh position={[0, -0.68, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.88, 1.12, 6]} />
              <meshBasicMaterial color={orig.goldBright} transparent opacity={0.72} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Towering flock of circling cranes soaring over the canyon waterfall! */
export function SummitMonument() {
  const orbitingRef = useRef<Group>(null)
  const baseY = getTerrainHeight(SUMMIT_POS[0], SUMMIT_POS[1])

  useFrame(({ clock }) => {
    if (orbitingRef.current) {
      orbitingRef.current.rotation.y = clock.elapsedTime * 0.24
    }
  })

  return (
    <group position={[SUMMIT_POS[0], baseY, SUMMIT_POS[1]]}>
      <group ref={orbitingRef} position={[0, 12, 0]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2
          return (
            <group key={i} position={[Math.cos(a) * 18, Math.sin(a * 2) * 1.8, Math.sin(a) * 18]} rotation={[0, -a, 0]}>
              <OrigamiCraneMesh color={i % 2 === 0 ? orig.washiIvory : orig.goldBright} scale={1.08} flapSpeed={2.6} phase={i * 1.3} />
            </group>
          )
        })}
      </group>
    </group>
  )
}
