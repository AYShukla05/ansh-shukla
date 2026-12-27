import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { detectSoftwareWebGL, isSoftwareWebGLContext } from '../webglUtils'

export const COLLECTOR_DOME_CENTER_Y = 0.14
export const COLLECTOR_DOME_RADIUS = 1.66
export const COLLECTOR_FLOOR_Y = -0.56

export type PlinthTheme = 'cocoa' | 'obsidian' | 'sandstone'

interface GlassSphereProps {
  children: ReactNode
  rimColor?: string
  skyColor?: string
  /** Storybook twilight candy rig (warm golden key + cool berry/lavender rim). */
  daylight?: boolean
  /** Closer eye-level collector snow-globe camera preset for miniature worlds. */
  eyeLevel?: boolean
  /** Use transparent clearcoat glass instead of transmission pass so internal
   *  transparent aurora curtains and snowfall particles remain sharp. */
  clearcoatGlass?: boolean
  /** Render the grounded turned collector snow-globe plinth with an unclipped
   *  transparent-alpha studio stage and level base (never tilts under-rim). */
  collectorPlinth?: boolean
  /** Finish for the collector plinth lacquer and brass trim. */
  plinthTheme?: PlinthTheme
  /** Enable automated showcase rotation when idle. */
  motionReel?: boolean
  /** Fired once the environment map is baked (or timed out) and the first two
   *  WebGL frames have rendered and been scheduled for paint. */
  onReady?: () => void
  /** Pause continuous rendering when scrolled out of view after initial paint. */
  paused?: boolean
  /** Fired if the WebGL context fails or is lost. */
  onContextError?: () => void
  /** Fired if a previously lost WebGL context is restored by the browser. */
  onContextRestored?: () => void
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

const PLINTH_PALETTES: Record<
  PlinthTheme,
  { body: string; waist: string; brass: string; brassDim: string; floor: string; rimGlow: string }
> = {
  cocoa: {
    body: '#24140e',
    waist: '#170c08',
    brass: '#e6b85c',
    brassDim: '#9e742c',
    floor: '#140b08',
    rimGlow: '#ffb3d1',
  },
  obsidian: {
    body: '#121824',
    waist: '#0b1019',
    brass: '#d4a34f',
    brassDim: '#8e6b2f',
    floor: '#080c14',
    rimGlow: '#67e8f9',
  },
  sandstone: {
    body: '#3e1e18',
    waist: '#27110d',
    brass: '#f0bf54',
    brassDim: '#a67a29',
    floor: '#1c120d',
    rimGlow: '#fde68a',
  },
}

/** Grounded, stationary turned collector snow-globe base crafted with a stepped
 *  LatheGeometry profile, brushed-brass bezel rings, and an opaque floor cap
 *  at COLLECTOR_FLOOR_Y so inner sky shaders can never peek underneath. */
function CollectorPlinth({ theme = 'obsidian' }: { theme: PlinthTheme }) {
  const palette = PLINTH_PALETTES[theme]

  const profile = useMemo(() => {
    const fy = COLLECTOR_FLOOR_Y
    return [
      new THREE.Vector2(0, fy - 0.48),
      new THREE.Vector2(1.66, fy - 0.48),
      new THREE.Vector2(1.71, fy - 0.43),
      new THREE.Vector2(1.70, fy - 0.37),
      new THREE.Vector2(1.65, fy - 0.28),
      new THREE.Vector2(1.59, fy - 0.19),
      new THREE.Vector2(1.545, fy - 0.155),
      new THREE.Vector2(1.585, fy - 0.115),
      new THREE.Vector2(1.56, fy - 0.045),
      new THREE.Vector2(1.525, fy + 0.018),
      new THREE.Vector2(1.48, fy + 0.012),
      new THREE.Vector2(1.47, fy - 0.015),
      new THREE.Vector2(0, fy - 0.015),
    ]
  }, [])

  const fy = COLLECTOR_FLOOR_Y

  return (
    <group>
      {/* Opaque under-floor seal matching the inner island seat */}
      <mesh position={[0, fy - 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-3}>
        <circleGeometry args={[1.485, 64]} />
        <meshStandardMaterial color={palette.floor} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Main turned satin-lacquer plinth body */}
      <mesh receiveShadow renderOrder={1}>
        <latheGeometry args={[profile, 64]} />
        <meshPhysicalMaterial
          color={palette.body}
          roughness={0.38}
          metalness={0.22}
          clearcoat={0.55}
          clearcoatRoughness={0.26}
        />
      </mesh>

      {/* Lower dark foot accent band for crisp stepped silhouette */}
      <mesh position={[0, fy - 0.39, 0]}>
        <cylinderGeometry args={[1.695, 1.715, 0.1, 64, 1, true]} />
        <meshStandardMaterial color={palette.waist} roughness={0.48} metalness={0.18} />
      </mesh>

      {/* Upper brushed-brass bezel ring cradling the blown-glass dome */}
      <mesh position={[0, fy + 0.004, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <torusGeometry args={[1.515, 0.022, 14, 72]} />
        <meshStandardMaterial color={palette.brass} metalness={0.86} roughness={0.22} />
      </mesh>

      {/* Mid inlaid brushed-brass pinstripe trim */}
      <mesh position={[0, fy - 0.155, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <torusGeometry args={[1.568, 0.012, 10, 72]} />
        <meshStandardMaterial color={palette.brass} metalness={0.82} roughness={0.26} />
      </mesh>

      {/* Subtle hairline brass collar near the lower foot */}
      <mesh position={[0, fy - 0.355, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <torusGeometry args={[1.698, 0.008, 8, 72]} />
        <meshStandardMaterial color={palette.brassDim} metalness={0.78} roughness={0.32} />
      </mesh>
    </group>
  )
}

/** Legacy pedestal kept exported for unfeatured preview scenes (Coral Wayfarer). */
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

function InteractiveContent({
  children,
  spinRef,
  motionReel,
  baseCamPos,
  lookTarget,
  collectorPlinth,
}: {
  children: ReactNode
  spinRef: React.RefObject<SpinState>
  motionReel: boolean
  baseCamPos: [number, number, number]
  lookTarget: [number, number, number]
  collectorPlinth: boolean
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
        spin.targetYaw += dt * 0.08
      } else if (reelActive) {
        const cadence = 0.24 + Math.max(0, Math.sin(t * 0.7)) * 0.14
        spin.targetYaw += dt * cadence
      }
    }

    spin.currentYaw = THREE.MathUtils.damp(spin.currentYaw, spin.targetYaw, 7, dt)
    group.rotation.y = spin.currentYaw

    if (collectorPlinth) {
      // Keep the turntable flush and level on its stationary collector plinth;
      // express subtle hover and showcase motion purely via camera elevation.
      group.rotation.x = 0
      const hoverLift = spin.hovered && !reducedMotion ? -spin.targetTiltX * 1.65 : 0
      const reelLift = !spin.hovered && !spin.dragging && reelActive ? Math.sin(t * 0.5) * 0.22 : 0
      const reelZoom = !spin.hovered && !spin.dragging && reelActive ? Math.cos(t * 0.58) * 0.1 : 0
      const desiredY = Math.max(0.88, Math.min(2.18, baseCamPos[1] + hoverLift + reelLift))
      const desiredZ = baseCamPos[2] + reelZoom
      camera.position.x = THREE.MathUtils.damp(camera.position.x, baseCamPos[0], 5, dt)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 5, dt)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredZ, 5, dt)
      camera.lookAt(lookTarget[0], lookTarget[1], lookTarget[2])
      return
    }

    const autoTilt = !spin.hovered && reelActive ? Math.sin(t * 0.72) * 0.1 : 0
    const desiredTilt = spin.hovered && !reducedMotion ? spin.targetTiltX : autoTilt
    spin.currentTiltX = THREE.MathUtils.damp(spin.currentTiltX, desiredTilt, 6, dt)
    group.rotation.x = spin.currentTiltX

    const desiredY =
      !spin.hovered && !spin.dragging && reelActive ? baseCamPos[1] + Math.sin(t * 0.58) * 0.24 : baseCamPos[1]
    const desiredZ =
      !spin.hovered && !spin.dragging && reelActive
        ? baseCamPos[2] - 0.14 + Math.cos(t * 0.68) * 0.18
        : baseCamPos[2]
    camera.position.x = THREE.MathUtils.damp(camera.position.x, baseCamPos[0], 5, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 5, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredZ, 5, dt)
    camera.lookAt(lookTarget[0], lookTarget[1], lookTarget[2])
  })

  return <group ref={groupRef}>{children}</group>
}

/** Thick blown-glass dome shader: crisp double-band Fresnel glass-thickness rim,
 *  curved overhead studio skylight softbox arch, subtle side window streak, and
 *  delicate lower condensation frost haze near the brass bezel collar. */
function CollectorGlassShell({
  rimColor,
  warmBounce,
}: {
  rimColor: string
  warmBounce: string
}) {
  const glassShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uRimColor: { value: new THREE.Color(rimColor) },
        uWarmBounce: { value: new THREE.Color(warmBounce) },
      },
      vertexShader: `
        varying vec3 vNormalV;
        varying vec3 vViewV;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewV = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uRimColor;
        uniform vec3 uWarmBounce;
        varying vec3 vNormalV;
        varying vec3 vViewV;
        varying vec3 vLocalPos;

        void main() {
          vec3 N = normalize(vNormalV);
          vec3 V = normalize(vViewV);
          float ndotv = max(dot(N, V), 0.0);

          // Crisp double-band blown-glass thickness rim (outer bright edge + inner refraction lip)
          float outerRim = pow(1.0 - ndotv, 4.2);
          float sharpEdge = smoothstep(0.0, 0.24, 1.0 - ndotv) * pow(1.0 - ndotv, 9.0);
          float innerWall = exp(-pow((ndotv - 0.34) / 0.09, 2.0)) * 0.22;

          // Curved overhead skylight window catchlight (double-pane arch feel)
          vec3 R = reflect(-V, N);
          float archMask = smoothstep(0.58, 0.90, R.y) * smoothstep(0.58, 0.20, abs(R.x + 0.08));
          float mullionV = smoothstep(0.018, 0.042, abs(R.x + 0.04));
          float mullionH = smoothstep(0.016, 0.038, abs(R.y - 0.77));
          float skylight = archMask * mix(0.28, 1.0, mullionV * mullionH) * 0.44;

          // Tight upper-left curved specular highlight bead
          vec3 keyDir = normalize(vec3(-0.46, 0.72, 0.52));
          float specKey = pow(max(dot(N, normalize(keyDir + V)), 0.0), 110.0) * 0.85;

          // Subtle slender right-hand studio rim reflection streak
          float sideStreak = smoothstep(0.62, 0.86, N.x)
            * smoothstep(-0.28, 0.12, vLocalPos.y)
            * smoothstep(0.72, 0.22, vLocalPos.y)
            * pow(1.0 - ndotv, 2.2)
            * 0.36;

          // Soft lower collar frost / condensation haze right above the brass seat
          float collarFrost = smoothstep(-0.08, -0.44, vLocalPos.y) * (0.14 + 0.28 * outerRim);

          // Tiny warm interior caustic bounce grazing the lower rim
          float lowerBounce = smoothstep(0.05, -0.42, vLocalPos.y) * outerRim * 0.28;

          // Fade cleanly at the bottom lip where glass enters the brass bezel
          float lipFade = smoothstep(-0.465, -0.39, vLocalPos.y);

          vec3 rimTint = mix(vec3(0.84, 0.94, 1.0), uRimColor, 0.36);
          vec3 col = vec3(0.0);
          col += rimTint * outerRim * 0.56;
          col += vec3(0.95, 0.98, 1.0) * sharpEdge * 0.62;
          col += mix(vec3(0.76, 0.9, 1.0), uRimColor, 0.25) * innerWall;
          col += vec3(0.93, 0.97, 1.0) * skylight;
          col += vec3(1.0, 0.99, 0.97) * specKey;
          col += mix(vec3(0.82, 0.93, 1.0), uRimColor, 0.22) * sideStreak;
          col += vec3(0.86, 0.93, 1.0) * collarFrost;
          col += uWarmBounce * lowerBounce;

          float silhouetteAA = smoothstep(0.0, 0.085, ndotv);
          float alpha = clamp(
            outerRim * 0.52 + sharpEdge * 0.58 + innerWall * 0.3 + skylight * 0.62 +
            specKey * 0.78 + sideStreak * 0.42 + collarFrost * 0.48 + lowerBounce * 0.34,
            0.0,
            0.88
          ) * lipFade * silhouetteAA;

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
  }, [rimColor, warmBounce])

  useEffect(() => () => glassShader.dispose(), [glassShader])

  // Glass sphere stops neatly at theta = 2.09 rad so its rim seats inside the brass bezel.
  return (
    <group position={[0, COLLECTOR_DOME_CENTER_Y, 0]}>
      <mesh renderOrder={6}>
        <sphereGeometry args={[COLLECTOR_DOME_RADIUS, 56, 40, 0, Math.PI * 2, 0, 2.09]} />
        <meshPhysicalMaterial
          transparent
          opacity={0.075}
          roughness={0.03}
          metalness={0.04}
          ior={1.5}
          reflectivity={1}
          color="#ffffff"
          clearcoat={1}
          clearcoatRoughness={0.025}
          envMapIntensity={1.45}
          depthWrite={false}
        />
      </mesh>
      <mesh renderOrder={7} material={glassShader}>
        <sphereGeometry args={[COLLECTOR_DOME_RADIUS + 0.012, 56, 40, 0, Math.PI * 2, 0, 2.09]} />
      </mesh>
    </group>
  )
}

function LegacyShell({
  rimColor,
  skyColor,
  daylight,
  clearcoatGlass,
  isSoftwareGl,
}: {
  rimColor: string
  skyColor: string
  daylight: boolean
  clearcoatGlass: boolean
  isSoftwareGl: boolean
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

  useEffect(() => () => fresnelMaterial.dispose(), [fresnelMaterial])

  const useClearcoat = daylight || clearcoatGlass || isSoftwareGl

  return (
    <group>
      {!useClearcoat && (
        <mesh renderOrder={-1}>
          <sphereGeometry args={[1.65, 36, 36]} />
          <meshBasicMaterial color={skyColor} side={THREE.BackSide} />
        </mesh>
      )}
      <mesh renderOrder={4}>
        <sphereGeometry args={[1.72, 48, 48]} />
        {useClearcoat ? (
          <meshPhysicalMaterial
            transparent
            opacity={0.05}
            roughness={0.02}
            metalness={0.02}
            ior={1.45}
            reflectivity={0.9}
            color="#ffffff"
            clearcoat={1}
            clearcoatRoughness={0.02}
            envMapIntensity={0.95}
            depthWrite={false}
          />
        ) : (
          <meshPhysicalMaterial
            transmission={0.94}
            roughness={0.02}
            thickness={0.14}
            ior={1.52}
            color="#ffffff"
            attenuationColor="#ffffff"
            attenuationDistance={9}
            clearcoat={1}
            clearcoatRoughness={0.03}
            depthWrite={false}
          />
        )}
      </mesh>
      <mesh renderOrder={5} material={fresnelMaterial}>
        <sphereGeometry args={[1.735, 40, 40]} />
      </mesh>
    </group>
  )
}

/** Triggers a fresh frame on resize or when waking from frameloop="demand" so
 *  the WebGL drawing buffer never stalls on a cleared frame. */
function ResizeAndWakeSync({ paused }: { paused: boolean }) {
  const { size, invalidate } = useThree()
  const prevPausedRef = useRef(paused)

  useEffect(() => {
    invalidate()
  }, [size.width, size.height, invalidate])

  useEffect(() => {
    if (prevPausedRef.current && !paused) {
      invalidate()
    }
    prevPausedRef.current = paused
  }, [paused, invalidate])

  return null
}

/** Fires onReady only after the diorama's children are mounted, the procedural
 *  environment cubemap has baked (or reached a fallback tick cap), shaders are
 *  pre-warmed on hardware GPUs, two real frames have rendered, and a paint frame
 *  has been scheduled — preventing empty globe flashes. */
function ReadyNotifier({ onReady }: { onReady?: () => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  const onReadyRef = useRef(onReady)
  const doneRef = useRef(false)
  const compiledRef = useRef(false)
  const envTicksRef = useRef(0)
  const frameCountRef = useRef(0)
  const rafIdRef = useRef<number | null>(null)

  onReadyRef.current = onReady

  useEffect(() => {
    invalidate()
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
    }
  }, [invalidate])

  useFrame(() => {
    if (doneRef.current) return

    if (!scene.environment && envTicksRef.current < 8) {
      envTicksRef.current += 1
      return
    }

    if (!compiledRef.current) {
      compiledRef.current = true
      if (!isSoftwareWebGLContext(gl.getContext())) {
        try {
          gl.compile(scene, camera)
        } catch {
          // Ignore driver-specific compile hints; normal draw compiles shaders
        }
      }
    }

    frameCountRef.current += 1
    if (frameCountRef.current < 2) return

    doneRef.current = true
    invalidate()
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null
      onReadyRef.current?.()
    })
  })

  return null
}

export function GlassSphere({
  children,
  rimColor = '#ffffff',
  skyColor = '#0c1020',
  daylight = false,
  eyeLevel = false,
  clearcoatGlass = false,
  collectorPlinth = false,
  plinthTheme = 'obsidian',
  motionReel = true,
  paused = false,
  onReady,
  onContextError,
  onContextRestored,
}: GlassSphereProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), [])
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null)
  const [contextGen, setContextGen] = useState(0)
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
  const stageRef = useRef<HTMLDivElement>(null)
  const invalidateRef = useRef<(() => void) | null>(null)
  const onContextErrorRef = useRef(onContextError)
  const onContextRestoredRef = useRef(onContextRestored)
  onContextErrorRef.current = onContextError
  onContextRestoredRef.current = onContextRestored

  useEffect(() => {
    if (!canvasEl) return
    const handleLost = (ev: Event) => {
      ev.preventDefault()
      onContextErrorRef.current?.()
    }
    const handleRestored = () => {
      setContextGen((g) => g + 1)
      invalidateRef.current?.()
      onContextRestoredRef.current?.()
    }
    canvasEl.addEventListener('webglcontextlost', handleLost)
    canvasEl.addEventListener('webglcontextrestored', handleRestored)
    return () => {
      canvasEl.removeEventListener('webglcontextlost', handleLost)
      canvasEl.removeEventListener('webglcontextrestored', handleRestored)
    }
  }, [canvasEl])

  const baseCamPos = useMemo<[number, number, number]>(() => {
    if (collectorPlinth) return [0, 1.62, 6.28]
    return daylight ? [0, 1.06, 4.18] : eyeLevel ? [0, 1.18, 4.04] : [0, 1.85, 3.85]
  }, [collectorPlinth, daylight, eyeLevel])

  const lookTarget = useMemo<[number, number, number]>(
    () => (collectorPlinth ? [0, 0.14, 0] : [0, 0, 0]),
    [collectorPlinth],
  )

  const camFov = collectorPlinth ? 38 : daylight ? 42 : eyeLevel ? 44 : 43
  const warmBounce =
    plinthTheme === 'cocoa' ? '#ffd28a' : plinthTheme === 'sandstone' ? '#fde68a' : '#7dd3fc'

  return (
    <div
      ref={stageRef}
      className={`glass-sphere-stage${collectorPlinth ? ' glass-sphere-stage--collector' : ''}`}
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
        spinRef.current.targetTiltX = ny * (collectorPlinth ? 0.28 : daylight ? 0.18 : 0.24)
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
        frameloop={paused ? 'demand' : 'always'}
        shadows={!isSoftwareGl && (daylight || collectorPlinth)}
        camera={{ position: baseCamPos, fov: camFov, near: 0.1, far: 30 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'default',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: collectorPlinth ? (daylight ? 1.06 : 1.04) : 1.0,
        }}
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        onCreated={({ gl, invalidate }) => {
          gl.setClearColor(0x000000, 0)
          invalidateRef.current = invalidate
          setCanvasEl(gl.domElement)
        }}
      >
        {!collectorPlinth && <color attach="background" args={[skyColor]} />}

        {daylight ? (
          <>
            {/* Luminous collector studio rig: warm golden key + crisp sky bounce + gentle front fill */}
            <ambientLight intensity={0.42} color="#fff4e8" />
            <hemisphereLight args={['#c7d9ff', '#7c4d58', 0.68]} />
            <directionalLight
              position={[3.0, 4.6, 3.4]}
              intensity={1.55}
              color="#fff0d4"
              castShadow={!isSoftwareGl}
              shadow-mapSize={[512, 512]}
              shadow-camera-near={0.5}
              shadow-camera-far={14}
              shadow-camera-left={-1.85}
              shadow-camera-right={1.85}
              shadow-camera-top={1.85}
              shadow-camera-bottom={-1.85}
              shadow-bias={-0.0012}
              shadow-normalBias={0.025}
            />
            <directionalLight position={[-3.4, 2.4, -2.6]} intensity={0.82} color="#a5d8ff" />
            <pointLight position={[0.8, 1.0, 2.8]} intensity={3.2} color="#fff2dc" distance={10} decay={2} />
            <Environment frames={1} resolution={isSoftwareGl ? 32 : 64} environmentIntensity={0.58}>
              <Lightformer
                form="rect"
                intensity={2.9}
                position={[0, 4.8, 2.4]}
                scale={[6, 1.8, 1]}
                rotation={[Math.PI / 3, 0, 0]}
                color="#fff9f0"
              />
              <Lightformer
                form="rect"
                intensity={1.8}
                position={[-4.0, 1.8, 1.6]}
                scale={[2.0, 4.5, 1]}
                rotation={[0, Math.PI / 2.2, 0]}
                color="#ffd8ec"
              />
              <Lightformer
                form="ring"
                intensity={1.6}
                position={[3.4, 1.6, -2.2]}
                scale={[2.8, 2.8, 1]}
                color="#c7d2fe"
              />
            </Environment>
          </>
        ) : (
          <>
            {/* Crisp polar-twilight collector studio rig */}
            <ambientLight intensity={0.58} color="#e6f2ff" />
            <hemisphereLight args={['#bae6fd', '#162238', 0.72]} />
            <directionalLight
              position={[2.8, 4.4, 3.8]}
              intensity={1.45}
              color="#eef6ff"
              castShadow={!isSoftwareGl && collectorPlinth}
              shadow-mapSize={[512, 512]}
              shadow-camera-near={0.5}
              shadow-camera-far={14}
              shadow-camera-left={-1.85}
              shadow-camera-right={1.85}
              shadow-camera-top={1.85}
              shadow-camera-bottom={-1.85}
              shadow-bias={-0.0012}
              shadow-normalBias={0.025}
            />
            <directionalLight position={[-3.0, 2.2, -2.8]} intensity={0.7} color="#67e8f9" />
            <pointLight position={[-2.2, 1.1, 2.6]} intensity={4.5} color="#dbeafe" distance={12} decay={2} />
            <Environment frames={1} resolution={isSoftwareGl ? 32 : 64} environmentIntensity={0.6}>
              <Lightformer
                form="rect"
                intensity={2.9}
                position={[0, 4.6, 2.2]}
                scale={[5.5, 1.6, 1]}
                rotation={[Math.PI / 3, 0, 0]}
                color="#ffffff"
              />
              <Lightformer
                form="rect"
                intensity={1.8}
                position={[-3.8, 1.6, 1.2]}
                scale={[1.8, 4.5, 1]}
                rotation={[0, Math.PI / 2.2, 0]}
                color="#e0f2fe"
              />
              <Lightformer
                form="ring"
                intensity={1.35}
                position={[3.2, 1.8, -2.2]}
                scale={[2.6, 2.6, 1]}
                color={rimColor}
              />
            </Environment>
          </>
        )}

        <InteractiveContent
          spinRef={spinRef}
          motionReel={motionReel}
          baseCamPos={baseCamPos}
          lookTarget={lookTarget}
          collectorPlinth={collectorPlinth}
        >
          {children}
        </InteractiveContent>

        {collectorPlinth ? (
          <>
            <CollectorPlinth theme={plinthTheme} />
            <CollectorGlassShell rimColor={rimColor} warmBounce={warmBounce} />
          </>
        ) : (
          <LegacyShell
            rimColor={rimColor}
            skyColor={skyColor}
            daylight={daylight}
            clearcoatGlass={clearcoatGlass}
            isSoftwareGl={isSoftwareGl}
          />
        )}

        <ResizeAndWakeSync paused={paused} />
        <ReadyNotifier key={contextGen} onReady={onReady} />
      </Canvas>
    </div>
  )
}
