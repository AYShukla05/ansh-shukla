import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Mesh } from 'three'
import { getDistrict } from '../districtLayout'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'

/**
 * Dravidian Raja Gopuram Gate (Contact) — monumental hollow walk-through
 * South Indian painted temple tower with concave stepped polychrome tiers,
 * barrel-vaulted shala roof crowned by 7 golden kalasha finials, twin sculpted
 * dvarapala guardians, swinging brass temple bell, and silk temple flags.
 */
export function HawaSignalGate() {
  const district = getDistrict('contact')
  const textures = useMemo(() => getRoyalTextures(), [])
  const bellRef = useRef<Mesh>(null)
  const flagLRef = useRef<Mesh>(null)
  const flagRRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (bellRef.current) bellRef.current.rotation.z = Math.sin(t * 2.0) * 0.14
    if (flagLRef.current) flagLRef.current.rotation.y = Math.sin(t * 3.1) * 0.18
    if (flagRRef.current) flagRRef.current.rotation.y = Math.sin(t * 3.1 + 1.1) * 0.18
  })

  // Classic curved concave tapering South Indian gopuram profile
  const tiers = [
    { y: 5.5, w: 12.2, h: 2.35, d: 6.0, col: royal.gopuramCoral },
    { y: 7.7, w: 10.0, h: 2.1, d: 5.0, col: royal.gopuramTeal },
    { y: 9.7, w: 8.3, h: 1.95, d: 4.2, col: royal.gopuramSaffron },
    { y: 11.55, w: 6.9, h: 1.8, d: 3.6, col: royal.gopuramMagenta },
    { y: 13.25, w: 5.8, h: 1.65, d: 3.1, col: royal.gopuramBlue },
    { y: 14.8, w: 4.9, h: 1.5, d: 2.7, col: royal.gopuramGreen },
  ]

  return (
    <group
      position={[district.position[0], 0, district.position[1]]}
      rotation={[0, district.facingYaw, 0]}
      name="landmark-contact"
    >
      {/* Massive stone granite base piers framing open walk-through passage */}
      {[-4.3, 4.3].map((px) => (
        <group key={px} position={[px, 0, 0]}>
          <mesh castShadow receiveShadow position={[0, 2.3, 0]}>
            <boxGeometry args={[4.4, 4.6, 6.4]} />
            <meshStandardMaterial
              map={textures.sandstone}
              bumpMap={textures.sandstoneBump}
              bumpScale={0.16}
              color="#c97d4d"
              roughness={0.74}
            />
          </mesh>
          {/* Twin painted Dvarapala temple guardian figures flanking passage */}
          <mesh position={[px > 0 ? -1.1 : 1.1, 1.4, 3.35]}>
            <cylinderGeometry args={[0.42, 0.56, 2.6, 8]} />
            <meshStandardMaterial color={royal.gopuramCoral} roughness={0.58} />
          </mesh>
          <mesh position={[px > 0 ? -1.1 : 1.1, 2.95, 3.35]}>
            <sphereGeometry args={[0.38, 10, 10]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[0, 4.65, 0]}>
        <boxGeometry args={[13.6, 0.9, 6.8]} />
        <meshStandardMaterial color={royal.sandstone} roughness={0.72} />
      </mesh>

      {/* Painted multi-tiered Dravidian Gopuram body */}
      {tiers.map((t, i) => (
        <group key={i} position={[0, t.y, 0]}>
          <mesh castShadow>
            <boxGeometry args={[t.w, t.h, t.d]} />
            <meshStandardMaterial map={textures.gopuramStripes} roughness={0.55} />
          </mesh>
          <mesh position={[0, t.h * 0.45, 0]}>
            <boxGeometry args={[t.w + 0.52, 0.32, t.d + 0.45]} />
            <meshStandardMaterial color={t.col} roughness={0.48} />
          </mesh>
        </group>
      ))}

      {/* Curved barrel-vaulted Shala crown */}
      <mesh castShadow position={[0, 16.05, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.45, 1.45, 5.2, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={royal.gopuramCoral} roughness={0.46} />
      </mesh>
      {/* Row of 7 gleaming golden Kalasha finials */}
      {[-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1].map((kx, i) => (
        <group key={i} position={[kx, 17.7, 0]}>
          <mesh>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.12} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <coneGeometry args={[0.13, 0.65, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.12} />
          </mesh>
        </group>
      ))}

      {/* Swinging brass ceremonial messenger bell */}
      <group position={[0, 4.0, 2.3]}>
        <mesh ref={bellRef} position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.36, 0.76, 1.25, 16]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
        </mesh>
      </group>

      {/* Fluttering silk temple banners */}
      {[-2.8, 2.8].map((fx, i) => (
        <group key={fx} position={[fx, 0, 4.2]}>
          <mesh castShadow position={[0, 2.6, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 5.2, 8]} />
            <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.26} />
          </mesh>
          <mesh ref={i === 0 ? flagLRef : flagRRef} position={[fx > 0 ? 0.62 : -0.62, 4.2, 0]}>
            <boxGeometry args={[1.15, 1.7, 0.06]} />
            <meshStandardMaterial color={i === 0 ? royal.saffronSilk : royal.gopuramMagenta} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
