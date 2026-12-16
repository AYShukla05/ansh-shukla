import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { DioramaPedestal } from './GlassSphere'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

const CORAL_CLUSTERS: Array<{
  pos: [number, number, number]
  scale: number
  color: string
}> = [
  { pos: [-0.62, 0.05, 0.36], scale: 1.0, color: '#fb7185' },
  { pos: [0.58, 0.05, 0.42], scale: 0.9, color: '#fb923c' },
  { pos: [-0.46, 0.06, -0.52], scale: 1.05, color: '#c084fc' },
  { pos: [0.64, 0.06, -0.42], scale: 0.85, color: '#f472b6' },
  { pos: [0.12, 0.04, 0.68], scale: 0.78, color: '#38bdf8' },
]

function CoralTree({
  position,
  scale,
  color,
}: {
  position: [number, number, number]
  scale: number
  color: string
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.04, 0.08, 0.28, 8]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[-0.08, 0.28, 0.04]} rotation={[0.2, 0, 0.55]}>
        <cylinderGeometry args={[0.025, 0.042, 0.22, 7]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0.08, 0.3, -0.03]} rotation={[-0.18, 0, -0.48]}>
        <cylinderGeometry args={[0.025, 0.04, 0.2, 7]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <sphereGeometry args={[0.065, 10, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.22} roughness={0.4} />
      </mesh>
      <mesh position={[-0.14, 0.37, 0.06]}>
        <sphereGeometry args={[0.048, 10, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} roughness={0.4} />
      </mesh>
      <mesh position={[0.14, 0.39, -0.05]}>
        <sphereGeometry args={[0.046, 10, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} roughness={0.4} />
      </mesh>
    </group>
  )
}

function MantaRay() {
  const ref = useRef<THREE.Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  const wingGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0.18)
    shape.quadraticCurveTo(0.24, 0.04, 0.34, -0.06)
    shape.quadraticCurveTo(0.14, -0.1, 0.04, -0.18)
    shape.lineTo(0, -0.34)
    shape.lineTo(-0.04, -0.18)
    shape.quadraticCurveTo(-0.14, -0.1, -0.34, -0.06)
    shape.quadraticCurveTo(-0.24, 0.04, 0, 0.18)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
    geo.rotateX(-Math.PI / 2)
    return geo
  }, [])

  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return
    const t = clock.elapsedTime * 0.75
    ref.current.position.set(Math.sin(t) * 0.62, 0.68 + Math.sin(t * 2) * 0.07, Math.cos(t) * 0.62)
    ref.current.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t))
    ref.current.rotation.z = Math.sin(t * 2) * 0.14
  })

  return (
    <group ref={ref} position={[0.55, 0.68, 0]}>
      <mesh geometry={wingGeo}>
        <meshStandardMaterial color="#38bdf8" emissive="#0e7490" emissiveIntensity={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.025, 0.02]}>
        <sphereGeometry args={[0.065, 10, 10]} />
        <meshStandardMaterial color="#bae6fd" roughness={0.3} />
      </mesh>
    </group>
  )
}

export function CoralWayfarerPreview() {
  const kelpOffsets = useMemo(
    () => [
      [-0.86, 0.12],
      [-0.78, -0.18],
      [0.82, 0.16],
      [0.74, -0.22],
      [-0.18, -0.78],
      [0.24, -0.82],
    ],
    [],
  )

  return (
    <>
      {/* Water volume fill inside the orb */}
      <mesh renderOrder={1}>
        <sphereGeometry args={[1.56, 32, 32]} />
        <meshPhysicalMaterial
          color="#14b8a6"
          transparent
          opacity={0.16}
          roughness={0.12}
          depthWrite={false}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Rising underwater bubbles & plankton */}
      <Sparkles count={36} scale={[1.8, 1.9, 1.8]} size={2.2} speed={0.55} opacity={0.78} color="#a5f3fc" />
      <Sparkles count={20} scale={[1.6, 1.6, 1.6]} size={1.5} speed={0.3} opacity={0.45} color="#5eead4" />

      <group position={[0, -0.44, 0]}>
        <DioramaPedestal topColor="#155e75" bandColor="#2dd4bf" glowColor="#22d3ee" />

        {/* Sculpted sandy lagoon floor */}
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[1.28, 1.34, 0.09, 36]} />
          <meshStandardMaterial color="#d8c39b" roughness={0.86} />
        </mesh>

        {/* Central glowing coral reef arch */}
        <group position={[0, 0.07, -0.05]}>
          <mesh position={[0, 0.24, 0]}>
            <torusGeometry args={[0.38, 0.085, 12, 28, Math.PI]} />
            <meshStandardMaterial color="#0d9488" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <octahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial
              color="#67e8f9"
              emissive="#22d3ee"
              emissiveIntensity={1.35}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Coral clusters */}
        {CORAL_CLUSTERS.map((cluster, idx) => (
          <CoralTree
            key={idx}
            position={cluster.pos}
            scale={cluster.scale}
            color={cluster.color}
          />
        ))}

        {/* Kelp fronds */}
        {kelpOffsets.map(([kx, kz], i) => (
          <group key={i} position={[kx, 0.06, kz]}>
            <mesh position={[0, 0.28, 0]} rotation={[0.08, i * 0.7, 0.09]}>
              <cylinderGeometry args={[0.02, 0.034, 0.56, 7]} />
              <meshStandardMaterial color="#10b981" roughness={0.55} />
            </mesh>
          </group>
        ))}

        <MantaRay />
      </group>
    </>
  )
}
