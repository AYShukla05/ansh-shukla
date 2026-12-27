import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, type Group } from 'three'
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
    const stepwellY = Math.max(0, getTerrainHeight(-68, -28))
    const girY = Math.max(0, getTerrainHeight(-84, 4))
    const unityY = Math.max(0, getTerrainHeight(-50, -8))
    const bhungas = [
      { x: -96, z: -22, r: 2.0, color: '#fdf4e3', band: '#be123c' },
      { x: -94, z: -29, r: 1.7, color: '#fff8ec', band: '#0d9488' },
      { x: -91, z: -25, r: 1.85, color: '#fef3c7', band: '#d97706' },
    ].map((b) => ({ ...b, y: Math.max(0, getTerrainHeight(b.x, b.z)) }))
    return { stepwellY, girY, unityY, bhungas }
  }, [])

  const modheraSignTex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#3b2110'
      ctx.fillRect(0, 0, 512, 128)
      ctx.strokeStyle = '#eab308'
      ctx.lineWidth = 8
      ctx.strokeRect(8, 8, 496, 112)
      ctx.fillStyle = '#fef3c7'
      ctx.font = 'bold 38px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.fillText('MODHERA SUN TEMPLE', 256, 60)
      ctx.fillStyle = '#fbbf24'
      ctx.font = '600 22px system-ui, sans-serif'
      ctx.fillText('1026 CE · SOLANKI DYNASTY · GUJARAT', 256, 98)
    }
    return new CanvasTexture(canvas)
  }, [])

  useEffect(() => () => modheraSignTex.dispose(), [modheraSignTex])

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
      {/* 1. Sun Temple, Modhera (1026 CE Solanki Architecture) — Grand Shikhara, Sabha Mandapa, Surya Kund & Kirti Torana */}
      <group position={[-68, positions.stepwellY, -28]} rotation={[0, 0.35, 0]} name="gujarat-modhera-sun-temple">
        {/* Heroic Sun Temple Sanctum (Garbhagriha) + Pillared Sabha Mandapa rising behind the sacred Kund */}
        <group position={[0, 0.25, -7.2]}>
          {/* Carved Jagati raised sandstone platform */}
          <mesh castShadow receiveShadow position={[0, 0.7, 0]}>
            <boxGeometry args={[10.4, 1.4, 12.6]} />
            <meshStandardMaterial color="#c98e4e" roughness={0.86} />
          </mesh>
          <mesh receiveShadow position={[0, 1.48, 0]}>
            <boxGeometry args={[9.8, 0.28, 12.0]} />
            <meshStandardMaterial color="#e0aa6b" roughness={0.82} />
          </mesh>
          {/* Broad ceremonial stairway leading down toward the Surya Kund */}
          <mesh receiveShadow position={[0, 0.6, 6.7]}>
            <boxGeometry args={[3.4, 1.0, 1.8]} />
            <meshStandardMaterial color="#b97d42" roughness={0.86} />
          </mesh>

          {/* Fluted-pillar Sabha Mandapa (Assembly Hall) with Samvarana stepped lotus dome */}
          <group position={[0, 1.6, 3.0]}>
            {[-2.8, -0.95, 0.95, 2.8].map((px) =>
              [-1.8, 0.0, 1.8].map((pz) => (
                <mesh key={`${px}-${pz}`} castShadow position={[px, 1.55, pz]}>
                  <cylinderGeometry args={[0.24, 0.3, 3.1, 8]} />
                  <meshStandardMaterial color="#dfb074" roughness={0.78} />
                </mesh>
              )),
            )}
            <mesh castShadow position={[0, 3.2, 0]}>
              <boxGeometry args={[6.4, 0.55, 4.4]} />
              <meshStandardMaterial color="#bd8042" roughness={0.82} />
            </mesh>
            <mesh castShadow position={[0, 4.35, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[4.1, 2.1, 4]} />
              <meshStandardMaterial color="#d29656" roughness={0.78} flatShading />
            </mesh>
            <mesh position={[0, 5.55, 0]}>
              <cylinderGeometry args={[0.42, 0.62, 0.45, 10]} />
              <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.26} />
            </mesh>
          </group>

          {/* Soaring Garbhagriha Nagara Shikhara tower with Urushringa miniature turret ribs */}
          <group position={[0, 1.6, -2.5]}>
            <mesh castShadow position={[0, 1.8, 0]}>
              <boxGeometry args={[5.4, 3.6, 5.4]} />
              <meshStandardMaterial color="#d69a5a" roughness={0.8} />
            </mesh>
            {/* Dark carved sanctum doorway */}
            <mesh position={[0, 1.35, 2.74]}>
              <boxGeometry args={[1.5, 2.6, 0.14]} />
              <meshStandardMaterial color="#3b2314" roughness={0.92} />
            </mesh>
            {/* Stepped curvilinear Nagara Shikhara silhouette */}
            {[
              { y: 4.5, s: 4.9, h: 1.9, c: '#c98848' },
              { y: 6.2, s: 4.0, h: 1.8, c: '#d49452' },
              { y: 7.8, s: 3.1, h: 1.65, c: '#c27f3e' },
              { y: 9.25, s: 2.2, h: 1.45, c: '#b87538' },
            ].map((t, ti) => (
              <mesh key={ti} castShadow position={[0, t.y, 0]} rotation={[0, Math.PI / 4, 0]}>
                <cylinderGeometry args={[t.s * 0.56, t.s * 0.72, t.h, 8]} />
                <meshStandardMaterial color={t.c} roughness={0.78} flatShading />
              </mesh>
            ))}
            {/* Corner Urushringa miniature spire clusters */}
            {[
              [-2.0, -2.0],
              [2.0, -2.0],
              [-2.0, 2.0],
              [2.0, 2.0],
            ].map(([ux, uz], ui) => (
              <mesh key={ui} castShadow position={[ux, 4.9, uz]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[0.92, 3.2, 6]} />
                <meshStandardMaterial color="#b9783b" roughness={0.8} flatShading />
              </mesh>
            ))}
            {/* Ribbed stone Amalaka & golden Kalasha finial + saffron Dhwaja flag */}
            <mesh position={[0, 10.25, 0]}>
              <cylinderGeometry args={[1.15, 1.15, 0.55, 12]} />
              <meshStandardMaterial color="#e0aa6b" roughness={0.74} />
            </mesh>
            <mesh position={[0, 10.95, 0]}>
              <sphereGeometry args={[0.52, 10, 8]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0, 12.15, 0]}>
              <cylinderGeometry args={[0.05, 0.07, 2.2, 5]} />
              <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0.7, 12.85, 0]}>
              <boxGeometry args={[1.45, 0.62, 0.06]} />
              <meshStandardMaterial color="#ea580c" roughness={0.75} emissive="#c2410c" emissiveIntensity={0.2} />
            </mesh>
          </group>
        </group>

        {/* Sunken Stepped Surya Kund Pool positioned directly east/front of the Sun Temple */}
        <group position={[0, 0, 5.2]}>
          <mesh receiveShadow position={[0, 0.16, 0]}>
            <boxGeometry args={[11.6, 0.36, 10.2]} />
            <meshStandardMaterial color="#d9a566" roughness={0.86} />
          </mesh>
          {[
            { s: 9.6, d: 8.4, y: 0.34, c: '#c88d50' },
            { s: 7.8, d: 6.8, y: 0.16, c: '#b87c42' },
            { s: 6.2, d: 5.2, y: -0.02, c: '#a46b36' },
          ].map((tier, ti) => (
            <mesh key={ti} receiveShadow position={[0, tier.y, 0]}>
              <boxGeometry args={[tier.s, 0.3, tier.d]} />
              <meshStandardMaterial color={tier.c} roughness={0.88} />
            </mesh>
          ))}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.19, 0]}>
            <planeGeometry args={[4.8, 3.9]} />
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
            [-4.6, -4.0],
            [4.6, -4.0],
            [-4.6, 4.0],
            [4.6, 4.0],
          ].map(([sx, sz], si) => (
            <group key={si} position={[sx, 0.32, sz]}>
              <mesh castShadow position={[0, 0.9, 0]}>
                <boxGeometry args={[1.4, 1.8, 1.4]} />
                <meshStandardMaterial color="#d69c5d" roughness={0.82} />
              </mesh>
              <mesh castShadow position={[0, 2.4, 0]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[1.2, 1.3, 4]} />
                <meshStandardMaterial color="#b9753c" roughness={0.78} flatShading />
              </mesh>
              <mesh position={[0, 3.25, 0]}>
                <sphereGeometry args={[0.18, 8, 8]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.22} />
              </mesh>
            </group>
          ))}
          {/* Iconic Modhera carved Kirti Torana gateway arch framing the south edge */}
          <group position={[0, 0.32, 4.9]}>
            {[-2.2, 2.2].map((px) => (
              <group key={px} position={[px, 0, 0]}>
                <mesh castShadow position={[0, 2.2, 0]}>
                  <cylinderGeometry args={[0.35, 0.44, 4.4, 8]} />
                  <meshStandardMaterial color="#d49a5a" roughness={0.8} />
                </mesh>
                <mesh position={[0, 4.5, 0]}>
                  <boxGeometry args={[1.05, 0.42, 1.05]} />
                  <meshStandardMaterial color="#b8763a" roughness={0.8} />
                </mesh>
              </group>
            ))}
            <mesh castShadow position={[0, 4.8, 0]}>
              <boxGeometry args={[5.8, 0.5, 0.85]} />
              <meshStandardMaterial color="#c98948" roughness={0.78} />
            </mesh>
            <mesh position={[0, 5.5, 0]}>
              <torusGeometry args={[1.95, 0.22, 6, 16, Math.PI]} />
              <meshStandardMaterial color="#e0aa6b" roughness={0.76} />
            </mesh>
          </group>
          {/* Carved sandstone & gold heritage plaque clearly identifying Modhera Sun Temple */}
          <group position={[4.2, 0.32, 8.6]} rotation={[0, 0.22, 0]}>
            <mesh castShadow position={[0, 1.0, 0]}>
              <boxGeometry args={[0.28, 2.0, 0.28]} />
              <meshStandardMaterial color="#8f5a2c" roughness={0.86} />
            </mesh>
            <mesh castShadow position={[0, 2.15, 0]}>
              <boxGeometry args={[4.4, 1.25, 0.24]} />
              <meshStandardMaterial color="#4a2812" roughness={0.72} />
            </mesh>
            <mesh position={[0, 2.15, 0.135]}>
              <planeGeometry args={[4.15, 1.05]} />
              <meshBasicMaterial map={modheraSignTex} />
            </mesh>
          </group>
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

      {/* 3. Gir Forest Golden Savanna & Asiatic Lion Sanctuary (Kathiawar Peninsula) */}
      <group position={[-84, positions.girY, 4]} name="gujarat-gir-sanctuary">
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
