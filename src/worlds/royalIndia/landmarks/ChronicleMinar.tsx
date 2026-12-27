import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group } from 'three'
import { getDistrict } from '../districtLayout'
import { getAmalakaGeometry, getRekhaDeulaGeometry } from '../indianShapes'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'

/**
 * Konark Chariot Shrine (Experience) — Authentic Odisha pulled stone chariot:
 * twin sculpted rearing stone horses harnessing the front, 4 deeply carved
 * spoked stone chariot wheels, stepped pyramidal Pidha-Deula Jagamohana roof,
 * and soaring curved LatheGeometry Rekha-Deula tower behind.
 */
export function ChronicleMinar() {
  const district = getDistrict('experience')
  const textures = useMemo(() => getRoyalTextures(), [])
  const rekhaGeo = useMemo(() => getRekhaDeulaGeometry(), [])
  const amalakaGeo = useMemo(() => getAmalakaGeometry(), [])
  const wheelRefs = useRef<(Group | null)[]>([])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    for (const w of wheelRefs.current) {
      if (w) w.rotation.z += dt * 0.2
    }
  })

  return (
    <group
      position={[district.position[0], 0, district.position[1]]}
      rotation={[0, district.facingYaw, 0]}
      name="landmark-experience"
    >
      {/* Massive carved stone chariot hull */}
      <mesh castShadow receiveShadow position={[0, 1.5, -1.2]}>
        <boxGeometry args={[12.8, 3.0, 15.2]} />
        <meshStandardMaterial color={royal.kalingaOchre} roughness={0.8} />
      </mesh>
      <mesh receiveShadow position={[0, 3.1, -1.2]}>
        <boxGeometry args={[11.8, 0.35, 14.2]} />
        <meshStandardMaterial color={royal.jaisalmerGold} roughness={0.68} />
      </mesh>

      {/* Four deeply sculpted spoked rotating Konark Stone Chariot Wheels */}
      {[
        [-6.65, 2.2, 3.0, 0],
        [6.65, 2.2, 3.0, 1],
        [-6.65, 2.2, -4.6, 2],
        [6.65, 2.2, -4.6, 3],
      ].map(([wx, wy, wz, wi]) => (
        <group
          key={wi}
          ref={(g) => {
            wheelRefs.current[wi] = g
          }}
          position={[wx, wy, wz]}
          rotation={[0, Math.PI / 2, 0]}
        >
          {/* Thick outer carved stone rim */}
          <mesh castShadow>
            <torusGeometry args={[2.35, 0.34, 10, 24]} />
            <meshStandardMaterial color={royal.kalingaDark} roughness={0.76} />
          </mesh>
          {/* Center textured medallion */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.72, 0.72, 0.56, 14]} />
            <meshStandardMaterial map={textures.konarkWheel} roughness={0.68} />
          </mesh>
          {/* 8 sculpted stone spokes */}
          {[0, 1, 2, 3].map((si) => (
            <mesh key={si} rotation={[0, 0, (si / 4) * Math.PI]}>
              <boxGeometry args={[0.28, 4.5, 0.3]} />
              <meshStandardMaterial color={royal.jaisalmerGold} roughness={0.66} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Twin Rearing Sculpted Stone Horses harnessing the front of the Sun Chariot */}
      {[-3.4, 3.4].map((hx, i) => (
        <group key={i} position={[hx, 0, 9.2]}>
          <mesh castShadow position={[0, 0.55, 0]}>
            <boxGeometry args={[2.2, 1.1, 4.4]} />
            <meshStandardMaterial color={royal.sandstone} roughness={0.8} />
          </mesh>
          {/* Rearing horse body */}
          <mesh castShadow position={[0, 2.15, -0.3]} rotation={[-0.45, 0, 0]} scale={[0.75, 0.85, 1.45]}>
            <sphereGeometry args={[0.92, 10, 8]} />
            <meshStandardMaterial color={royal.jaisalmerLight} roughness={0.7} />
          </mesh>
          {/* Arched neck & sculpted head */}
          <mesh castShadow position={[0, 3.25, 0.65]} rotation={[0.35, 0, 0]}>
            <cylinderGeometry args={[0.28, 0.42, 1.5, 8]} />
            <meshStandardMaterial color={royal.jaisalmerLight} roughness={0.7} />
          </mesh>
          <mesh position={[0, 3.85, 1.1]} scale={[0.68, 0.72, 1.3]}>
            <sphereGeometry args={[0.38, 8, 8]} />
            <meshStandardMaterial color={royal.marbleWarm} roughness={0.68} />
          </mesh>
          {/* Golden chariot trace beam linking horse back to chassis */}
          <mesh position={[0, 1.9, -2.5]}>
            <boxGeometry args={[0.22, 0.22, 4.2]} />
            <meshStandardMaterial color={royal.gold} metalness={0.85} roughness={0.24} />
          </mesh>
        </group>
      ))}

      {/* Front Jagamohana Hall with iconic stepped pyramidal Pidha-Deula roof */}
      <group position={[0, 3.2, 1.6]}>
        <mesh castShadow position={[0, 2.4, 0]}>
          <boxGeometry args={[9.2, 4.8, 7.6]} />
          <meshStandardMaterial color={royal.sandstone} roughness={0.76} />
        </mesh>
        {[
          { y: 5.2, w: 10.0, d: 8.4, h: 0.75 },
          { y: 6.1, w: 8.6, d: 7.2, h: 0.7 },
          { y: 6.9, w: 7.2, d: 6.0, h: 0.65 },
          { y: 7.65, w: 5.8, d: 4.8, h: 0.6 },
          { y: 8.35, w: 4.4, d: 3.6, h: 0.55 },
        ].map((t, ti) => (
          <mesh key={ti} castShadow position={[0, t.y, 0]}>
            <boxGeometry args={[t.w, t.h, t.d]} />
            <meshStandardMaterial color={ti % 2 === 0 ? royal.kalingaOchre : royal.kalingaDark} roughness={0.72} />
          </mesh>
        ))}
        <mesh position={[0, 8.62, 0]} scale={[0.58, 0.58, 0.58]} geometry={amalakaGeo}>
          <meshStandardMaterial color={royal.gold} metalness={0.8} roughness={0.28} />
        </mesh>
      </group>

      {/* Rear towering curved LatheGeometry Kalinga Rekha-Deula main spire */}
      <mesh castShadow geometry={rekhaGeo} position={[0, 3.1, -4.6]} scale={[1.55, 1.25, 1.45]}>
        <meshStandardMaterial color={royal.kalingaOchre} roughness={0.7} />
      </mesh>
      <mesh castShadow geometry={amalakaGeo} position={[0, 16.45, -4.6]} scale={[0.92, 0.92, 0.92]}>
        <meshStandardMaterial color={royal.jaisalmerGold} roughness={0.55} />
      </mesh>
      <mesh position={[0, 17.55, -4.6]}>
        <cylinderGeometry args={[0.38, 0.58, 0.55, 10]} />
        <meshStandardMaterial color={royal.jaisalmerGold} roughness={0.52} />
      </mesh>
      <mesh position={[0, 18.45, -4.6]}>
        <coneGeometry args={[0.32, 1.8, 8]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.12} />
      </mesh>
      <mesh position={[1.35, 18.95, -4.6]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.55, 2.5, 3]} />
        <meshStandardMaterial color={royal.saffronSilk} roughness={0.62} />
      </mesh>
    </group>
  )
}
