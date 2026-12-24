import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { royal } from './palette'
import { useRoyalStore } from './royalStore'

let cachedShadowTex: CanvasTexture | null = null

/** Soft radial gradient contact shadow texture shared by all rides. */
export function getSoftShadowTexture(): CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60)
    grad.addColorStop(0, 'rgba(32, 20, 14, 0.48)')
    grad.addColorStop(0.52, 'rgba(32, 20, 14, 0.22)')
    grad.addColorStop(1, 'rgba(32, 20, 14, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 128, 128)
  }
  cachedShadowTex = new CanvasTexture(canvas)
  return cachedShadowTex
}

interface RideProps {
  walkPhaseRef: React.RefObject<number>
  speedRef: React.RefObject<number>
  saluteRef: React.RefObject<number>
  blessed?: boolean
}

/** Iconic emerald-and-gold Indian Auto-Rickshaw (Tuk-Tuk) with spinning wheels,
 *  curved marigold-yellow canopy, windshield, brass horn, and glowing headlights. */
export function TukTukModel({ speedRef, saluteRef, blessed = false }: RideProps) {
  const bodyRef = useRef<Group>(null)
  const wheelFRef = useRef<Mesh>(null)
  const wheelLRef = useRef<Mesh>(null)
  const wheelRRef = useRef<Mesh>(null)
  const headMatRef = useRef<MeshStandardMaterial>(null)
  const shadowTex = useMemo(() => getSoftShadowTexture(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const spd = speedRef.current ?? 0
    const hop = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.65) * Math.PI) * 0.35 : 0
    const spin = spd * dt * 2.2
    if (wheelFRef.current) wheelFRef.current.rotation.x += spin
    if (wheelLRef.current) wheelLRef.current.rotation.x += spin
    if (wheelRRef.current) wheelRRef.current.rotation.x += spin
    if (bodyRef.current) {
      bodyRef.current.position.y = 0.04 + hop + Math.sin(t * 16) * (0.01 + Math.min(1, spd / 20) * 0.028)
      bodyRef.current.rotation.z = Math.sin(t * 11) * Math.min(1, spd / 20) * 0.018
    }
    if (headMatRef.current) {
      const mood = useRoyalStore.getState().weatherMood
      headMatRef.current.emissiveIntensity = mood === 'diwali' ? 3.2 : mood === 'sunset' || mood === 'monsoon' ? 2.1 : 0.65
    }
  })

  return (
    <group name="indian-tuktuk">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[4.4, 5.4]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyRef}>
        {/* Lower emerald-green steel chassis */}
        <mesh castShadow receiveShadow position={[0, 0.92, -0.22]}>
          <boxGeometry args={[2.2, 0.95, 2.75]} />
          <meshStandardMaterial color="#0f766e" roughness={0.44} metalness={0.22} />
        </mesh>
        {/* Rounded golden-yellow nose cowl */}
        <mesh castShadow position={[0, 0.95, 1.38]}>
          <cylinderGeometry args={[0.78, 0.88, 1.05, 12]} />
          <meshStandardMaterial color="#eab308" roughness={0.38} metalness={0.18} />
        </mesh>
        {/* Lower green fender stripe */}
        <mesh position={[0, 0.64, 1.48]}>
          <cylinderGeometry args={[0.84, 0.9, 0.36, 12]} />
          <meshStandardMaterial color="#115e59" roughness={0.46} />
        </mesh>
        {/* Windshield frame & clear glass */}
        <mesh position={[0, 1.88, 1.1]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[1.82, 0.92, 0.08]} />
          <meshStandardMaterial color="#bae6fd" transparent opacity={0.55} roughness={0.12} metalness={0.3} />
        </mesh>
        {/* Marigold garland draped under the windshield */}
        <mesh position={[0, 1.42, 1.62]} rotation={[0.4, 0, 0]}>
          <torusGeometry args={[0.62, 0.075, 7, 16, Math.PI]} />
          <meshStandardMaterial color={royal.marigold} roughness={0.62} />
        </mesh>
        {/* Glowing dual headlamps */}
        {[-0.46, 0.46].map((hx) => (
          <mesh key={hx} position={[hx, 1.02, 2.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.12, 10]} />
            <meshStandardMaterial
              ref={hx > 0 ? headMatRef : undefined}
              color="#fef9c3"
              emissive="#f59e0b"
              emissiveIntensity={0.65}
            />
          </mesh>
        ))}
        {/* Canopy roof posts */}
        {[
          [-0.96, 1.92, 0.96],
          [0.96, 1.92, 0.96],
          [-0.98, 1.92, -1.35],
          [0.98, 1.92, -1.35],
        ].map(([px, py, pz], i) => (
          <mesh key={i} position={[px, py, pz]}>
            <cylinderGeometry args={[0.055, 0.055, 1.28, 6]} />
            <meshStandardMaterial color="#1f2937" roughness={0.5} />
          </mesh>
        ))}
        {/* Classic curved saffron-yellow canvas hood */}
        <mesh castShadow position={[0, 2.52, -0.18]} scale={[1.08, 0.42, 1.0]}>
          <boxGeometry args={[2.12, 0.72, 2.95]} />
          <meshStandardMaterial color="#facc15" roughness={0.64} />
        </mesh>
        {/* Cheerful rear red brake lamps */}
        {[-0.78, 0.78].map((lx) => (
          <mesh key={lx} position={[lx, 0.95, -1.62]}>
            <boxGeometry args={[0.28, 0.16, 0.08]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.1} />
          </mesh>
        ))}
        {/* Spare wheel on back panel */}
        <mesh position={[0, 0.9, -1.72]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.2, 12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        {/* Smiling turbaned driver silhouette */}
        <group position={[0, 1.38, 0.3]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.22, 0.28, 0.62, 10]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.74, 0]}>
            <sphereGeometry args={[0.19, 10, 10]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.86, -0.02]}>
            <sphereGeometry args={[0.22, 10, 8]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.58} />
          </mesh>
        </group>
        {/* 3 spinning rubber wheels with golden hubcaps */}
        <mesh ref={wheelFRef} position={[0, 0.42, 1.65]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.42, 0.42, 0.26, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.88} />
        </mesh>
        <mesh ref={wheelLRef} position={[-1.08, 0.44, -0.78]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.44, 0.44, 0.28, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.88} />
        </mesh>
        <mesh ref={wheelRRef} position={[1.08, 0.44, -0.78]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.44, 0.44, 0.28, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.88} />
        </mesh>
        {blessed && (
          <mesh position={[0, 2.98, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.05, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** Graceful soaring Golden-Sapphire Royal Peacock (Mayura) for aerial sightseeing
 *  across the peninsula, snow peaks, viaduct, and coral atolls. */
export function PeacockGliderModel({ speedRef, saluteRef, blessed = false }: RideProps) {
  const wingLRef = useRef<Group>(null)
  const wingRRef = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const spd = Math.min(1, (speedRef.current ?? 0) / 24)
    const flare = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.65) * Math.PI) : 0
    const flap = Math.sin(t * (3.8 + spd * 2.2)) * (0.34 + spd * 0.2)
    if (wingLRef.current) wingLRef.current.rotation.z = flap + 0.14
    if (wingRRef.current) wingRRef.current.rotation.z = -flap - 0.14
    if (tailRef.current) {
      tailRef.current.rotation.x = 0.28 - flare * 0.58
      const s = 1 + flare * 0.28
      tailRef.current.scale.set(s, s, 1)
    }
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.sin(t * 2.6) * 0.22
      bodyRef.current.rotation.x = -0.05 + spd * 0.08
    }
  })

  return (
    <group name="royal-peacock-glider">
      <group ref={bodyRef}>
        {/* Iridescent sapphire torso */}
        <mesh castShadow scale={[0.92, 0.85, 1.55]}>
          <sphereGeometry args={[0.88, 16, 14]} />
          <meshStandardMaterial color="#0e7490" metalness={0.42} roughness={0.32} />
        </mesh>
        {/* Neck & regal head */}
        <mesh castShadow position={[0, 0.72, 1.15]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.36, 1.25, 10]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.48} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.32, 1.5]}>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial color="#1e40af" metalness={0.5} roughness={0.25} />
        </mesh>
        {/* Golden beak & fan crest */}
        <mesh position={[0, 1.26, 1.9]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.09, 0.38, 6]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.2} />
        </mesh>
        {[-0.14, 0, 0.14].map((cx, i) => (
          <mesh key={i} position={[cx, 1.72, 1.44]} rotation={[-0.25, 0, cx * 1.4]}>
            <cylinderGeometry args={[0.02, 0.02, 0.42, 5]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={0.4} />
          </mesh>
        ))}
        {/* Rider seated with crimson shawl */}
        <group position={[0, 0.78, 0.1]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.52, 10]} />
            <meshStandardMaterial color={royal.saffronSilk} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.72, -0.02]}>
            <sphereGeometry args={[0.18, 10, 8]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.55} />
          </mesh>
        </group>
        {/* Articulated sweeping twin wings */}
        <group ref={wingLRef} position={[0.72, 0.22, 0.1]}>
          <mesh position={[1.45, 0.05, -0.1]} rotation={[0.05, -0.18, 0]}>
            <boxGeometry args={[2.9, 0.12, 1.35]} />
            <meshStandardMaterial color="#0284c7" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[2.65, 0.06, -0.25]} rotation={[0, -0.3, 0]}>
            <boxGeometry args={[1.4, 0.09, 0.92]} />
            <meshStandardMaterial color={royal.gold} metalness={0.72} roughness={0.28} />
          </mesh>
        </group>
        <group ref={wingRRef} position={[-0.72, 0.22, 0.1]}>
          <mesh position={[-1.45, 0.05, -0.1]} rotation={[0.05, 0.18, 0]}>
            <boxGeometry args={[2.9, 0.12, 1.35]} />
            <meshStandardMaterial color="#0284c7" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[-2.65, 0.06, -0.25]} rotation={[0, 0.3, 0]}>
            <boxGeometry args={[1.4, 0.09, 0.92]} />
            <meshStandardMaterial color={royal.gold} metalness={0.72} roughness={0.28} />
          </mesh>
        </group>
        {/* Shimmering emerald-and-gold fanned tail plumes with eye spots */}
        <group ref={tailRef} position={[0, 0.18, -1.25]}>
          {[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((ang, i) => (
            <group key={i} rotation={[0, ang * 0.55, ang]}>
              <mesh position={[0, 0.1, -1.8]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.1, 0.22, 3.6, 6]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#059669' : '#0d9488'} metalness={0.38} roughness={0.38} />
              </mesh>
              <mesh position={[0, 0.16, -3.35]}>
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshStandardMaterial
                  color="#facc15"
                  emissive="#1d4ed8"
                  emissiveIntensity={0.6}
                  metalness={0.7}
                  roughness={0.22}
                />
              </mesh>
            </group>
          ))}
        </group>
        {blessed && (
          <mesh position={[0, 1.95, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.1, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** Articulated Royal Bengal Tiger mount for Central India Sal Forests & Sundarbans Mangroves */
export function TigerRideModel({ walkPhaseRef, speedRef, saluteRef, blessed = false }: RideProps) {
  const bodyRef = useRef<Group>(null)
  const legRefs = useRef<(Mesh | null)[]>([])
  const tailRef = useRef<Group>(null)
  const shadowTex = useMemo(() => getSoftShadowTexture(), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const wp = walkPhaseRef.current ?? 0
    const spd = Math.min(1, (speedRef.current ?? 0) / 18)
    const leap = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.4) * Math.PI) * 0.85 : 0
    legRefs.current.forEach((leg, i) => {
      if (!leg) return
      const dir = i === 0 || i === 3 ? 1 : -1
      leg.rotation.x = Math.sin(wp * 1.4) * 0.45 * spd * dir
    })
    if (bodyRef.current) {
      bodyRef.current.position.y = leap + Math.abs(Math.sin(wp * 1.4)) * 0.14 * spd
    }
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(t * 4.2) * 0.35
    }
  })

  return (
    <group name="royal-bengal-tiger-ride">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[3.4, 5.2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyRef}>
        {[
          [-0.48, 0.88],
          [0.48, 0.88],
          [-0.48, -0.88],
          [0.48, -0.88],
        ].map(([lx, lz], i) => (
          <mesh
            key={i}
            ref={(m) => {
              legRefs.current[i] = m
            }}
            castShadow
            position={[lx, 0.68, lz]}
          >
            <cylinderGeometry args={[0.16, 0.18, 1.36, 8]} />
            <meshStandardMaterial color="#d97706" roughness={0.78} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 1.38, 0]} scale={[0.85, 0.78, 1.72]}>
          <sphereGeometry args={[0.82, 14, 10]} />
          <meshStandardMaterial color="#ea580c" roughness={0.76} />
        </mesh>
        <mesh position={[0, 1.06, 0.06]} scale={[0.62, 0.34, 1.45]}>
          <sphereGeometry args={[0.74, 10, 8]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.82} />
        </mesh>
        {[-0.65, -0.2, 0.25, 0.65].map((sz, i) => (
          <mesh key={i} position={[0, 1.66, sz]}>
            <boxGeometry args={[1.18, 0.42, 0.12]} />
            <meshStandardMaterial color="#1c1917" roughness={0.9} />
          </mesh>
        ))}
        {/* Crimson-gold royal saddle blanket & rider */}
        <mesh position={[0, 1.98, 0]}>
          <boxGeometry args={[1.28, 0.16, 1.15]} />
          <meshStandardMaterial color={royal.crimsonSilk} roughness={0.55} />
        </mesh>
        <group position={[0, 2.08, 0]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.2, 0.26, 0.56, 10]} />
            <meshStandardMaterial color={royal.saffronSilk} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.7, 0]}>
            <sphereGeometry args={[0.18, 10, 10]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.82, -0.02]}>
            <sphereGeometry args={[0.21, 10, 8]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.52} />
          </mesh>
        </group>
        {/* Head & ears */}
        <mesh castShadow position={[0, 1.56, 1.45]}>
          <sphereGeometry args={[0.52, 12, 10]} />
          <meshStandardMaterial color="#ea580c" roughness={0.76} />
        </mesh>
        <mesh position={[0, 1.4, 1.84]}>
          <sphereGeometry args={[0.28, 10, 8]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.8} />
        </mesh>
        {[-0.36, 0.36].map((ex) => (
          <mesh key={ex} position={[ex, 1.96, 1.32]}>
            <sphereGeometry args={[0.13, 8, 8]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
        ))}
        <group ref={tailRef} position={[0, 1.48, -1.38]}>
          <mesh position={[0, 0.2, -0.62]} rotation={[-0.35, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.1, 1.4, 7]} />
            <meshStandardMaterial color="#d97706" roughness={0.82} />
          </mesh>
        </group>
        {blessed && (
          <mesh position={[0, 3.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.05, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** Decorated Rajasthani Ship-of-the-Desert Camel mount for Thar Desert, Kumbhalgarh & Great Rann of Kutch */
export function CamelRideModel({ walkPhaseRef, speedRef, saluteRef, blessed = false }: RideProps) {
  const bodyRef = useRef<Group>(null)
  const legRefs = useRef<(Group | null)[]>([])
  const tailRef = useRef<Group>(null)
  const neckRef = useRef<Group>(null)
  const shadowTex = useMemo(() => getSoftShadowTexture(), [])

  const dustRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const wp = walkPhaseRef.current ?? 0
    const spd = Math.min(1, (speedRef.current ?? 0) / 16)
    const nod = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.4) * Math.PI) * 0.25 : 0
    // Authentic camel "pacing" gait (same-side legs move slightly together)
    legRefs.current.forEach((leg, i) => {
      if (!leg) return
      const dir = i === 0 || i === 2 ? 1 : -1
      leg.rotation.x = Math.sin(wp) * 0.34 * spd * dir
    })
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.abs(Math.sin(wp)) * 0.12 * spd + nod * 0.35
      bodyRef.current.rotation.z = Math.sin(wp) * 0.045 * spd
    }
    if (neckRef.current) {
      neckRef.current.rotation.x = Math.sin(wp) * 0.08 * spd - nod * 0.55 + Math.sin(t * 1.6) * 0.03
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * 2.8 + wp * 0.4) * 0.26
    }
    // Lightweight billowing sand dust puffs trailing behind hooves while moving
    dustRefs.current.forEach((puff, i) => {
      if (!puff) return
      if (spd < 0.08) {
        puff.visible = false
        return
      }
      puff.visible = true
      const cycle = ((t * 2.2 + i * 0.25) % 1)
      const side = i % 2 === 0 ? -0.52 : 0.52
      puff.position.set(side + Math.sin(t * 3 + i) * 0.18, 0.2 + cycle * 0.85, -1.0 - cycle * 1.65)
      const s = (0.28 + cycle * 0.72) * (0.65 + spd * 0.5)
      puff.scale.set(s, s * 0.65, s)
      const mat = puff.material as MeshStandardMaterial
      mat.opacity = (1 - cycle) * 0.42 * spd
    })
  })

  return (
    <group name="rajasthani-camel-ride">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[3.6, 5.6]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      {/* Trailing desert hoof dust puffs */}
      {[0, 1, 2, 3].map((pi) => (
        <mesh
          key={`dust-${pi}`}
          ref={(m) => {
            dustRefs.current[pi] = m
          }}
          visible={false}
        >
          <sphereGeometry args={[0.45, 7, 6]} />
          <meshStandardMaterial color="#e5c896" transparent opacity={0.35} depthWrite={false} roughness={1} />
        </mesh>
      ))}
      <group ref={bodyRef}>
        {/* 4 Articulated two-segment camel legs with bony knees & wide padded desert hooves */}
        {[
          [-0.48, 0.94],
          [0.48, 0.94],
          [-0.48, -0.94],
          [0.48, -0.94],
        ].map(([lx, lz], i) => {
          const isBack = lz < 0
          return (
            <group
              key={i}
              ref={(g) => {
                legRefs.current[i] = g
              }}
              position={[lx, 2.02, lz]}
            >
              {/* Muscular upper thigh / shoulder */}
              <mesh castShadow position={[0, -0.46, isBack ? -0.06 : 0.04]} rotation={[isBack ? 0.18 : -0.08, 0, 0]}>
                <cylinderGeometry args={[0.245, 0.165, 1.0, 9]} />
                <meshStandardMaterial color="#c9935c" roughness={0.86} />
              </mesh>
              {/* Articulated knee joint knob */}
              <mesh position={[0, -0.96, isBack ? -0.14 : 0.08]}>
                <sphereGeometry args={[0.16, 8, 8]} />
                <meshStandardMaterial color="#b37b45" roughness={0.88} />
              </mesh>
              {/* Sturdy lower shin */}
              <mesh castShadow position={[0, -1.46, isBack ? -0.06 : 0.04]} rotation={[isBack ? -0.14 : 0.06, 0, 0]}>
                <cylinderGeometry args={[0.13, 0.112, 1.0, 8]} />
                <meshStandardMaterial color="#c48c55" roughness={0.86} />
              </mesh>
              {/* Broad flat desert hoof pad */}
              <mesh castShadow position={[0, -1.96, 0.06]} scale={[1.24, 0.58, 1.42]}>
                <sphereGeometry args={[0.15, 9, 6]} />
                <meshStandardMaterial color="#593c24" roughness={0.92} />
              </mesh>
            </group>
          )
        })}

        {/* Sculpted chest, ribcage & leaner rump */}
        <mesh castShadow position={[0, 2.26, 0.12]} scale={[0.82, 0.88, 1.52]}>
          <sphereGeometry args={[0.94, 14, 11]} />
          <meshStandardMaterial color="#d49e64" roughness={0.86} />
        </mesh>
        <mesh castShadow position={[0, 2.18, 0.86]} scale={[0.74, 0.78, 0.72]}>
          <sphereGeometry args={[0.8, 12, 9]} />
          <meshStandardMaterial color="#cb945a" roughness={0.86} />
        </mesh>

        {/* Draped embroidered Rajasthani / Kutchi saddle blanket hanging down both flanks */}
        <mesh castShadow position={[0, 2.52, -0.04]} scale={[0.94, 0.72, 1.05]}>
          <cylinderGeometry args={[0.92, 1.02, 1.0, 14]} />
          <meshStandardMaterial color="#9f1239" roughness={0.62} />
        </mesh>
        {/* Gold embroidered border stripe & swaying tassels along saddle blanket edge */}
        <mesh position={[0, 2.16, -0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.95, 1.06, 1]}>
          <torusGeometry args={[0.94, 0.065, 6, 22]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.62} roughness={0.34} />
        </mesh>
        {[-0.86, 0.86].map((tx) =>
          [-0.55, 0, 0.55].map((tz) => (
            <mesh key={`${tx}-${tz}`} position={[tx, 1.98, tz]}>
              <sphereGeometry args={[0.09, 6, 6]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.62} />
            </mesh>
          )),
        )}
        {/* Woven Kutchi leather saddlebags strapped on both flanks */}
        {[-0.92, 0.92].map((sx) => (
          <group key={sx} position={[sx, 2.38, -0.34]} rotation={[0, 0, sx > 0 ? -0.18 : 0.18]}>
            <mesh castShadow>
              <boxGeometry args={[0.3, 0.62, 0.72]} />
              <meshStandardMaterial color="#78350f" roughness={0.86} />
            </mesh>
            <mesh position={[sx > 0 ? 0.15 : -0.15, 0.08, 0]}>
              <boxGeometry args={[0.04, 0.22, 0.56]} />
              <meshStandardMaterial color={royal.gold} metalness={0.5} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* Prominent camel hump crowned by woven cushion & leather strap */}
        <mesh castShadow position={[0, 3.1, -0.04]} scale={[0.86, 0.96, 1.08]}>
          <sphereGeometry args={[0.66, 13, 10]} />
          <meshStandardMaterial color="#be123c" roughness={0.6} />
        </mesh>

        {/* Swaying tufted tail */}
        <group ref={tailRef} position={[0, 2.24, -1.32]}>
          <mesh position={[0, -0.36, -0.14]} rotation={[0.32, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.038, 0.82, 6]} />
            <meshStandardMaterial color="#a9723c" roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.78, -0.28]}>
            <sphereGeometry args={[0.09, 7, 6]} />
            <meshStandardMaterial color="#4e331e" roughness={0.92} />
          </mesh>
        </group>

        {/* Graceful S-curved two-segment neck, sculpted muzzle, ears, eyes & red bridle */}
        <group ref={neckRef} position={[0, 2.22, 1.15]}>
          <mesh castShadow position={[0, 0.34, 0.36]} rotation={[0.92, 0, 0]}>
            <cylinderGeometry args={[0.25, 0.38, 1.02, 10]} />
            <meshStandardMaterial color="#c9935c" roughness={0.85} />
          </mesh>
          <mesh castShadow position={[0, 1.08, 0.68]} rotation={[0.16, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.27, 1.08, 10]} />
            <meshStandardMaterial color="#d49e64" roughness={0.84} />
          </mesh>
          {/* Decorative red-and-gold neck collar + tiny brass camel bell */}
          <mesh position={[0, 0.92, 0.66]} rotation={[Math.PI / 2 + 0.16, 0, 0]}>
            <torusGeometry args={[0.24, 0.05, 6, 14]} />
            <meshStandardMaterial color="#dc2626" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.68, 0.88]}>
            <sphereGeometry args={[0.095, 7, 7]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Head cranium & elongated soft muzzle */}
          <group position={[0, 1.66, 0.86]}>
            <mesh castShadow scale={[0.8, 0.72, 1.15]}>
              <sphereGeometry args={[0.31, 11, 9]} />
              <meshStandardMaterial color="#d49e64" roughness={0.84} />
            </mesh>
            <mesh castShadow position={[0, -0.06, 0.44]} rotation={[Math.PI / 2 + 0.15, 0, 0]}>
              <cylinderGeometry args={[0.145, 0.21, 0.56, 9]} />
              <meshStandardMaterial color="#c48a52" roughness={0.86} />
            </mesh>
            {/* Tiny rounded ears */}
            {[-0.22, 0.22].map((ex) => (
              <mesh key={ex} position={[ex, 0.22, -0.14]} rotation={[0.2, 0, ex > 0 ? -0.35 : 0.35]}>
                <coneGeometry args={[0.075, 0.22, 6]} />
                <meshStandardMaterial color="#b98149" roughness={0.86} />
              </mesh>
            ))}
            {/* Dark glossy eyes */}
            {[-0.23, 0.23].map((ex) => (
              <mesh key={ex} position={[ex, 0.06, 0.14]}>
                <sphereGeometry args={[0.04, 6, 6]} />
                <meshStandardMaterial color="#181210" roughness={0.25} />
              </mesh>
            ))}
            {/* Red bridle halter */}
            <mesh position={[0, -0.03, 0.34]} rotation={[0.16, 0, 0]}>
              <torusGeometry args={[0.19, 0.028, 5, 12]} />
              <meshStandardMaterial color="#be123c" roughness={0.6} />
            </mesh>
          </group>
        </group>

        {/* Rider seated comfortably atop the hump saddle with flowing turquoise kurta & saffron safa */}
        <group position={[0, 3.62, -0.04]}>
          <mesh position={[0, 0.28, 0]} scale={[1.08, 1, 0.85]}>
            <cylinderGeometry args={[0.21, 0.25, 0.58, 10]} />
            <meshStandardMaterial color="#0d9488" roughness={0.64} />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <sphereGeometry args={[0.2, 10, 7]} />
            <meshStandardMaterial color="#0d9488" roughness={0.64} />
          </mesh>
          <mesh position={[0, 0.78, 0.01]}>
            <sphereGeometry args={[0.17, 10, 9]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.9, -0.01]} scale={[1.18, 0.62, 1.15]}>
            <sphereGeometry args={[0.185, 10, 8]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.55} />
          </mesh>
        </group>
        {blessed && (
          <mesh position={[0, 4.78, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.05, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** Sturdy shaggy Himalayan Yak mount for Kashmir/POJK, Ladakh, Uttarakhand, Sikkim & Arunachal */
export function YakRideModel({ walkPhaseRef, speedRef, saluteRef, blessed = false }: RideProps) {
  const bodyRef = useRef<Group>(null)
  const legRefs = useRef<(Group | null)[]>([])
  const tailRef = useRef<Group>(null)
  const shadowTex = useMemo(() => getSoftShadowTexture(), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const wp = walkPhaseRef.current ?? 0
    const spd = Math.min(1, (speedRef.current ?? 0) / 14)
    const hop = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.4) * Math.PI) * 0.4 : 0
    legRefs.current.forEach((leg, i) => {
      if (!leg) return
      const dir = i === 0 || i === 3 ? 1 : -1
      leg.rotation.x = Math.sin(wp) * 0.28 * spd * dir
    })
    if (bodyRef.current) {
      bodyRef.current.position.y = hop + Math.abs(Math.sin(wp)) * 0.09 * spd
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * 2.4 + wp * 0.4) * 0.2
    }
  })

  return (
    <group name="himalayan-yak-ride">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[3.6, 5.2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyRef}>
        {[
          [-0.56, 0.85],
          [0.56, 0.85],
          [-0.56, -0.85],
          [0.56, -0.85],
        ].map(([lx, lz], i) => (
          <group
            key={i}
            ref={(g) => {
              legRefs.current[i] = g
            }}
            position={[lx, 1.12, lz]}
          >
            <mesh castShadow position={[0, -0.5, 0]}>
              <cylinderGeometry args={[0.22, 0.165, 1.0, 8]} />
              <meshStandardMaterial color="#2b221e" roughness={0.94} />
            </mesh>
            <mesh castShadow position={[0, -1.04, 0.04]} scale={[1.12, 0.56, 1.28]}>
              <sphereGeometry args={[0.165, 8, 6]} />
              <meshStandardMaterial color="#52463f" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* Layered charcoal-brown highland torso & pronounced shoulder hump */}
        <mesh castShadow position={[0, 1.48, 0]} scale={[1.02, 0.96, 1.58]}>
          <sphereGeometry args={[1.02, 14, 11]} />
          <meshStandardMaterial color="#362b25" roughness={0.92} />
        </mesh>
        <mesh castShadow position={[0, 2.08, 0.46]} scale={[0.82, 0.66, 0.86]}>
          <sphereGeometry args={[0.76, 11, 8]} />
          <meshStandardMaterial color="#463730" roughness={0.94} />
        </mesh>
        {/* Shaggy lower coat skirt + thick rim-visible trailing tail tassel */}
        <mesh position={[0, 0.98, 0.04]} scale={[1.02, 1.0, 1.02]}>
          <boxGeometry args={[1.76, 0.72, 2.38]} />
          <meshStandardMaterial color="#241d19" roughness={0.95} />
        </mesh>
        <group ref={tailRef} position={[0, 1.46, -1.36]}>
          <mesh position={[0, -0.32, -0.22]} rotation={[0.45, 0, 0]}>
            <coneGeometry args={[0.28, 0.96, 8]} />
            <meshStandardMaterial color="#5c4b40" roughness={0.92} />
          </mesh>
          <mesh position={[0, -0.78, -0.44]}>
            <sphereGeometry args={[0.18, 8, 7]} />
            <meshStandardMaterial color="#786355" roughness={0.94} />
          </mesh>
        </group>
        {/* Tibetan/Ladakhi crimson prayer saddle blanket with gold trim & corner tassels */}
        <mesh position={[0, 2.28, -0.1]}>
          <boxGeometry args={[1.54, 0.22, 1.38]} />
          <meshStandardMaterial color="#991b1b" roughness={0.68} />
        </mesh>
        <mesh position={[0, 2.16, -0.1]}>
          <boxGeometry args={[1.62, 0.08, 1.48]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.58} roughness={0.34} />
        </mesh>
        {[-0.78, 0.78].map((tx) =>
          [-0.68, 0.68].map((tz) => (
            <mesh key={`yt-${tx}-${tz}`} position={[tx, 2.02, tz - 0.1]}>
              <sphereGeometry args={[0.09, 6, 6]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.55} />
            </mesh>
          )),
        )}
        <group position={[0, 2.38, -0.1]}>
          <mesh position={[0, 0.28, 0]} scale={[1.08, 1, 0.85]}>
            <cylinderGeometry args={[0.21, 0.27, 0.58, 10]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.6, 0]}>
            <sphereGeometry args={[0.2, 9, 7]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <sphereGeometry args={[0.175, 10, 9]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.92, -0.02]} scale={[1.15, 0.64, 1.15]}>
            <sphereGeometry args={[0.195, 10, 8]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.55} />
          </mesh>
        </group>
        {/* Head, red collar, brass neck bell & curved white horns */}
        <mesh castShadow position={[0, 1.82, 1.38]} scale={[0.92, 0.96, 1.08]}>
          <sphereGeometry args={[0.58, 12, 10]} />
          <meshStandardMaterial color="#27272a" roughness={0.94} />
        </mesh>
        <mesh position={[0, 1.62, 1.88]} scale={[0.7, 0.6, 0.7]}>
          <sphereGeometry args={[0.38, 9, 7]} />
          <meshStandardMaterial color="#3f3f46" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.5, 1.24]} rotation={[Math.PI / 2 - 0.35, 0, 0]}>
          <torusGeometry args={[0.48, 0.08, 6, 14]} />
          <meshStandardMaterial color="#dc2626" roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.16, 1.52]}>
          <sphereGeometry args={[0.18, 8, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
        </mesh>
        {[-0.56, 0.56].map((hx) => (
          <mesh key={hx} position={[hx, 2.24, 1.32]} rotation={[0.24, 0, hx > 0 ? -0.96 : 0.96]}>
            <coneGeometry args={[0.11, 1.08, 8]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.62} />
          </mesh>
        ))}
        {blessed && (
          <mesh position={[0, 3.55, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.05, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** Graceful coastal Spinner Dolphin mount gliding & leaping over the Arabian Sea, Indian Ocean & Bay of Bengal */
export function DolphinRideModel({ speedRef, saluteRef, blessed = false }: RideProps) {
  const bodyRef = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const wakeRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const spd = Math.min(1, (speedRef.current ?? 0) / 22)
    const leap = saluteRef.current > 0 ? Math.sin(Math.min(1, saluteRef.current / 1.2) * Math.PI) * 2.2 : 0
    if (bodyRef.current) {
      bodyRef.current.position.y = 0.25 + leap + Math.sin(t * 3.4) * 0.18
      bodyRef.current.rotation.x = Math.cos(t * 3.4) * (0.09 + spd * 0.09)
    }
    if (tailRef.current) {
      tailRef.current.rotation.x = Math.sin(t * (5.2 + spd * 4.5)) * 0.32
    }
    if (wakeRef.current) {
      const s = 0.95 + Math.sin(t * 6) * 0.12 + spd * 0.25
      wakeRef.current.scale.set(s, 1, s)
    }
  })

  return (
    <group name="coastal-dolphin-ride">
      {/* Sparkling frothy surface wake halo */}
      <mesh ref={wakeRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, -0.4]}>
        <ringGeometry args={[1.1, 1.95, 24]} />
        <meshBasicMaterial color="#e0f7fa" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <group ref={bodyRef}>
        {/* Sleek hydro-dynamic sapphire-slate body */}
        <mesh castShadow scale={[0.68, 0.62, 2.25]}>
          <sphereGeometry args={[0.92, 16, 12]} />
          <meshStandardMaterial color="#475569" roughness={0.22} metalness={0.32} />
        </mesh>
        <mesh position={[0, -0.22, 0.15]} scale={[0.52, 0.34, 1.85]}>
          <sphereGeometry args={[0.88, 12, 10]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.28} />
        </mesh>
        {/* Streamlined rostrum beak */}
        <mesh position={[0, -0.06, 2.28]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.19, 0.88, 10]} />
          <meshStandardMaterial color="#64748b" roughness={0.24} />
        </mesh>
        {/* Curved dorsal fin */}
        <mesh position={[0, 0.68, -0.15]} rotation={[-0.45, 0, 0]}>
          <coneGeometry args={[0.28, 0.88, 7]} />
          <meshStandardMaterial color="#334155" roughness={0.26} />
        </mesh>
        {/* Flanking pectoral flippers */}
        {[-0.68, 0.68].map((fx) => (
          <mesh key={fx} position={[fx, -0.22, 0.55]} rotation={[0.2, fx > 0 ? -0.55 : 0.55, fx > 0 ? -0.5 : 0.5]}>
            <boxGeometry args={[0.92, 0.1, 0.42]} />
            <meshStandardMaterial color="#475569" roughness={0.26} />
          </mesh>
        ))}
        {/* Rider joyfully perched behind the dorsal fin */}
        <group position={[0, 0.65, -0.55]}>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.18, 0.24, 0.54, 10]} />
            <meshStandardMaterial color={royal.saffronSilk} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.66, 0]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshStandardMaterial color="#8d5524" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.78, -0.02]}>
            <sphereGeometry args={[0.19, 10, 8]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.52} />
          </mesh>
        </group>
        {/* Articulated horizontal tail flukes */}
        <group ref={tailRef} position={[0, 0, -1.95]}>
          <mesh position={[0, 0, -0.2]} scale={[2.2, 0.15, 0.72]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.26} />
          </mesh>
        </group>
        {blessed && (
          <mesh position={[0, 1.75, -0.55]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.0, 0.032, 8, 30]} />
            <meshStandardMaterial color={royal.goldBright} emissive={royal.gold} emissiveIntensity={1.2} />
          </mesh>
        )}
      </group>
    </group>
  )
}
