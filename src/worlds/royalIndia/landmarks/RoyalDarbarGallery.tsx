import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group, type MeshStandardMaterial } from 'three'
import { projects } from '../../../content/projects'
import { getDistrict } from '../districtLayout'
import { elephantState } from '../elephantState'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'
import { useRoyalStore } from '../royalStore'

/**
 * Hawa Mahal & Palace of Rajasthan, Jaipur (Projects) — Immediately iconic
 * 5-story terracotta-pink honeycomb palace facade with white lace borders,
 * rhythmic curved jharokha bays, scalloped domes, and 3 colorful silk Shamiana
 * project kiosks across its marble court (1 per project in `projects.ts`).
 */
export function RoyalDarbarGallery() {
  const district = getDistrict('project')
  const textures = useMemo(() => getRoyalTextures(), [])
  const windowRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const lanternRef = useRef<Group>(null)

  const count = Math.max(1, projects.length)
  const spacing = 5.6
  const startX = -((count - 1) * spacing) / 2

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (lanternRef.current) {
      lanternRef.current.children.forEach((l, i) => {
        l.rotation.z = Math.sin(t * 2.1 + i * 1.4) * 0.12
      })
    }
    const mood = useRoyalStore.getState().weatherMood
    const glow = mood === 'diwali' ? 2.4 : mood === 'sunset' ? 1.5 : mood === 'monsoon' ? 1.15 : 0.42
    for (const m of windowRefs.current) {
      if (m) m.emissiveIntensity += (glow - m.emissiveIntensity) * 0.08
    }

    const ex = elephantState.position.x
    const ez = elephantState.position.z
    const distToGallery = Math.hypot(ex - district.position[0], ez - district.position[1])
    const store = useRoyalStore.getState()
    if (distToGallery > district.triggerRadius) {
      if (store.nearProjectIndex !== null) store.setNearProject(null, null)
      return
    }
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < count; i++) {
      const bayLocalX = startX + i * spacing
      const bx =
        district.position[0] +
        Math.cos(district.facingYaw) * bayLocalX +
        Math.sin(district.facingYaw) * 4.5
      const bz =
        district.position[1] -
        Math.sin(district.facingYaw) * bayLocalX +
        Math.cos(district.facingYaw) * 4.5
      const d = Math.hypot(ex - bx, ez - bz)
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    if (store.nearProjectIndex !== bestIdx) {
      store.setNearProject(bestIdx, projects[bestIdx]?.title ?? null)
    }
  })

  // Iconic stepped 5-tier pyramidal honeycomb silhouette of Jaipur's Hawa Mahal
  const stories = [
    { y: 3.1, w: 19.6, h: 3.6, cols: 7, d: 3.4 },
    { y: 6.5, w: 17.6, h: 3.1, cols: 6, d: 3.0 },
    { y: 9.4, w: 14.8, h: 2.8, cols: 5, d: 2.6 },
    { y: 12.0, w: 10.6, h: 2.5, cols: 3, d: 2.2 },
    { y: 14.3, w: 6.2, h: 2.2, cols: 2, d: 1.9 },
  ]

  let winIdx = 0

  return (
    <group
      position={[district.position[0], 0, district.position[1]]}
      rotation={[0, district.facingYaw, 0]}
      name="landmark-project"
    >
      {/* Broad marble courtyard terrace */}
      <mesh castShadow receiveShadow position={[0, 0.55, 0.8]}>
        <boxGeometry args={[22.8, 1.1, 13.8]} />
        <meshStandardMaterial color={royal.jaipurTerracotta} roughness={0.78} />
      </mesh>
      <mesh receiveShadow position={[0, 1.15, 0.8]}>
        <boxGeometry args={[21.4, 0.14, 12.6]} />
        <meshStandardMaterial map={textures.marble} roughness={0.44} />
      </mesh>

      {/* ICONIC HAWA MAHAL PYRAMIDAL PINK HONEYCOMB FACADE */}
      <group position={[0, 0, -3.6]}>
        {stories.map((st, si) => (
          <group key={si} position={[0, st.y, 0]}>
            {/* Terracotta pink carved story block */}
            <mesh castShadow>
              <boxGeometry args={[st.w, st.h, st.d]} />
              <meshStandardMaterial color={si % 2 === 0 ? '#d86655' : '#cf5847'} roughness={0.68} />
            </mesh>
            {/* Signature crisp Jaipur white-lime lace cornice trim */}
            <mesh position={[0, st.h / 2, 0.08]}>
              <boxGeometry args={[st.w + 0.5, 0.28, st.d + 0.35]} />
              <meshStandardMaterial color="#fbf2e5" roughness={0.55} />
            </mesh>
            {/* Projecting curved octagonal jharokha honeycomb windows */}
            {Array.from({ length: st.cols }, (_, ci) => {
              const x = -((st.cols - 1) * 2.45) / 2 + ci * 2.45
              const idx = winIdx++
              return (
                <group key={ci} position={[x, 0, st.d / 2 + 0.28]}>
                  <mesh>
                    <cylinderGeometry args={[0.72, 0.72, st.h - 0.65, 6]} />
                    <meshStandardMaterial color="#f5d5c8" roughness={0.58} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.56]}>
                    <boxGeometry args={[0.84, st.h - 1.25, 0.16]} />
                    <meshStandardMaterial color="#3b150c" roughness={0.92} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.65]}>
                    <boxGeometry args={[0.64, st.h - 1.5, 0.08]} />
                    <meshStandardMaterial
                      ref={(m) => {
                        windowRefs.current[idx] = m
                      }}
                      color="#5c200e"
                      emissive="#f59e0b"
                      emissiveIntensity={0.42}
                    />
                  </mesh>
                  <mesh position={[0, -((st.h - 1.25) * 0.5) - 0.08, 0.69]}>
                    <boxGeometry args={[0.98, 0.14, 0.16]} />
                    <meshStandardMaterial color="#fbf2e5" roughness={0.5} />
                  </mesh>
                  {/* Curved chhatri hood over every window */}
                  <mesh position={[0, (st.h - 0.65) / 2 + 0.16, 0.08]} scale={[1.05, 0.48, 0.85]}>
                    <sphereGeometry args={[0.8, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                    <meshStandardMaterial color="#b94235" roughness={0.6} />
                  </mesh>
                </group>
              )
            })}
          </group>
        ))}
        {/* Crowning stepped Jaipur sandstone chhatri crest & golden kalashas */}
        <mesh castShadow position={[0, 16.05, 0]}>
          <boxGeometry args={[5.4, 0.65, 2.5]} />
          <meshStandardMaterial color="#d48954" roughness={0.62} />
        </mesh>
        <mesh castShadow position={[0, 16.65, 0]}>
          <boxGeometry args={[3.9, 0.62, 1.9]} />
          <meshStandardMaterial color="#c97446" roughness={0.58} />
        </mesh>
        {[-1.5, 0, 1.5].map((kx) => (
          <mesh key={kx} position={[kx, 17.45 - Math.abs(kx) * 0.14, 0]}>
            <coneGeometry args={[0.16, 0.78, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
        ))}
      </group>

      {/* Resting decorated Rajasthani Camel flanking the palace courtyard */}
      <group position={[-10.2, 1.2, 4.4]} rotation={[0, 0.75, 0]}>
        <mesh castShadow position={[0, 1.05, 0]} scale={[0.85, 0.8, 1.45]}>
          <sphereGeometry args={[0.92, 12, 10]} />
          <meshStandardMaterial color="#c88d55" roughness={0.88} />
        </mesh>
        <mesh castShadow position={[0, 1.9, 0]}>
          <sphereGeometry args={[0.62, 10, 8]} />
          <meshStandardMaterial color="#c88d55" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.78, 0]}>
          <boxGeometry args={[1.15, 0.42, 1.25]} />
          <meshStandardMaterial map={textures.brocade} roughness={0.72} />
        </mesh>
        <mesh castShadow position={[0, 2.15, 1.35]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.34, 1.6, 8]} />
          <meshStandardMaterial color="#c88d55" roughness={0.88} />
        </mesh>
        <mesh castShadow position={[0, 2.85, 1.85]} scale={[0.8, 0.75, 1.35]}>
          <sphereGeometry args={[0.38, 10, 8]} />
          <meshStandardMaterial color="#b97f4a" roughness={0.88} />
        </mesh>
      </group>

      {/* Dynamic Individual Project Displays inside the Palace Forecourt */}
      <group ref={lanternRef}>
        {projects.map((p, i) => {
          const bx = startX + i * spacing
          return (
            <group key={p.title} position={[bx, 1.2, 3.0]}>
              <mesh castShadow position={[0, 1.65, -1.2]}>
                <cylinderGeometry args={[0.14, 0.16, 3.3, 6]} />
                <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh castShadow position={[0, 1.65, 1.2]}>
                <cylinderGeometry args={[0.14, 0.16, 3.3, 6]} />
                <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh castShadow position={[0, 3.35, 0]} rotation={[0.18, 0, 0]}>
                <boxGeometry args={[4.2, 0.14, 2.8]} />
                <meshStandardMaterial map={textures.bandhaniAwning} roughness={0.82} />
              </mesh>
              <mesh position={[0, 2.6, 0.9]}>
                <sphereGeometry args={[0.26, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
              </mesh>
              <mesh castShadow position={[0, 0.65, 0]}>
                <boxGeometry args={[3.2, 0.95, 1.4]} />
                <meshStandardMaterial color={royal.woodTeak} roughness={0.84} />
              </mesh>
              <mesh position={[0, 1.45, 0]}>
                <cylinderGeometry args={[0.42, 0.28, 0.78, 10]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.16} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}
