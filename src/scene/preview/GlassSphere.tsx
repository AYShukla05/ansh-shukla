import { useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

interface GlassSphereProps {
  children: ReactNode
  rimColor?: string
  skyColor?: string
}

interface SpinState {
  targetYaw: number
  currentYaw: number
  targetTiltX: number
  currentTiltX: number
  dragging: boolean
  lastX: number
  hovered: boolean
}

function InteractiveContent({
  children,
  spinRef,
}: {
  children: ReactNode
  spinRef: React.RefObject<SpinState>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame((_, delta) => {
    const group = groupRef.current
    const spin = spinRef.current
    if (!group || !spin) return

    const dt = Math.min(delta, 0.05)
    if (!reducedMotion && !spin.dragging) {
      spin.targetYaw += dt * (spin.hovered ? 0.14 : 0.34)
    }

    spin.currentYaw = THREE.MathUtils.damp(spin.currentYaw, spin.targetYaw, 8, dt)
    spin.currentTiltX = THREE.MathUtils.damp(
      spin.currentTiltX,
      spin.hovered && !reducedMotion ? spin.targetTiltX : 0,
      7,
      dt,
    )

    group.rotation.y = spin.currentYaw
    group.rotation.x = spin.currentTiltX
  })

  return <group ref={groupRef}>{children}</group>
}

export function DioramaPedestal({
  radius = 1.38,
  topColor = '#4a3028',
  bandColor = '#f4b668',
  glowColor = '#ff7eb6',
}: {
  radius?: number
  topColor?: string
  bandColor?: string
  glowColor?: string
}) {
  const profile = useMemo(() => {
    return [
      new THREE.Vector2(0, -0.34),
      new THREE.Vector2(radius * 0.86, -0.34),
      new THREE.Vector2(radius * 0.94, -0.22),
      new THREE.Vector2(radius * 1.01, -0.07),
      new THREE.Vector2(radius * 0.98, 0.01),
      new THREE.Vector2(0, 0.01),
    ]
  }, [radius])

  return (
    <group position={[0, -0.02, 0]}>
      <mesh>
        <latheGeometry args={[profile, 40]} />
        <meshStandardMaterial color={topColor} roughness={0.62} metalness={0.14} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <torusGeometry args={[radius * 0.99, 0.035, 10, 44]} />
        <meshStandardMaterial color={bandColor} roughness={0.35} metalness={0.35} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.23, 0]}>
        <torusGeometry args={[radius * 0.91, 0.022, 8, 40]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={0.85}
          roughness={0.3}
        />
      </mesh>
    </group>
  )
}

function Shell({ rimColor, skyColor }: { rimColor: string; skyColor: string }) {
  const fresnelMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(rimColor) },
      },
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0), 3.1);
          gl_FragColor = vec4(uColor * 1.15 + vec3(0.28), rim * 0.55);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  }, [rimColor])

  return (
    <group>
      {/* Inner dome sky backing so the top half of every orb has its own atmosphere */}
      <mesh renderOrder={-1}>
        <sphereGeometry args={[1.65, 36, 36]} />
        <meshBasicMaterial color={skyColor} side={THREE.BackSide} />
      </mesh>

      {/* Main refractive glass sphere */}
      <mesh renderOrder={2}>
        <sphereGeometry args={[1.72, 48, 48]} />
        <meshPhysicalMaterial
          transmission={0.96}
          roughness={0.02}
          thickness={0.14}
          ior={1.55}
          color="#ffffff"
          attenuationColor="#ffffff"
          attenuationDistance={9}
          clearcoat={1}
          clearcoatRoughness={0.03}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle world-tinted Fresnel rim highlight */}
      <mesh renderOrder={3} material={fresnelMaterial}>
        <sphereGeometry args={[1.735, 40, 40]} />
      </mesh>
    </group>
  )
}

export function GlassSphere({
  children,
  rimColor = '#ffffff',
  skyColor = '#0c1020',
}: GlassSphereProps) {
  const spinRef = useRef<SpinState>({
    targetYaw: 0,
    currentYaw: 0,
    targetTiltX: 0,
    currentTiltX: 0,
    dragging: false,
    lastX: 0,
    hovered: false,
  })

  return (
    <div
      className="glass-sphere-stage"
      onPointerEnter={() => {
        spinRef.current.hovered = true
      }}
      onPointerLeave={() => {
        spinRef.current.hovered = false
        spinRef.current.dragging = false
        spinRef.current.targetTiltX = 0
      }}
      onPointerDown={(e) => {
        spinRef.current.dragging = true
        spinRef.current.lastX = e.clientX
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5
        spinRef.current.targetTiltX = ny * 0.24
        if (spinRef.current.dragging) {
          const dx = e.clientX - spinRef.current.lastX
          spinRef.current.lastX = e.clientX
          spinRef.current.targetYaw += dx * 0.015
        }
      }}
      onPointerUp={() => {
        spinRef.current.dragging = false
      }}
    >
      <Canvas
        camera={{ position: [0, 1.85, 3.85], fov: 43 }}
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 1.5]}
      >
        <color attach="background" args={[skyColor]} />
        <ambientLight intensity={0.75} color="#ffffff" />
        <hemisphereLight args={['#fff5fb', '#1e1b2e', 0.65]} />
        <pointLight position={[2.8, 2.7, 4.2]} intensity={14} color="#ffffff" distance={16} decay={2} />
        <pointLight position={[-2.6, 1.3, 2.8]} intensity={5.5} color="#eef2ff" distance={14} decay={2} />
        <pointLight position={[0, 2.4, -3.2]} intensity={4.5} color="#eef2ff" distance={14} decay={2} />
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={2.6}
            position={[0, 4.2, 2.2]}
            scale={[5, 1.5, 1]}
            rotation={[Math.PI / 3, 0, 0]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={1.7}
            position={[-3.8, 1.6, 1.2]}
            scale={[1.8, 4.5, 1]}
            rotation={[0, Math.PI / 2.2, 0]}
            color="#fff2fa"
          />
          <Lightformer
            form="ring"
            intensity={1.2}
            position={[3.2, 1.8, -2.2]}
            scale={[2.5, 2.5, 1]}
            color={rimColor}
          />
        </Environment>
        <InteractiveContent spinRef={spinRef}>{children}</InteractiveContent>
        <Shell rimColor={rimColor} skyColor={skyColor} />
      </Canvas>
    </div>
  )
}
