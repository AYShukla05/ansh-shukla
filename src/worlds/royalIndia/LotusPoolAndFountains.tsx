import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { getAmalakaGeometry, getKalashaFinialGeometry, getSamvaranaRoofGeometry } from './indianShapes'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'
import { useRoyalStore } from './royalStore'

/** Towering brass Deepstambh temple lamp pillar framing the open Sun-Chariot plaza */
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
    <group position={[x, 0.08, z]}>
      <mesh castShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.72, 1.0, 0.9, 8]} />
        <meshStandardMaterial color={royal.sandstone} roughness={0.75} />
      </mesh>
      <mesh castShadow position={[0, 3.0, 0]}>
        <cylinderGeometry args={[0.24, 0.52, 5.0, 10]} />
        <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.26} />
      </mesh>
      {[1.5, 2.55, 3.6, 4.65].map((ly, ti) => (
        <group key={ti} position={[0, ly, 0]}>
          <mesh>
            <torusGeometry args={[0.82 - ti * 0.13, 0.07, 6, 16]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.2} />
          </mesh>
          {[0, 1, 2, 3].map((k) => {
            const a = (k / 4) * Math.PI * 2 + ti * 0.4
            const r = 0.82 - ti * 0.13
            return (
              <mesh key={k} position={[Math.cos(a) * r, 0.18, Math.sin(a) * r]}>
                <sphereGeometry args={[0.12, 6, 6]} />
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
      <mesh position={[0, 5.9, 0]}>
        <coneGeometry args={[0.22, 0.68, 8]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
      </mesh>
    </group>
  )
}

/**
 * Open, walkable Sun-Chariot Heritage Plaza replacing the old rectangular central pond —
 * letting India's 7 sacred flowing rivers become the unmistakable water identity of the world!
 */
export function LotusPoolAndFountains() {
  const textures = useMemo(() => getRoyalTextures(), [])
  const roofGeo = useMemo(() => getSamvaranaRoofGeometry(), [])
  const amalakaGeo = useMemo(() => getAmalakaGeometry(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])
  const wheelLRef = useRef<Mesh>(null)
  const wheelRRef = useRef<Mesh>(null)
  const rippleRef = useRef<Group>(null)
  const floatingDiyas = useRoyalStore((s) => s.floatingDiyas)
  const userDiyaGroupRef = useRef<Group>(null)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    if (wheelLRef.current) wheelLRef.current.rotation.y += dt * 0.25
    if (wheelRRef.current) wheelRRef.current.rotation.y += dt * 0.25
    if (rippleRef.current) {
      const mood = useRoyalStore.getState().weatherMood
      const moodGain = mood === 'diwali' ? 0.55 : mood === 'sunset' ? 0.42 : mood === 'monsoon' ? 0.36 : 0.24
      rippleRef.current.children.forEach((child, i) => {
        const phase = (t * 0.22 + i * 0.5) % 1
        const s = 0.92 + phase * 0.26
        child.scale.set(s, s, 1)
        const mat = (child as Mesh).material as { opacity?: number } | undefined
        if (mat && typeof mat.opacity === 'number') {
          mat.opacity = moodGain * Math.sin(phase * Math.PI)
        }
      })
    }
    if (userDiyaGroupRef.current) {
      userDiyaGroupRef.current.children.forEach((child, i) => {
        child.position.y = 0.32 + Math.sin(t * 2.1 + i) * 0.03
        child.position.x += Math.sin(t * 0.6 + i * 1.3) * dt * 0.14
        child.position.z += Math.cos(t * 0.5 + i * 1.1) * dt * 0.1
      })
    }
  })

  return (
    <group name="open-sun-chariot-plaza">
      {/* Compact circular sandstone & carved lotus medallion grounding the Golden Sun-Chariot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 3]} receiveShadow>
        <circleGeometry args={[10.8, 48]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.08}
          color="#d9c3a2"
          roughness={0.78}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 3]} receiveShadow>
        <circleGeometry args={[8.4, 48]} />
        <meshStandardMaterial map={textures.rangoli} transparent roughness={0.48} metalness={0.1} />
      </mesh>

      {/* Low circular golden marigold curb ring around the chariot dais */}
      <mesh position={[0, 0.14, 3]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[10.55, 0.22, 8, 48]} />
        <meshStandardMaterial color="#b9834e" roughness={0.8} />
      </mesh>
      {/* Animated golden shimmer ripple halos expanding around the Sun-Chariot plaza */}
      <group ref={rippleRef} position={[0, 0.055, 3]}>
        {[0, 1].map((ri) => (
          <mesh key={ri} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[10.65, 11.15, 48]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Central Golden Sun-Chariot Dais with twin rotating carved Konark wheels */}
      <group position={[0, 0.12, 3]}>
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[7.2, 1.0, 9.6]} />
          <meshStandardMaterial color={royal.kalingaOchre} roughness={0.68} />
        </mesh>
        <mesh castShadow position={[0, 1.15, 0]}>
          <boxGeometry args={[6.2, 0.35, 8.4]} />
          <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.26} />
        </mesh>
        <mesh ref={wheelLRef} position={[-3.85, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.65, 0.38, 20]} />
          <meshStandardMaterial map={textures.konarkWheel} roughness={0.65} />
        </mesh>
        <mesh ref={wheelRRef} position={[3.85, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.65, 1.65, 0.38, 20]} />
          <meshStandardMaterial map={textures.konarkWheel} roughness={0.65} />
        </mesh>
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
        <group position={[0, 2.7, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.82, 0]}>
            <ringGeometry args={[0.65, 1.55, 24]} />
            <meshBasicMaterial color="#9f1239" transparent opacity={0.34} side={2} depthWrite={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.18, 0.07, 6, 20]} />
            <meshStandardMaterial color="#7c2d12" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.96, 0]} />
            <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={1.35} metalness={0.78} roughness={0.18} />
          </mesh>
        </group>
      </group>

      {/* Four slender brass Deepstambh lamp pillars ringing the circular courtyard */}
      {[
        [-8.6, -5.6],
        [8.6, -5.6],
        [-8.6, 11.6],
        [8.6, 11.6],
      ].map(([bx, bz], i) => (
        <DeepstambhPillar key={i} x={bx} z={bz} idx={i} />
      ))}

      {/* User-released glowing floating lotus-diyas placed directly on any of India's flowing rivers */}
      <group ref={userDiyaGroupRef}>
        {floatingDiyas.map((d) => (
          <group key={d.id} position={[d.x, 0.32, d.z]}>
            <mesh>
              <cylinderGeometry args={[0.42, 0.28, 0.16, 10]} />
              <meshStandardMaterial color="#ec4899" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <sphereGeometry args={[0.16, 8, 8]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={3.4} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
