import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { DioramaPedestal } from './GlassSphere'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

function SlidingPenguin() {
  const ref = useRef<THREE.Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return
    const t = clock.elapsedTime * 0.9
    const r = 0.42
    ref.current.position.set(Math.cos(t) * r, 0.11, Math.sin(t) * r)
    ref.current.rotation.y = -t
  })

  return (
    <group ref={ref} position={[0.42, 0.11, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.055, 0.11, 6, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} />
      </mesh>
      <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.044, 0.09, 6, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.025, 0.09]}>
        <coneGeometry args={[0.024, 0.06, 6]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.4} />
      </mesh>
    </group>
  )
}

export function IceIslandPreview() {
  const crystalPeaks = useMemo<Array<{ pos: [number, number, number]; h: number; r: number }>>(
    () => [
      { pos: [-0.52, 0.06, -0.45], h: 0.92, r: 0.34 },
      { pos: [-0.22, 0.06, -0.64], h: 0.72, r: 0.26 },
      { pos: [-0.74, 0.06, -0.16], h: 0.56, r: 0.24 },
      { pos: [0.68, 0.06, -0.42], h: 0.62, r: 0.24 },
    ],
    [],
  )

  return (
    <>
      {/* Falling snow flurries filling the globe */}
      <Sparkles count={48} scale={[2.1, 2.2, 2.1]} size={2.2} speed={0.42} opacity={0.85} color="#f0f9ff" />
      <Sparkles count={18} scale={[1.8, 1.4, 1.8]} size={1.6} speed={0.22} opacity={0.55} color="#67e8f9" />

      {/* Aurora ribbon high in the icy dome */}
      <mesh position={[0, 0.86, -0.35]} rotation={[0.45, 0.2, 0.15]}>
        <torusGeometry args={[0.72, 0.055, 8, 40, Math.PI * 1.15]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#2dd4bf"
          emissiveIntensity={1.15}
          transparent
          opacity={0.72}
          roughness={0.2}
        />
      </mesh>

      <group position={[0, -0.44, 0]}>
        <DioramaPedestal topColor="#1e3a5f" bandColor="#bae6fd" glowColor="#38bdf8" />

        {/* Snowbank terrain */}
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[1.28, 1.34, 0.09, 36]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.72} />
        </mesh>

        {/* Frozen turquoise ice skating pond */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.05, 0.078, 0.08]}>
          <circleGeometry args={[0.58, 28]} />
          <meshStandardMaterial color="#7dd3fc" roughness={0.12} metalness={0.22} />
        </mesh>

        {/* Glacial crystal peaks */}
        {crystalPeaks.map((peak, idx) => (
          <group key={idx} position={peak.pos}>
            <mesh position={[0, peak.h / 2, 0]}>
              <coneGeometry args={[peak.r, peak.h, 6]} />
              <meshStandardMaterial
                color="#bae6fd"
                emissive="#0284c7"
                emissiveIntensity={0.18}
                roughness={0.22}
                metalness={0.12}
                flatShading
              />
            </mesh>
            <mesh position={[0, peak.h * 0.72, 0]}>
              <coneGeometry args={[peak.r * 0.48, peak.h * 0.45, 6]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.65} flatShading />
            </mesh>
          </group>
        ))}

        {/* Cozy igloo with warm lantern glow */}
        <group position={[0.54, 0.07, 0.36]}>
          <mesh>
            <sphereGeometry args={[0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.5} />
          </mesh>
          <mesh position={[-0.14, 0.06, 0.16]} rotation={[0, -0.7, 0]}>
            <cylinderGeometry args={[0.08, 0.09, 0.14, 10]} />
            <meshStandardMaterial color="#bae6fd" roughness={0.5} />
          </mesh>
          <mesh position={[-0.17, 0.05, 0.2]}>
            <circleGeometry args={[0.055, 10]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>

        {/* Frosted pine trees */}
        {[
          [-0.72, 0.38],
          [-0.56, 0.62],
          [0.24, -0.66],
        ].map(([tx, tz], i) => (
          <group key={i} position={[tx, 0.07, tz]}>
            <mesh position={[0, 0.12, 0]}>
              <coneGeometry args={[0.14, 0.24, 7]} />
              <meshStandardMaterial color="#0f766e" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <coneGeometry args={[0.1, 0.18, 7]} />
              <meshStandardMaterial color="#e0f2fe" roughness={0.55} />
            </mesh>
          </group>
        ))}

        <SlidingPenguin />
      </group>
    </>
  )
}
