import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { POOL_CENTER, POOL_HALF_L, POOL_HALF_W, POOL_WATER_Y } from './islandConfig'
import { getAmalakaGeometry, getKalashaFinialGeometry, getSamvaranaRoofGeometry } from './indianShapes'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'
import { playWaterSplash } from './royalAudio'
import { useRoyalStore } from './royalStore'

const FOUNTAIN_POSITIONS: [number, number][] = [
  [0, -17],
  [0, 23],
]

function AnimatedFountain({ x, z, phase }: { x: number; z: number; phase: number }) {
  const jetRef = useRef<Mesh>(null)
  const ringRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    if (jetRef.current) {
      const pulse = 1 + Math.sin(t * 6.2) * 0.14
      jetRef.current.scale.set(1, pulse, 1)
    }
    if (ringRef.current) {
      const s = 0.8 + ((t * 0.65) % 1) * 2.2
      ringRef.current.scale.set(s, s, 1)
      const mat = ringRef.current.material as { opacity?: number }
      if (mat) mat.opacity = Math.max(0, 0.55 * (1 - ((t * 0.65) % 1)))
    }
  })

  return (
    <group position={[x, POOL_WATER_Y, z]}>
      <mesh castShadow receiveShadow position={[0, 0.35, 0]}>
        <cylinderGeometry args={[1.45, 0.85, 0.72, 16]} />
        <meshStandardMaterial color={royal.marbleWarm} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.35, 0.55, 0.55, 12]} />
        <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.22} />
      </mesh>
      <mesh ref={jetRef} position={[0, 2.35, 0]}>
        <cylinderGeometry args={[0.14, 0.42, 2.7, 10, 1, true]} />
        <meshStandardMaterial
          color="#d8f8ff"
          emissive="#8be9f5"
          emissiveIntensity={0.42}
          transparent
          opacity={0.72}
          roughness={0.12}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[1.2, 1.48, 24]} />
        <meshBasicMaterial color="#ccf7ff" transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Towering brass Deepstambh temple lamp pillar flanking the sacred ghats */
function DeepstambhPillar({ x, z, idx }: { x: number; z: number; idx: number }) {
  const flameRefs = useRef<(MeshStandardMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const store = useRoyalStore.getState()
    const mood = store.weatherMood
    const aarti = store.aartiActive
    const base = aarti ? 3.8 : mood === 'diwali' ? 3.2 : mood === 'sunset' ? 2.1 : mood === 'monsoon' ? 1.5 : 0.75
    const flicker = Math.sin(clock.elapsedTime * (aarti ? 4.8 : 7.5) + idx * (aarti ? 1.2 : 1.0)) * (aarti ? 0.9 : 0.25)
    for (const m of flameRefs.current) {
      if (m) m.emissiveIntensity = Math.max(0.4, base + flicker)
    }
  })

  return (
    <group position={[x, 0.4, z]}>
      <mesh castShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.75, 1.05, 0.9, 8]} />
        <meshStandardMaterial color={royal.sandstone} roughness={0.75} />
      </mesh>
      <mesh castShadow position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.26, 0.56, 5.4, 10]} />
        <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.26} />
      </mesh>
      {/* Tiered rings of glowing brass oil lamps */}
      {[1.6, 2.7, 3.8, 4.9].map((ly, ti) => (
        <group key={ti} position={[0, ly, 0]}>
          <mesh>
            <torusGeometry args={[0.85 - ti * 0.14, 0.08, 6, 16]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.2} />
          </mesh>
          {[0, 1, 2, 3].map((k) => {
            const a = (k / 4) * Math.PI * 2 + ti * 0.4
            const r = 0.85 - ti * 0.14
            return (
              <mesh key={k} position={[Math.cos(a) * r, 0.18, Math.sin(a) * r]}>
                <sphereGeometry args={[0.13, 6, 6]} />
                <meshStandardMaterial
                  ref={(m) => {
                    flameRefs.current[ti * 4 + k] = m
                  }}
                  color="#fef08a"
                  emissive="#f59e0b"
                  emissiveIntensity={0.75}
                />
              </mesh>
            )
          })}
        </group>
      ))}
      <mesh position={[0, 6.2, 0]}>
        <coneGeometry args={[0.24, 0.72, 8]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
      </mesh>
    </group>
  )
}

/**
 * Sacred Pushkarani Chariot & Festival Plaza — stepped bathing ghats around
 * the central emerald tank, floating glowing diyas, central golden Sun-Chariot
 * dais with twin carved Konark wheels, and 4 towering Deepstambh brass pillars.
 */
export function LotusPoolAndFountains() {
  const textures = useMemo(() => getRoyalTextures(), [])
  const roofGeo = useMemo(() => getSamvaranaRoofGeometry(), [])
  const amalakaGeo = useMemo(() => getAmalakaGeometry(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])
  const lotusesRef = useRef<Group>(null)
  const diyaMatRef = useRef<MeshStandardMaterial>(null)
  const wheelLRef = useRef<Mesh>(null)
  const wheelRRef = useRef<Mesh>(null)
  const floatingDiyas = useRoyalStore((s) => s.floatingDiyas)
  const userDiyaGroupRef = useRef<Group>(null)

  const lotusCoords = useMemo(
    () => [
      [-9, -18, true],
      [8.5, -14, false],
      [-7.5, -6, false],
      [9.5, 11, true],
      [-9.5, 17, true],
      [8, 22, false],
      [-6.5, 25, true],
      [9, -22, true],
    ] as [number, number, boolean][],
    [],
  )

  const diyaCoords = useMemo(
    () => [
      [-5.5, -12],
      [5.8, -10],
      [-10.2, 2],
      [10.2, 2],
      [-6.2, 13],
      [6.4, 15],
      [-2.8, 19],
      [3.1, -19],
      [-11.0, -14],
      [11.0, 20],
    ] as [number, number][],
    [],
  )

  const ghatFlameRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const rippleGroupRef = useRef<Group>(null)
  const incenseGroupRef = useRef<Group>(null)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const store = useRoyalStore.getState()
    const mood = store.weatherMood
    const aarti = store.aartiActive
    if (lotusesRef.current) {
      lotusesRef.current.children.forEach((child, i) => {
        child.position.y = POOL_WATER_Y + 0.04 + Math.sin(t * 1.4 + i * 0.9) * 0.025
      })
    }
    if (diyaMatRef.current) {
      const target = aarti ? 3.8 : mood === 'diwali' ? 3.5 : mood === 'sunset' ? 2.2 : mood === 'monsoon' ? 1.4 : 0.65
      diyaMatRef.current.emissiveIntensity += (target - diyaMatRef.current.emissiveIntensity) * Math.min(1, dt * 3.5)
    }
    if (rippleGroupRef.current) {
      rippleGroupRef.current.children.forEach((r, i) => {
        const cyc = (t * 0.42 + i * 0.25) % 1
        const s = 0.7 + cyc * 3.1
        r.scale.set(s, s, 1)
        const mat = (r as Mesh).material as { opacity?: number }
        if (mat) mat.opacity = Math.max(0, 0.26 * (1 - cyc))
      })
    }
    if (incenseGroupRef.current) {
      incenseGroupRef.current.visible = aarti || mood === 'sunset' || mood === 'diwali'
      if (incenseGroupRef.current.visible) {
        incenseGroupRef.current.children.forEach((wisp, i) => {
          const cyc = (t * 0.35 + i * 0.17) % 1
          wisp.position.y = 1.4 + cyc * 4.2
          wisp.position.x = Math.sin(t * 1.4 + i) * 0.45
          const s = 0.6 + cyc * 1.15
          wisp.scale.set(s, s, s)
        })
      }
    }
    // Synchronized Ganga Aarti wave rippling north-to-south along both stepped ghats
    const ghatBase = aarti ? 2.8 : mood === 'diwali' ? 2.6 : mood === 'sunset' ? 1.6 : 0.35
    for (let i = 0; i < ghatFlameRefs.current.length; i++) {
      const mat = ghatFlameRefs.current[i]
      if (!mat) continue
      const wave = aarti ? Math.max(0, Math.sin(t * 4.0 - (i % 9) * 0.55)) * 2.6 : 0
      mat.emissiveIntensity = ghatBase + wave
    }
    if (wheelLRef.current) wheelLRef.current.rotation.y += dt * 0.25
    if (wheelRRef.current) wheelRRef.current.rotation.y += dt * 0.25
    if (userDiyaGroupRef.current) {
      userDiyaGroupRef.current.children.forEach((child, i) => {
        child.position.y = POOL_WATER_Y + 0.08 + Math.sin(t * 2.1 + i) * 0.03
        child.position.x += Math.sin(t * 0.5 + i * 1.3) * dt * 0.28
        child.position.z += Math.cos(t * 0.4 + i * 1.1) * dt * 0.16
      })
    }
  })

  const onPoolClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    useRoyalStore.getState().addFloatingDiya(e.point.x, e.point.z)
    playWaterSplash()
  }

  return (
    <group>
      {/* Reflective sacred Pushkarani emerald-teal tank water — click to float a glowing diya */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[POOL_CENTER[0], POOL_WATER_Y, POOL_CENTER[1]]}
        receiveShadow
        onClick={onPoolClick}
      >
        <planeGeometry args={[POOL_HALF_W * 2, POOL_HALF_L * 2]} />
        <meshPhysicalMaterial
          color={royal.tealWater}
          bumpMap={textures.waterRippleBump}
          bumpScale={0.08}
          roughness={0.06}
          metalness={0.28}
          clearcoat={1}
          clearcoatRoughness={0.04}
          reflectivity={0.96}
          envMapIntensity={1.45}
        />
      </mesh>
      {/* Live user-released floating lotus-diyas */}
      <group ref={userDiyaGroupRef}>
        {floatingDiyas.map((d) => (
          <group key={d.id} position={[d.x, POOL_WATER_Y + 0.08, d.z]}>
            <mesh>
              <cylinderGeometry args={[0.38, 0.24, 0.14, 10]} />
              <meshStandardMaterial color="#ec4899" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <sphereGeometry args={[0.14, 8, 8]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={3.4} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Animated expanding shimmer ripples drifting across the Pushkarani water */}
      <group ref={rippleGroupRef} position={[POOL_CENTER[0], POOL_WATER_Y + 0.015, POOL_CENTER[1]]}>
        {[
          [-6, -12],
          [6.5, -8],
          [-7, 14],
          [7, 16],
        ].map(([rx, rz], ri) => (
          <mesh key={ri} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0, rz]}>
            <ringGeometry args={[1.0, 1.24, 24]} />
            <meshBasicMaterial color="#a5f3fc" transparent opacity={0.2} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Stepped sandstone bathing ghats + Rani ki Vav-inspired triangular step notches */}
      {[
        { pos: [POOL_CENTER[0], 0.22, POOL_CENTER[1] - POOL_HALF_L - 0.55] as [number, number, number], size: [POOL_HALF_W * 2 + 2.2, 0.44, 1.1] as [number, number, number] },
        { pos: [POOL_CENTER[0], 0.22, POOL_CENTER[1] + POOL_HALF_L + 0.55] as [number, number, number], size: [POOL_HALF_W * 2 + 2.2, 0.44, 1.1] as [number, number, number] },
        { pos: [POOL_CENTER[0] - POOL_HALF_W - 0.55, 0.22, POOL_CENTER[1]] as [number, number, number], size: [1.1, 0.44, POOL_HALF_L * 2] as [number, number, number] },
        { pos: [POOL_CENTER[0] + POOL_HALF_W + 0.55, 0.22, POOL_CENTER[1]] as [number, number, number], size: [1.1, 0.44, POOL_HALF_L * 2] as [number, number, number] },
        { pos: [POOL_CENTER[0] - POOL_HALF_W + 0.45, 0.14, POOL_CENTER[1]] as [number, number, number], size: [0.9, 0.24, POOL_HALF_L * 2] as [number, number, number] },
        { pos: [POOL_CENTER[0] + POOL_HALF_W - 0.45, 0.14, POOL_CENTER[1]] as [number, number, number], size: [0.9, 0.24, POOL_HALF_L * 2] as [number, number, number] },
      ].map((r, i) => (
        <mesh key={i} castShadow receiveShadow position={r.pos}>
          <boxGeometry args={r.size} />
          <meshStandardMaterial
            map={i < 4 ? textures.marble : textures.sandstone}
            bumpMap={i < 4 ? textures.marbleBump : textures.sandstoneBump}
            bumpScale={i < 4 ? 0.05 : 0.14}
            roughness={i < 4 ? 0.32 : 0.72}
            metalness={i < 4 ? 0.08 : 0.02}
          />
        </mesh>
      ))}
      {[-1, 1].map((side) =>
        [-18, -6, 6, 18].map((gz, gi) => (
          <group key={`stepniche-${side}-${gi}`} position={[POOL_CENTER[0] + side * (POOL_HALF_W + 1.05), 0.26, POOL_CENTER[1] + gz]}>
            <mesh receiveShadow>
              <boxGeometry args={[1.5, 0.52, 4.4]} />
              <meshStandardMaterial color={royal.sandstone} roughness={0.78} />
            </mesh>
            <mesh position={[-side * 0.65, -0.06, 0]}>
              <boxGeometry args={[0.9, 0.36, 2.8]} />
              <meshStandardMaterial color={royal.sandstoneDeep} roughness={0.82} />
            </mesh>
          </group>
        )),
      )}

      {/* Central Golden Sun-Chariot Dais rising from the heart of the Pushkarani */}
      <group position={[0, POOL_WATER_Y + 0.1, 3]}>
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[7.2, 1.0, 9.6]} />
          <meshStandardMaterial color={royal.kalingaOchre} roughness={0.68} />
        </mesh>
        <mesh castShadow position={[0, 1.15, 0]}>
          <boxGeometry args={[6.2, 0.35, 8.4]} />
          <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.26} />
        </mesh>
        {/* Twin carved rotating Konark chariot wheels flanking the dais */}
        <mesh ref={wheelLRef} position={[-3.85, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.65, 0.38, 20]} />
          <meshStandardMaterial map={textures.konarkWheel} roughness={0.65} />
        </mesh>
        <mesh ref={wheelRRef} position={[3.85, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.65, 0.38, 20]} />
          <meshStandardMaterial map={textures.konarkWheel} roughness={0.65} />
        </mesh>
        {/* Miniature ornate temple canopy & glowing golden lotus kalasha */}
        {[
          [-2.2, -2.8],
          [2.2, -2.8],
          [-2.2, 2.8],
          [2.2, 2.8],
        ].map(([px, pz], i) => (
          <mesh key={i} castShadow position={[px, 3.0, pz]}>
            <cylinderGeometry args={[0.24, 0.32, 3.6, 8]} />
            <meshStandardMaterial color={royal.jaisalmerLight} roughness={0.48} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 4.95, 0]}>
          <boxGeometry args={[5.8, 0.45, 7.0]} />
          <meshStandardMaterial color={royal.sandstone} roughness={0.72} />
        </mesh>
        <mesh
          geometry={roofGeo}
          castShadow
          position={[0, 5.18, 0]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[3.35, 2.75, 3.35]}
        >
          <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.18} envMapIntensity={1.35} />
        </mesh>
        <mesh geometry={amalakaGeo} position={[0, 8.78, 0]} scale={[0.52, 0.52, 0.52]}>
          <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
        </mesh>
        <mesh geometry={kalashaGeo} position={[0, 9.35, 0]} scale={[0.82, 0.9, 0.82]}>
          <meshStandardMaterial color={royal.goldBright} metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[0, 2.5, 0]}>
          <octahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.78} roughness={0.16} />
        </mesh>
      </group>

      {/* Four towering brass Deepstambh lamp pillars at the ghat corners */}
      {[
        [-POOL_HALF_W - 0.8, POOL_CENTER[1] - POOL_HALF_L - 0.8],
        [POOL_HALF_W + 0.8, POOL_CENTER[1] - POOL_HALF_L - 0.8],
        [-POOL_HALF_W - 0.8, POOL_CENTER[1] + POOL_HALF_L + 0.8],
        [POOL_HALF_W + 0.8, POOL_CENTER[1] + POOL_HALF_L + 0.8],
      ].map(([bx, bz], i) => (
        <DeepstambhPillar key={i} x={bx} z={bz} idx={i} />
      ))}

      {/* Twin animated marble fountains north & south of the Sun Chariot */}
      {FOUNTAIN_POSITIONS.map(([fx, fz], i) => (
        <AnimatedFountain key={i} x={fx} z={fz} phase={i * 1.15} />
      ))}

      {/* Gently bobbing lotus pads & blossoms */}
      <group ref={lotusesRef}>
        {lotusCoords.map(([lx, lz, isPink], i) => (
          <group key={i} position={[lx, POOL_WATER_Y + 0.04, lz]}>
            <mesh rotation={[-Math.PI / 2, 0, i]}>
              <circleGeometry args={[1.05, 14, 0, Math.PI * 1.85]} />
              <meshStandardMaterial color="#2f6f44" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <coneGeometry args={[0.42, 0.48, 8]} />
              <meshStandardMaterial color={isPink ? royal.lotusPink : royal.lotusIvory} roughness={0.48} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Floating clay glowing Diyas drifting softly on the Pushkarani water */}
      {diyaCoords.map(([dx, dz], i) => (
        <group key={i} position={[dx, POOL_WATER_Y + 0.05, dz]}>
          <mesh>
            <cylinderGeometry args={[0.34, 0.22, 0.14, 8]} />
            <meshStandardMaterial color={royal.jaipurTerracotta} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <sphereGeometry args={[0.16, 6, 6]} />
            <meshStandardMaterial
              ref={i === 0 ? diyaMatRef : undefined}
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={0.65}
            />
          </mesh>
        </group>
      ))}

      {/* Synchronized Ganga Aarti clay lamps lining both stepped Pushkarani ghats */}
      {[-1, 1].map((side, si) =>
        Array.from({ length: 9 }).map((_, gi) => {
          const z = POOL_CENTER[1] - 24 + gi * 6
          const x = POOL_CENTER[0] + side * (POOL_HALF_W + 0.52)
          return (
            <group key={`gd-${si}-${gi}`} position={[x, 0.44, z]}>
              <mesh>
                <cylinderGeometry args={[0.24, 0.16, 0.12, 8]} />
                <meshStandardMaterial color={royal.jaipurTerracotta} roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.15, 0]}>
                <sphereGeometry args={[0.13, 6, 6]} />
                <meshStandardMaterial
                  ref={(m) => {
                    ghatFlameRefs.current[si * 9 + gi] = m
                  }}
                  color="#fef08a"
                  emissive="#f59e0b"
                  emissiveIntensity={0.45}
                />
              </mesh>
            </group>
          )
        }),
      )}

      {/* Delicate rising evening incense curls beside the Ganga Aarti lamps */}
      <group ref={incenseGroupRef} position={[POOL_CENTER[0], 0.4, POOL_CENTER[1]]} visible={false}>
        {[-1, 1].map((side) =>
          [-16, 0, 16].map((iz, idx) => (
            <group key={`inc-${side}-${idx}`} position={[side * (POOL_HALF_W + 1.1), 1.4, iz]}>
              <mesh>
                <sphereGeometry args={[0.28, 6, 6]} />
                <meshBasicMaterial color="#e2e8f0" transparent opacity={0.22} depthWrite={false} />
              </mesh>
            </group>
          )),
        )}
      </group>
    </group>
  )
}
