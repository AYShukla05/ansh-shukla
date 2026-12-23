import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { royal } from './palette'
import { getTerrainHeight } from './terrainHeight'

/**
 * Authentic Gujarat Heritage Cluster (zero Mughal/Islamic architecture):
 *  - Modhera / Rani ki Vav–inspired stepped sandstone Kund stepwell & solar Torana arch
 *  - Colorful Kutchi Bhunga circular painted huts with conical thatched roofs beside the Rann
 *  - Gir Forest golden-grassland sanctuary with umbrella acacia & sculpted Asiatic Lions
 *  - Soaring bronze Monument of Unity silhouette on the Narmada river bank
 *  - Vibrant Uttarayan diamond kites fluttering in the Gujarat sky
 */
export function GujaratHeritage() {
  const kitesRef = useRef<Group>(null)

  const positions = useMemo(() => {
    const stepwellY = Math.max(0, getTerrainHeight(-82, -13))
    const girY = Math.max(0, getTerrainHeight(-82, -3))
    const unityY = Math.max(0, getTerrainHeight(-52, 2))
    const bhungas = [
      { x: -94, z: -18, r: 2.0, color: '#fdf4e3', band: '#be123c' },
      { x: -92, z: -25, r: 1.7, color: '#fff8ec', band: '#0d9488' },
      { x: -90, z: -21, r: 1.85, color: '#fef3c7', band: '#d97706' },
    ].map((b) => ({ ...b, y: Math.max(0, getTerrainHeight(b.x, b.z)) }))
    return { stepwellY, girY, unityY, bhungas }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!kitesRef.current) return
    kitesRef.current.children.forEach((k, i) => {
      k.position.y += Math.sin(t * 1.9 + i * 1.7) * 0.006
      k.rotation.z = Math.sin(t * 2.2 + i * 1.3) * 0.16
      k.rotation.x = Math.cos(t * 1.4 + i) * 0.09
    })
  })

  return (
    <group name="gujarat-heritage-cluster">
      {/* 1. Modhera / Rani ki Vav Carved Sandstone Stepwell (Kund) & Solar Torana Arch */}
      <group position={[-82, positions.stepwellY, -13]} rotation={[0, 0.35, 0]} name="gujarat-modhera-stepwell">
        {/* Outer plinth platform */}
        <mesh receiveShadow position={[0, 0.16, 0]}>
          <boxGeometry args={[12.8, 0.36, 12.8]} />
          <meshStandardMaterial color="#d9a566" roughness={0.86} />
        </mesh>
        {/* Stepped concentric geometric sandstone tiers descending toward sacred Kund pool */}
        {[
          { s: 10.6, y: 0.36, c: '#c88d50' },
          { s: 8.8, y: 0.16, c: '#b87c42' },
          { s: 7.0, y: -0.02, c: '#a46b36' },
        ].map((tier, ti) => (
          <mesh key={ti} receiveShadow position={[0, tier.y, 0]}>
            <boxGeometry args={[tier.s, 0.32, tier.s]} />
            <meshStandardMaterial color={tier.c} roughness={0.88} />
          </mesh>
        ))}
        {/* Shimmering emerald-turquoise sacred stepwell Kund water */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.18, 0]}>
          <planeGeometry args={[5.4, 5.4]} />
          <meshStandardMaterial
            color="#0e8c9e"
            emissive="#0e7490"
            emissiveIntensity={0.14}
            roughness={0.16}
            metalness={0.42}
          />
        </mesh>
        {/* Corner miniature Solanki sandstone shrines */}
        {[
          [-5.2, -5.2],
          [5.2, -5.2],
          [-5.2, 5.2],
          [5.2, 5.2],
        ].map(([sx, sz], si) => (
          <group key={si} position={[sx, 0.34, sz]}>
            <mesh castShadow position={[0, 1.0, 0]}>
              <boxGeometry args={[1.6, 2.0, 1.6]} />
              <meshStandardMaterial color="#d69c5d" roughness={0.82} />
            </mesh>
            <mesh castShadow position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[1.35, 1.4, 4]} />
              <meshStandardMaterial color="#b9753c" roughness={0.78} flatShading />
            </mesh>
            <mesh position={[0, 3.55, 0]}>
              <sphereGeometry args={[0.2, 8, 8]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.22} />
            </mesh>
          </group>
        ))}
        {/* Iconic Modhera carved Kirti Torana gateway arch framing the south edge */}
        <group position={[0, 0.34, 6.2]}>
          {[-2.4, 2.4].map((px) => (
            <group key={px} position={[px, 0, 0]}>
              <mesh castShadow position={[0, 2.4, 0]}>
                <cylinderGeometry args={[0.38, 0.48, 4.8, 8]} />
                <meshStandardMaterial color="#d49a5a" roughness={0.8} />
              </mesh>
              <mesh position={[0, 4.9, 0]}>
                <boxGeometry args={[1.15, 0.45, 1.15]} />
                <meshStandardMaterial color="#b8763a" roughness={0.8} />
              </mesh>
            </group>
          ))}
          <mesh castShadow position={[0, 5.2, 0]}>
            <boxGeometry args={[6.2, 0.55, 0.92]} />
            <meshStandardMaterial color="#c98948" roughness={0.78} />
          </mesh>
          <mesh position={[0, 5.95, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[2.1, 0.24, 6, 16, Math.PI]} />
            <meshStandardMaterial color="#e0aa6b" roughness={0.76} />
          </mesh>
        </group>
      </group>

      {/* 2. Colorful Kutchi Bhunga Village (circular painted mud-mirror huts beside Rann of Kutch) */}
      <group name="gujarat-kutchi-bhungas">
        {positions.bhungas.map((b, bi) => (
          <group key={bi} position={[b.x, b.y - 0.12, b.z]}>
            <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
              <cylinderGeometry args={[b.r, b.r * 1.05, 2.2, 14]} />
              <meshStandardMaterial color={b.color} roughness={0.88} />
            </mesh>
            {/* Geometric Kutchi terracotta painted decorative band */}
            <mesh position={[0, 0.55, 0]}>
              <cylinderGeometry args={[b.r * 1.03, b.r * 1.06, 0.52, 14]} />
              <meshStandardMaterial color={b.band} roughness={0.82} />
            </mesh>
            {/* Conical golden bajra-thatch roof */}
            <mesh castShadow position={[0, 2.95, 0]}>
              <coneGeometry args={[b.r * 1.32, 1.95, 14]} />
              <meshStandardMaterial color="#c99f52" roughness={0.94} />
            </mesh>
            {/* Tiny dark doorway arch */}
            <mesh position={[0, 0.72, b.r * 0.98]}>
              <boxGeometry args={[0.72, 1.25, 0.16]} />
              <meshStandardMaterial color="#4a2c17" roughness={0.88} />
            </mesh>
            {/* Shimmering Lippan mirror-work dot accents */}
            {[0.8, 1.6, 2.4, 3.8, 4.6, 5.4].map((ang, ai) => (
              <mesh
                key={ai}
                position={[Math.sin(ang) * (b.r + 0.04), 1.45, Math.cos(ang) * (b.r + 0.04)]}
              >
                <sphereGeometry args={[0.1, 6, 6]} />
                <meshStandardMaterial color="#f8fafc" metalness={0.85} roughness={0.18} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* 3. Gir Forest Golden Savanna & Asiatic Lion Sanctuary */}
      <group position={[-82, positions.girY, -3]} name="gujarat-gir-sanctuary">
        {/* Golden dry-grass savanna patch */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
          <circleGeometry args={[7.4, 20]} />
          <meshStandardMaterial color="#bda055" roughness={0.94} />
        </mesh>
        {/* Flat-topped Gir umbrella acacia tree */}
        <group position={[-2.2, 0, -1.6]}>
          <mesh castShadow position={[0, 2.1, 0]} rotation={[0, 0, 0.08]}>
            <cylinderGeometry args={[0.24, 0.36, 4.2, 7]} />
            <meshStandardMaterial color="#593a24" roughness={0.92} />
          </mesh>
          <mesh castShadow position={[0.25, 4.3, 0]} scale={[2.8, 0.45, 2.2]}>
            <sphereGeometry args={[1.15, 10, 7]} />
            <meshStandardMaterial color="#5c7d36" roughness={0.88} />
          </mesh>
          <mesh position={[-1.4, 3.9, 0.6]} scale={[1.6, 0.38, 1.4]}>
            <sphereGeometry args={[0.95, 8, 6]} />
            <meshStandardMaterial color="#4a6b2b" roughness={0.9} />
          </mesh>
        </group>
        {/* Pair of stylized sculpted golden Asiatic Lions resting in the sanctuary */}
        {[
          { x: 1.6, z: 0.9, ry: 0.45, mane: true, s: 1.0 },
          { x: 3.1, z: -0.6, ry: -0.7, mane: false, s: 0.88 },
        ].map((l, li) => (
          <group key={li} position={[l.x, 0.04, l.z]} rotation={[0, l.ry, 0]} scale={[l.s, l.s, l.s]}>
            <mesh castShadow position={[0, 0.52, 0]} scale={[0.72, 0.68, 1.45]}>
              <sphereGeometry args={[0.68, 8, 8]} />
              <meshStandardMaterial color="#d49e47" roughness={0.78} />
            </mesh>
            {l.mane && (
              <mesh castShadow position={[0, 0.82, 0.86]}>
                <dodecahedronGeometry args={[0.56, 0]} />
                <meshStandardMaterial color="#78421a" roughness={0.92} flatShading />
              </mesh>
            )}
            <mesh castShadow position={[0, 0.86, 1.12]}>
              <sphereGeometry args={[0.32, 7, 7]} />
              <meshStandardMaterial color="#d9a854" roughness={0.76} />
            </mesh>
            {[-0.24, 0.24].map((px) => (
              <mesh key={px} position={[px, 0.16, 0.92]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.11, 0.13, 0.85, 6]} />
                <meshStandardMaterial color="#c9933c" roughness={0.82} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* 4. Soaring Bronze Monument of Unity Silhouette (Narmada River Bank, South Gujarat) */}
      <group position={[-52, positions.unityY, 2]} rotation={[0, 0.62, 0]} name="gujarat-unity-monument">
        {/* Stepped stone river-island pedestal */}
        <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
          <cylinderGeometry args={[3.4, 4.4, 2.4, 12]} />
          <meshStandardMaterial color="#8c8073" roughness={0.86} />
        </mesh>
        <mesh castShadow position={[0, 3.6, 0]}>
          <boxGeometry args={[4.2, 2.8, 3.4]} />
          <meshStandardMaterial color="#6e655c" roughness={0.84} />
        </mesh>
        {/* Monumental stylized draped bronze figure rising gracefully */}
        <mesh castShadow position={[0, 9.2, 0]}>
          <cylinderGeometry args={[1.15, 1.65, 8.6, 10]} />
          <meshStandardMaterial color="#7a5330" metalness={0.58} roughness={0.44} />
        </mesh>
        <mesh castShadow position={[0, 13.9, 0]} scale={[1.38, 0.72, 0.82]}>
          <boxGeometry args={[2.1, 2.4, 1.6]} />
          <meshStandardMaterial color="#8c6038" metalness={0.6} roughness={0.42} />
        </mesh>
        {/* Sculpted bronze neck connecting shoulders & head cleanly */}
        <mesh castShadow position={[0, 14.85, 0.04]}>
          <cylinderGeometry args={[0.42, 0.56, 1.0, 10]} />
          <meshStandardMaterial color="#875c36" metalness={0.6} roughness={0.42} />
        </mesh>
        <mesh castShadow position={[0, 15.65, 0.1]}>
          <sphereGeometry args={[0.88, 12, 10]} />
          <meshStandardMaterial color="#96683e" metalness={0.62} roughness={0.4} />
        </mesh>
      </group>

      {/* 5. Vibrant Uttarayan Gujarat Festival Kites fluttering over Kutch & Modhera */}
      <group ref={kitesRef} name="gujarat-uttarayan-kites">
        {[
          { x: -86, y: 18, z: -20, c: '#f97316' },
          { x: -78, y: 22, z: -12, c: '#ec4899' },
          { x: -94, y: 20, z: -15, c: '#eab308' },
          { x: -84, y: 26, z: -8, c: '#06b6d4' },
          { x: -72, y: 19, z: -24, c: '#ef4444' },
        ].map((k, ki) => (
          <group key={ki} position={[k.x, k.y, k.z]} rotation={[0.25, ki * 0.4, 0.2]}>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[1.55, 1.55, 0.06]} />
              <meshStandardMaterial color={k.c} roughness={0.65} emissive={k.c} emissiveIntensity={0.22} />
            </mesh>
            {/* Long kite tail ribbon */}
            <mesh position={[0, -1.75, 0]} rotation={[0, 0, 0.12]}>
              <planeGeometry args={[0.28, 1.6]} />
              <meshBasicMaterial color={k.c} transparent opacity={0.85} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
