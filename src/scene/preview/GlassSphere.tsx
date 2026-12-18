import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

interface GlassSphereProps {
  children: ReactNode
  rimColor?: string
  skyColor?: string
  /** Bright storybook daylight preset: uses a lower hero camera, warm-bright
   *  fill, and transparent clearcoat glass so clouds/rainbows/sparkles inside
   *  the globe stay sharp instead of dropping out of the transmission pass. */
  daylight?: boolean
  /** Closer eye-level collector snow-globe camera preset for miniature worlds. */
  eyeLevel?: boolean
  /** Use transparent clearcoat glass instead of transmission pass so internal
   *  transparent aurora curtains and snowfall particles remain sharp. */
  clearcoatGlass?: boolean
  /** Enable automated multi-angle 3D showcase reel sweep when idle. */
  motionReel?: boolean
  /** Optional callback fired once the WebGL canvas context initializes. */
  onReady?: () => void
}

interface SpinState {
  targetYaw: number
  currentYaw: number
  targetTiltX: number
  currentTiltX: number
  dragging: boolean
  lastX: number
  startX: number
  startY: number
  movedDistance: number
  hovered: boolean
}

function InteractiveContent({
  children,
  spinRef,
  motionReel,
  baseCamPos,
}: {
  children: ReactNode
  spinRef: React.RefObject<SpinState>
  motionReel: boolean
  baseCamPos: [number, number, number]
}) {
  const groupRef = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const reducedMotion = usePrefersReducedMotion()

  useFrame(({ clock }, delta) => {
    const group = groupRef.current
    const spin = spinRef.current
    if (!group || !spin) return

    const dt = Math.min(delta, 0.05)
    const reelActive = motionReel && !reducedMotion
    const t = clock.elapsedTime

    if (!reducedMotion && !spin.dragging) {
      if (spin.hovered) {
        spin.targetYaw += dt * 0.1
      } else if (reelActive) {
        // Gentle rhythmic showcase sweep slowing briefly near hero angles
        const cadence = 0.34 + Math.max(0, Math.sin(t * 0.9)) * 0.22
        spin.targetYaw += dt * cadence
      } else {
        spin.targetYaw += dt * 0.18
      }
    }

    const autoTilt = !spin.hovered && reelActive ? Math.sin(t * 0.72) * 0.11 : 0
    const desiredTilt = spin.hovered && !reducedMotion ? spin.targetTiltX : autoTilt

    spin.currentYaw = THREE.MathUtils.damp(spin.currentYaw, spin.targetYaw, 8, dt)
    spin.currentTiltX = THREE.MathUtils.damp(spin.currentTiltX, desiredTilt, 6, dt)

    group.rotation.y = spin.currentYaw
    group.rotation.x = spin.currentTiltX

    // Subtle zoom & elevation parallax sweep in reel mode (stays safely outside glass wall)
    const desiredY = !spin.hovered && !spin.dragging && reelActive
      ? baseCamPos[1] + Math.sin(t * 0.58) * 0.28
      : baseCamPos[1]
    const desiredZ = !spin.hovered && !spin.dragging && reelActive
      ? baseCamPos[2] - 0.16 + Math.cos(t * 0.68) * 0.22
      : baseCamPos[2]
    camera.position.x = THREE.MathUtils.damp(camera.position.x, baseCamPos[0], 5, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 5, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredZ, 5, dt)
    camera.lookAt(0, 0, 0)
  })

  return <group ref={groupRef}>{children}</group>
}

export function DioramaPedestal({
  radius = 1.38,
  topColor = '#4a3028',
  bandColor = '#f4b668',
  glowColor = '#ff7eb6',
  glowIntensity = 0.85,
  pearlColor,
}: {
  radius?: number
  topColor?: string
  bandColor?: string
  glowColor?: string
  glowIntensity?: number
  pearlColor?: string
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

  const pearls = useMemo(() => {
    if (!pearlColor) return []
    const count = 20
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2
      return [Math.cos(a) * radius * 0.96, 0.015, Math.sin(a) * radius * 0.96] as [number, number, number]
    })
  }, [pearlColor, radius])

  return (
    <group position={[0, -0.02, 0]}>
      <mesh receiveShadow>
        <latheGeometry args={[profile, 40]} />
        <meshStandardMaterial color={topColor} roughness={0.56} metalness={0.14} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <torusGeometry args={[radius * 0.99, 0.036, 10, 44]} />
        <meshStandardMaterial color={bandColor} roughness={0.3} metalness={0.42} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.23, 0]}>
        <torusGeometry args={[radius * 0.91, 0.022, 8, 40]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={glowIntensity}
          roughness={0.32}
        />
      </mesh>
      {pearlColor &&
        pearls.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.042, 10, 8]} />
            <meshStandardMaterial color={pearlColor} roughness={0.28} metalness={0.04} />
          </mesh>
        ))}
    </group>
  )
}

function Shell({
  rimColor,
  skyColor,
  daylight,
  clearcoatGlass,
}: {
  rimColor: string
  skyColor: string
  daylight: boolean
  clearcoatGlass: boolean
}) {
  const fresnelMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(rimColor) },
        uStrength: { value: daylight ? 0.34 : 0.48 },
        uPower: { value: daylight ? 4.4 : 3.2 },
        uLift: { value: daylight ? 0.16 : 0.28 },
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
        uniform float uStrength;
        uniform float uPower;
        uniform float uLift;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0), uPower);
          gl_FragColor = vec4(uColor * 0.9 + vec3(uLift), rim * uStrength);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  }, [rimColor, daylight])

  useEffect(() => {
    return () => {
      fresnelMaterial.dispose()
    }
  }, [fresnelMaterial])

  const useClearcoat = daylight || clearcoatGlass

  return (
    <group>
      {/* Inner dome sky backing (daylight/clearcoat globes render their own gradient dome) */}
      {!useClearcoat && (
        <mesh renderOrder={-1}>
          <sphereGeometry args={[1.65, 36, 36]} />
          <meshBasicMaterial color={skyColor} side={THREE.BackSide} />
        </mesh>
      )}

      {/* Main glass sphere */}
      <mesh renderOrder={4}>
        <sphereGeometry args={[1.72, 48, 48]} />
        {useClearcoat ? (
          <meshPhysicalMaterial
            transparent
            opacity={0.04}
            roughness={0.02}
            metalness={0.02}
            ior={1.45}
            reflectivity={0.9}
            color="#ffffff"
            clearcoat={1}
            clearcoatRoughness={0.02}
            envMapIntensity={0.85}
            depthWrite={false}
          />
        ) : (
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
        )}
      </mesh>

      {/* Subtle world-tinted Fresnel rim highlight */}
      <mesh renderOrder={5} material={fresnelMaterial}>
        <sphereGeometry args={[1.735, 40, 40]} />
      </mesh>
    </group>
  )
}

export function GlassSphere({
  children,
  rimColor = '#ffffff',
  skyColor = '#0c1020',
  daylight = false,
  eyeLevel = false,
  clearcoatGlass = false,
  motionReel = true,
  onReady,
}: GlassSphereProps) {
  const spinRef = useRef<SpinState>({
    targetYaw: 0,
    currentYaw: 0,
    targetTiltX: 0,
    currentTiltX: 0,
    dragging: false,
    lastX: 0,
    startX: 0,
    startY: 0,
    movedDistance: 0,
    hovered: false,
  })
  const suppressNextClickRef = useRef(false)
  const baseCamPos = useMemo<[number, number, number]>(
    () => (daylight ? [0, 1.06, 4.18] : eyeLevel ? [0, 1.18, 4.04] : [0, 1.85, 3.85]),
    [daylight, eyeLevel],
  )
  const camFov = daylight ? 42 : eyeLevel ? 44 : 43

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
        spinRef.current.startX = e.clientX
        spinRef.current.startY = e.clientY
        spinRef.current.movedDistance = 0
        suppressNextClickRef.current = false
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5
        spinRef.current.targetTiltX = ny * (daylight ? 0.18 : 0.24)
        if (spinRef.current.dragging) {
          const dx = e.clientX - spinRef.current.lastX
          spinRef.current.lastX = e.clientX
          spinRef.current.targetYaw += dx * 0.015
          spinRef.current.movedDistance = Math.hypot(
            e.clientX - spinRef.current.startX,
            e.clientY - spinRef.current.startY,
          )
        }
      }}
      onPointerUp={() => {
        if (spinRef.current.movedDistance > 6) {
          suppressNextClickRef.current = true
        }
        spinRef.current.dragging = false
      }}
      onClick={(e) => {
        if (suppressNextClickRef.current) {
          e.preventDefault()
          e.stopPropagation()
          suppressNextClickRef.current = false
        }
      }}
    >
      <Canvas
        shadows={daylight}
        camera={{ position: baseCamPos, fov: camFov }}
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 1.5]}
        onCreated={() => onReady?.()}
      >
        <color attach="background" args={[skyColor]} />
        {daylight ? (
          <>
            <ambientLight intensity={0.22} color="#fff6fb" />
            <hemisphereLight args={['#b8dcff', '#f0a6c8', 0.58]} />
            <directionalLight
              position={[3.0, 4.8, 3.2]}
              intensity={1.75}
              color="#fff1d6"
              castShadow
              shadow-mapSize={[512, 512]}
              shadow-camera-near={0.5}
              shadow-camera-far={14}
              shadow-camera-left={-1.8}
              shadow-camera-right={1.8}
              shadow-camera-top={1.8}
              shadow-camera-bottom={-1.8}
              shadow-bias={-0.0015}
              shadow-normalBias={0.025}
            />
            <directionalLight position={[-3.2, 2.0, -2.8]} intensity={0.55} color="#9bc9ff" />
            <Environment resolution={128} environmentIntensity={0.34}>
              <Lightformer
                form="rect"
                intensity={2.4}
                position={[0, 4.5, 2.5]}
                scale={[6, 2, 1]}
                rotation={[Math.PI / 3, 0, 0]}
                color="#fffdf8"
              />
              <Lightformer
                form="rect"
                intensity={1.5}
                position={[-3.8, 1.8, 1.5]}
                scale={[2.2, 4.5, 1]}
                rotation={[0, Math.PI / 2.2, 0]}
                color="#ffe6f2"
              />
              <Lightformer
                form="ring"
                intensity={1.1}
                position={[3.2, 1.6, -2.2]}
                scale={[2.6, 2.6, 1]}
                color="#cfe8ff"
              />
            </Environment>
          </>
        ) : (
          <>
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
          </>
        )}
        <InteractiveContent spinRef={spinRef} motionReel={motionReel} baseCamPos={baseCamPos}>
          {children}
        </InteractiveContent>
        <Shell rimColor={rimColor} skyColor={skyColor} daylight={daylight} clearcoatGlass={clearcoatGlass} />
      </Canvas>
    </div>
  )
}
