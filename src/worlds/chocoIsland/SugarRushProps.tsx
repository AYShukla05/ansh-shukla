import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import {
  BackSide,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  type MeshBasicMaterial,
  ShaderMaterial,
  Shape,
  type Group,
  type Mesh,
} from 'three'
import { districts } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { BOUNCE_PADS, STAR_HOVER_Y, bouncePadPulse, type BouncePadSpec } from './sugarPropsLayout'
import { characterState } from './characterState'
import { useChocoStore } from './chocoStore'
import { useGameStore } from '../../store/useGameStore'
import { candy, candyShellMaterialProps, cookieMaterialProps, icingMaterialProps } from './materials/candyPalette'

function seededUnit(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7 + 42) * 43758.5453
  return n - Math.floor(n)
}

const CONFETTI_COLORS = [
  candy.candyPink,
  candy.goldBright,
  candy.candyTeal,
  candy.candyPurple,
  candy.candyRed,
  candy.candyYellow,
  candy.candyBlue,
]

interface ConfettiPiece {
  vx: number
  vy: number
  vz: number
  spinX: number
  spinY: number
  spinZ: number
  scale: number
  color: string
}

function SugarConfettiBurst({ celebrationAt }: { celebrationAt: number }) {
  const groupRef = useRef<Group>(null)
  const originRef = useRef<{ x: number; y: number; z: number } | null>(null)
  const pieceRefs = useRef<(Mesh | null)[]>([])

  const pieces = useMemo<ConfettiPiece[]>(() => {
    const out: ConfettiPiece[] = []
    for (let i = 0; i < 46; i++) {
      const angle = seededUnit(i, 1) * Math.PI * 2
      const horiz = 3.5 + seededUnit(i, 2) * 9.5
      out.push({
        vx: Math.cos(angle) * horiz,
        vy: 8.5 + seededUnit(i, 3) * 9.5,
        vz: Math.sin(angle) * horiz,
        spinX: (seededUnit(i, 4) - 0.5) * 12,
        spinY: (seededUnit(i, 5) - 0.5) * 12,
        spinZ: (seededUnit(i, 6) - 0.5) * 12,
        scale: 0.7 + seededUnit(i, 7) * 0.75,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })
    }
    return out
  }, [])

  useFrame(() => {
    if (!originRef.current) {
      originRef.current = {
        x: characterState.position.x,
        y: characterState.position.y + 1.8,
        z: characterState.position.z,
      }
      if (groupRef.current) {
        groupRef.current.position.set(originRef.current.x, originRef.current.y, originRef.current.z)
      }
    }
    const elapsed = Math.max(0, (performance.now() - celebrationAt) / 1000)
    const gravity = 11.5
    const drag = Math.exp(-elapsed * 0.55)
    const fade = elapsed > 3.2 ? Math.max(0, 1 - (elapsed - 3.2) / 1.1) : 1

    pieces.forEach((p, i) => {
      const mesh = pieceRefs.current[i]
      if (!mesh) return
      if (fade <= 0) {
        mesh.scale.setScalar(0)
        return
      }
      const x = p.vx * elapsed * drag
      const z = p.vz * elapsed * drag
      const y = Math.max(-1.2, p.vy * elapsed - 0.5 * gravity * elapsed * elapsed)
      mesh.position.set(x, y, z)
      mesh.rotation.set(p.spinX * elapsed, p.spinY * elapsed, p.spinZ * elapsed)
      mesh.scale.setScalar(p.scale * fade)
    })
  })

  return (
    <group ref={groupRef}>
      {pieces.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            pieceRefs.current[i] = el
          }}
        >
          <boxGeometry args={[0.38, 0.22, 0.08]} />
          <meshStandardMaterial
            color={p.color}
            emissive={p.color}
            emissiveIntensity={0.45}
            roughness={0.28}
            side={DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

function CharacterSparkleTrail() {
  const trailRef = useRef<Group>(null)

  useFrame(() => {
    if (!trailRef.current) return
    trailRef.current.position.set(
      characterState.position.x,
      characterState.position.y + 0.9,
      characterState.position.z,
    )
  })

  return (
    <group ref={trailRef}>
      <Sparkles
        count={24}
        scale={[3.4, 2.2, 3.4]}
        size={4.2}
        speed={1.0}
        opacity={0.85}
        color={candy.goldBright}
      />
    </group>
  )
}

function BouncePad({ pad }: { pad: BouncePadSpec }) {
  const cushionRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!cushionRef.current) return
    const pulseAt = bouncePadPulse[pad.id]
    const elapsed = pulseAt ? (performance.now() - pulseAt) / 1000 : 10
    if (elapsed < 0.45) {
      const squash = Math.sin((elapsed / 0.45) * Math.PI * 2) * Math.exp(-elapsed * 5)
      cushionRef.current.scale.set(1 + squash * 0.22, 1 - squash * 0.35, 1 + squash * 0.22)
    } else {
      const idle = 1 + Math.sin(clock.elapsedTime * 2.2 + pad.id) * 0.03
      cushionRef.current.scale.set(1, idle, 1)
    }
  })

  return (
    <group position={[pad.x, pad.y, pad.z]}>
      {/* Wafer rim */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[pad.radius, pad.radius + 0.35, 0.45, 24]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {/* Squishy frosted marshmallow cushion */}
      <group ref={cushionRef} position={[0, 0.42, 0]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[pad.radius - 0.35, pad.radius - 0.15, 0.96, 24]} />
          <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
        </mesh>
        <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[pad.radius - 0.55, 0.22, 10, 24]} />
          <meshStandardMaterial {...candyShellMaterialProps(pad.color)} />
        </mesh>
        <mesh position={[0, 1.0, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 0.12, 16]} />
          <meshStandardMaterial color={pad.color} emissive={pad.color} emissiveIntensity={0.45} roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

const STAR_GEO = (() => {
  const shape = new Shape()
  const points = 5
  const outerR = 2.15
  const innerR = 0.92
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r
    if (i === 0) shape.moveTo(px, py)
    else shape.lineTo(px, py)
  }
  shape.closePath()
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.14,
    bevelSegments: 2,
  })
  geo.center()
  return geo
})()

const STAR_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

// Normal-blended amber-gold → berry-magenta sky pillar so stars stay unmistakably
// visible against bright pastel skies and white frosting (additive beams wash out).
const STAR_BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorBottom;
  uniform vec3 uColorMid;
  uniform vec3 uColorTop;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float edge = pow(ndotv, 0.85);
    float bottomFade = smoothstep(0.0, 0.05, vUv.y);
    float topFade = pow(1.0 - smoothstep(0.32, 1.0, vUv.y), 1.5);
    float shimmer = 0.78 + 0.22 * sin(vUv.y * 28.0 - uTime * 3.4);
    float pulse = 0.9 + 0.1 * sin(uTime * 2.1);
    vec3 col = mix(uColorBottom, uColorMid, smoothstep(0.0, 0.44, vUv.y));
    col = mix(col, uColorTop, smoothstep(0.44, 0.96, vUv.y));
    float alpha = edge * bottomFade * topFade * shimmer * pulse * 0.62;
    gl_FragColor = vec4(col, alpha);
  }
`

function SugarStar({ x, y, z, index }: { x: number; y: number; z: number; index: number }) {
  const starRef = useRef<Group>(null)
  const ringARef = useRef<Mesh>(null)
  const ringBRef = useRef<Mesh>(null)
  const orbitRef = useRef<Group>(null)
  const highBeaconRef = useRef<Group>(null)
  const rippleRef = useRef<Mesh>(null)
  const rippleMatRef = useRef<MeshBasicMaterial>(null)

  const beamMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: STAR_BEAM_VERT,
        fragmentShader: STAR_BEAM_FRAG,
        uniforms: {
          uTime: { value: index * 1.1 },
          uColorBottom: { value: new Color(candy.starGlow) },
          uColorMid: { value: new Color(candy.starBeamTop) },
          uColorTop: { value: new Color(candy.starRim) },
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    [index],
  )

  useEffect(() => {
    return () => {
      beamMaterial.dispose()
    }
  }, [beamMaterial])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + index * 0.9
    beamMaterial.uniforms.uTime.value = t

    if (starRef.current) {
      starRef.current.rotation.y = t * 1.5
      starRef.current.position.y = Math.sin(t * 2.5) * 0.48
    }
    if (ringARef.current) {
      ringARef.current.rotation.x = Math.PI / 2 + 0.55
      ringARef.current.rotation.z = t * 1.1
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.x = Math.PI / 2 - 0.6
      ringBRef.current.rotation.y = -t * 1.35
    }
    if (orbitRef.current) {
      orbitRef.current.rotation.y = -t * 2.1
      orbitRef.current.rotation.z = Math.sin(t * 1.3) * 0.3
    }
    if (highBeaconRef.current) {
      highBeaconRef.current.rotation.y = -t * 1.3
      highBeaconRef.current.position.y = 30 + Math.sin(t * 2.1) * 1.35
    }
    if (rippleRef.current && rippleMatRef.current) {
      const cycle = (t * 0.52) % 1
      rippleRef.current.scale.setScalar(1 + cycle * 1.75)
      rippleMatRef.current.opacity = (1 - cycle) * 0.68
    }
  })

  return (
    <group position={[x, y, z]}>
      {/* Tall daytime-visible gradient sky pillar rising well above every canopy */}
      <mesh position={[0, 42.5, 0]} renderOrder={2} material={beamMaterial}>
        <cylinderGeometry args={[1.1, 2.35, 92, 16, 1, true]} />
      </mesh>

      {/* High-altitude treetop star beacon so stars can be spotted from across the isle */}
      <group ref={highBeaconRef} position={[0, 30, 0]}>
        <mesh geometry={STAR_GEO} scale={0.82}>
          <meshStandardMaterial
            color={candy.starCore}
            emissive={candy.starGlow}
            emissiveIntensity={1.9}
            roughness={0.16}
            toneMapped={false}
          />
        </mesh>
        <mesh geometry={STAR_GEO} scale={1.0}>
          <meshBasicMaterial color={candy.starRim} side={BackSide} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.55, 0.18, 8, 24]} />
          <meshBasicMaterial color={candy.starBeamTop} />
        </mesh>
      </group>

      {/* Pulsing concentric target pad hugging the ground/bridge */}
      <group position={[0, -STAR_HOVER_Y + 0.18, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.45, 24]} />
          <meshBasicMaterial
            color={candy.starCore}
            transparent
            opacity={0.42}
            side={DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.55, 2.25, 28]} />
          <meshBasicMaterial
            color={candy.starGlow}
            transparent
            opacity={0.88}
            side={DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.35, 3.0, 28]} />
          <meshBasicMaterial
            color={candy.starRim}
            transparent
            opacity={0.78}
            side={DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
        <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.9, 2.45, 28]} />
          <meshBasicMaterial
            ref={rippleMatRef}
            color={candy.starBeamTop}
            transparent
            opacity={0.65}
            side={DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      </group>

      {/* Local sparkle burst framing the collectible */}
      <Sparkles count={14} scale={6.5} size={6} speed={0.8} opacity={0.92} color={candy.starCore} />

      {/* Bobbing, blooming 5-pointed gold star with crisp berry-magenta outline rim */}
      <group ref={starRef}>
        <mesh geometry={STAR_GEO} castShadow>
          <meshStandardMaterial
            color={candy.starCore}
            emissive={candy.starGlow}
            emissiveIntensity={2.0}
            roughness={0.14}
            metalness={0.2}
            toneMapped={false}
          />
        </mesh>
        <mesh geometry={STAR_GEO} scale={1.19}>
          <meshStandardMaterial
            color={candy.starRim}
            emissive={candy.starRim}
            emissiveIntensity={0.35}
            roughness={0.4}
            side={BackSide}
          />
        </mesh>
        <mesh ref={ringARef}>
          <torusGeometry args={[2.7, 0.12, 8, 32]} />
          <meshBasicMaterial color={candy.starCore} transparent opacity={0.9} toneMapped={false} />
        </mesh>
        <mesh ref={ringBRef}>
          <torusGeometry args={[3.25, 0.1, 8, 32]} />
          <meshBasicMaterial color={candy.starBeamTop} transparent opacity={0.85} />
        </mesh>
        <group ref={orbitRef}>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2
            const isPink = i % 2 === 1
            return (
              <mesh key={i} position={[Math.cos(a) * 3.1, Math.sin(a * 2) * 0.65, Math.sin(a) * 3.1]}>
                <octahedronGeometry args={[0.32, 0]} />
                <meshBasicMaterial
                  color={isPink ? candy.starBeamTop : candy.cream}
                  toneMapped={false}
                />
              </mesh>
            )
          })}
        </group>
      </group>
    </group>
  )
}

function UnvisitedLandmarkBeacon({ x, z, index }: { x: number; z: number; index: number }) {
  const ringRef = useRef<Group>(null)
  const y = getTerrainHeight(x, z) + 22

  useFrame(({ clock }) => {
    if (!ringRef.current) return
    const t = clock.elapsedTime + index * 0.9
    ringRef.current.rotation.y = t * 0.7
    ringRef.current.position.y = y + Math.sin(t * 1.4) * 1.2
  })

  return (
    <group ref={ringRef} position={[x, y, z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.4, 0.22, 8, 24]} />
        <meshStandardMaterial
          color={candy.goldBright}
          emissive={candy.candyYellow}
          emissiveIntensity={0.55}
          transparent
          opacity={0.75}
        />
      </mesh>
    </group>
  )
}

/** Interactive toys & dreamy atmospheric motion across Bonbon Isle:
 *  - 6 squishy marshmallow bounce pads
 *  - 5 collectible golden sugar stars + confetti burst & sparkle glide boost
 *  - Subtle floating halos over unvisited landmarks
 *  - Drifting valley sugar-dust sparkles */
export function SugarRushProps() {
  const sugarStars = useChocoStore((s) => s.sugarStars)
  const collectedStars = useChocoStore((s) => s.collectedStars)
  const starCelebrationAt = useChocoStore((s) => s.starCelebrationAt)
  const sugarRushUnlocked = useChocoStore((s) => s.sugarRushUnlocked)
  const visited = useGameStore((s) => s.visitedSectionIds)

  return (
    <group>
      <Sparkles
        count={90}
        scale={[360, 48, 320]}
        position={[0, 18, 0]}
        size={4.5}
        speed={0.35}
        opacity={0.48}
        color={candy.skyPink}
      />

      {BOUNCE_PADS.map((pad) => (
        <BouncePad key={pad.id} pad={pad} />
      ))}

      {sugarStars.map(
        (star) =>
          !collectedStars.includes(star.id) && (
            <SugarStar
              key={`${star.id}-${star.x.toFixed(1)}-${star.z.toFixed(1)}`}
              x={star.x}
              y={star.y}
              z={star.z}
              index={star.id}
            />
          ),
      )}

      {starCelebrationAt !== null && <SugarConfettiBurst key={starCelebrationAt} celebrationAt={starCelebrationAt} />}

      {sugarRushUnlocked && <CharacterSparkleTrail />}

      {districts.map((d, i) =>
        !visited.includes(d.id) ? (
          <UnvisitedLandmarkBeacon key={d.id} x={d.position[0]} z={d.position[1]} index={i} />
        ) : null,
      )}
    </group>
  )
}

