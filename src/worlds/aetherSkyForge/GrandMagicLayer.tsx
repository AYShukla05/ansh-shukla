import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  NormalBlending,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { airshipState } from './airshipState'
import { AETHER_CRYSTALS, SKY_DISTRICTS, VIADUCT_RING_RADIUS } from './islandLayout'
import { skyPalette, type SkyForgeMood } from './palette'
import { getGlowSpriteTexture } from './proceduralTextures'
import { playBellTollSound, playCrystalChime } from './skyForgeAudio'
import { useSkyForgeStore } from './skyForgeStore'

const RAINBOW_VERT = `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RAINBOW_FRAG = `
  uniform float uOpacity;
  uniform float uInnerR;
  uniform float uOuterR;
  varying vec2 vLocal;

  vec3 spectrum(float t) {
    vec3 c0 = vec3(0.95, 0.34, 0.38);
    vec3 c1 = vec3(0.98, 0.60, 0.24);
    vec3 c2 = vec3(0.97, 0.89, 0.32);
    vec3 c3 = vec3(0.32, 0.82, 0.56);
    vec3 c4 = vec3(0.28, 0.62, 0.94);
    vec3 c5 = vec3(0.58, 0.38, 0.90);
    if (t < 0.2) return mix(c0, c1, t / 0.2);
    if (t < 0.4) return mix(c1, c2, (t - 0.2) / 0.2);
    if (t < 0.6) return mix(c2, c3, (t - 0.4) / 0.2);
    if (t < 0.8) return mix(c3, c4, (t - 0.6) / 0.2);
    return mix(c4, c5, (t - 0.8) / 0.2);
  }

  void main() {
    float r = length(vLocal);
    float band = clamp((r - uInnerR) / max(0.001, uOuterR - uInnerR), 0.0, 1.0);
    float ang = atan(vLocal.y, vLocal.x); // 0..PI along upper arch
    float edgeAng = smoothstep(0.12, 0.48, ang) * smoothstep(3.02, 2.66, ang);
    float edgeR = smoothstep(0.0, 0.22, band) * smoothstep(1.0, 0.78, band);
    float alpha = edgeAng * edgeR * uOpacity;
    gl_FragColor = vec4(spectrum(1.0 - band), alpha);
  }
`

interface ShockwaveSpec {
  active: boolean
  age: number
  duration: number
  origin: Vector3
  maxScale: number
  color: Color
}

function SkyTramCar({
  glowTex,
  isLead,
}: {
  glowTex: ReturnType<typeof getGlowSpriteTexture>
  isLead: boolean
}) {
  return (
    <group>
      {/* Brass undercarriage & bogie wheel pairs */}
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[4.4, 0.26, 2.05]} />
        <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.32} />
      </mesh>
      {[-1.55, 1.55].map((wx) =>
        [-0.95, 0.95].map((wz) => (
          <mesh key={`${wx}-${wz}`} position={[wx, 0.12, wz]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.14, 10]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.22} />
          </mesh>
        )),
      )}
      {/* Verdigris lacquered carriage body */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <boxGeometry args={[4.25, 1.78, 1.98]} />
        <meshStandardMaterial color="#1f6d6a" roughness={0.42} metalness={0.36} />
      </mesh>
      {/* Brass belt-line trim */}
      <mesh position={[0, 0.88, 0]}>
        <boxGeometry args={[4.38, 0.14, 2.08]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Warm glowing passenger arched windows on both sides */}
      {[-1.32, 0, 1.32].map((wx) =>
        [-1.01, 1.01].map((wz) => (
          <mesh key={`w-${wx}-${wz}`} position={[wx, 1.34, wz]} rotation={[0, wz > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[0.88, 0.82]} />
            <meshStandardMaterial
              color="#fff4cc"
              emissive="#ffbd59"
              emissiveIntensity={1.6}
              roughness={0.18}
            />
          </mesh>
        )),
      )}
      {/* Curved barrel roof + brass ridge rail */}
      <mesh position={[0, 2.13, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.06, 1.06, 4.46, 14, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#2b3d54" roughness={0.48} metalness={0.42} />
      </mesh>
      <mesh position={[0, 3.22, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 4.42, 6]} />
        <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Lead cab brass headlamp & pantograph arc frame */}
      {isLead && (
        <>
          <mesh position={[2.22, 1.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.24, 0.3, 0.28, 10]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[2.38, 1.02, 0]}>
            <sphereGeometry args={[0.2, 8, 8]} />
            <meshStandardMaterial color="#fff9dd" emissive="#ffd166" emissiveIntensity={2.3} toneMapped={false} />
          </mesh>
          <sprite position={[2.45, 1.02, 0]} scale={[3.8, 3.8, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffd67c"
              transparent
              opacity={0.72}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
          {/* Brass pantograph collector diamond */}
          <mesh position={[0.4, 3.65, 0]} rotation={[0, 0, 0.45]}>
            <cylinderGeometry args={[0.04, 0.04, 1.0, 5]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[-0.4, 3.65, 0]} rotation={[0, 0, -0.45]}>
            <cylinderGeometry args={[0.04, 0.04, 1.0, 5]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 4.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 1.5, 6]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
        </>
      )}
    </group>
  )
}

interface MantaSpec {
  radiusX: number
  radiusZ: number
  yBase: number
  speed: number
  phase: number
  scale: number
  color: string
  glow: string
}

const MANTA_SPECS: MantaSpec[] = [
  { radiusX: 62, radiusZ: 46, yBase: 38, speed: 0.12, phase: 0.2, scale: 1.45, color: '#2b4d6e', glow: '#72ebff' },
  { radiusX: 78, radiusZ: 56, yBase: 46, speed: -0.095, phase: 2.3, scale: 1.25, color: '#39527a', glow: '#ffd67c' },
  { radiusX: 54, radiusZ: 68, yBase: 32, speed: 0.145, phase: 4.1, scale: 1.15, color: '#235966', glow: '#7efce0' },
]

/** Adds grand living world magic: Clockwork Sky-Tram on the viaduct, soaring Aether-Mantas,
 *  Daytime Rainbow Arc, choreographed Mood Transition Wave, tactile Flight Shockwaves & All-Crystals Finale. */
export function GrandMagicLayer() {
  const reducedMotion = usePrefersReducedMotion()
  const mood = useSkyForgeStore((s) => s.mood)
  const collectedCount = useSkyForgeStore((s) => s.collectedCrystals.length)
  const ringsClearedCount = useSkyForgeStore((s) => s.ringsCleared.length)
  const spellPulse = useSkyForgeStore((s) => s.spellPulse)
  const bellRingPulse = useSkyForgeStore((s) => s.bellRingPulse)
  const hoopScorePulse = useSkyForgeStore((s) => s.hoopScorePulse)

  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const tramLeadRef = useRef<Group>(null)
  const tramTrailRef = useRef<Group>(null)
  const mantaRefs = useRef<(Group | null)[]>([])
  const leftWingRefs = useRef<(Group | null)[]>([])
  const rightWingRefs = useRef<(Group | null)[]>([])
  const moodWaveRef = useRef<Mesh>(null)
  const moodWaveMatRef = useRef<MeshBasicMaterial>(null)
  const actionWaveRef = useRef<Mesh>(null)
  const actionWaveMatRef = useRef<MeshBasicMaterial>(null)
  const finaleBeamRef = useRef<Mesh>(null)
  const finaleLanternsRef = useRef<Group>(null)
  const leyLinesRef = useRef<Group>(null)

  const prevMoodRef = useRef<SkyForgeMood>(mood)
  const prevRingsRef = useRef(ringsClearedCount)
  const prevSpellRef = useRef(spellPulse)
  const prevBellRef = useRef(bellRingPulse)
  const prevHoopRef = useRef(hoopScorePulse)

  const moodWaveState = useRef<ShockwaveSpec>({
    active: false,
    age: 0,
    duration: 1.35,
    origin: new Vector3(0, 2.0, -2.5),
    maxScale: 120,
    color: new Color('#ffd478'),
  })

  const actionWaveState = useRef<ShockwaveSpec>({
    active: false,
    age: 0,
    duration: 0.95,
    origin: new Vector3(0, 20, 0),
    maxScale: 24,
    color: new Color('#7ef6ff'),
  })

  // Daytime high-altitude prismatic rainbow shader (polar coordinates, NormalBlending prevents sky whiteout)
  const rainbowMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0.26 },
          uInnerR: { value: 76.0 },
          uOuterR: { value: 86.0 },
        },
        vertexShader: RAINBOW_VERT,
        fragmentShader: RAINBOW_FRAG,
        transparent: true,
        side: DoubleSide,
        blending: NormalBlending,
        depthWrite: false,
      }),
    [],
  )

  // Glowing golden-cyan constellation ley-line arcs uniting all 6 districts for the All-Crystals Finale
  const leyGeos = useMemo(() => {
    const center = new Vector3(0, 34, -2.5)
    return SKY_DISTRICTS.filter((d) => d.id !== 'about').map((d) => {
      const target = new Vector3(d.position[0], d.deckY + 14, d.position[1])
      const mid = center.clone().lerp(target, 0.5)
      mid.y += 18
      const curve = new CatmullRomCurve3([center, mid, target])
      return new TubeGeometry(curve, 24, 0.22, 6, false)
    })
  }, [])

  useEffect(() => {
    return () => {
      rainbowMat.dispose()
      leyGeos.forEach((g) => g.dispose())
    }
  }, [rainbowMat, leyGeos])

  // Trigger choreographed expanding wave & gentle chime when switching moods
  useEffect(() => {
    if (prevMoodRef.current === mood) return
    prevMoodRef.current = mood
    moodWaveState.current.active = true
    moodWaveState.current.age = 0
    moodWaveState.current.origin.set(0, 2.0, -2.5)
    moodWaveState.current.color.set(
      mood === 'sunset' ? '#ff9d47' : mood === 'night' ? '#70b7ff' : '#fff0a8',
    )
    if (mood === 'night') playBellTollSound()
    else playCrystalChime()
  }, [mood])

  // Trigger tactile flight shockwave ring on spells, bell tolls, rune rings, and hoops
  useEffect(() => {
    if (ringsClearedCount > prevRingsRef.current) {
      actionWaveState.current = {
        active: true,
        age: 0,
        duration: 0.9,
        origin: airshipState.position.clone(),
        maxScale: 26,
        color: new Color('#ffd966'),
      }
    }
    prevRingsRef.current = ringsClearedCount
  }, [ringsClearedCount])

  useEffect(() => {
    if (spellPulse !== prevSpellRef.current) {
      prevSpellRef.current = spellPulse
      actionWaveState.current = {
        active: true,
        age: 0,
        duration: 0.85,
        origin: airshipState.position.clone(),
        maxScale: 22,
        color: new Color('#85efff'),
      }
    }
  }, [spellPulse])

  useEffect(() => {
    if (bellRingPulse !== prevBellRef.current) {
      prevBellRef.current = bellRingPulse
      actionWaveState.current = {
        active: true,
        age: 0,
        duration: 1.4,
        origin: new Vector3(0, 26, -2.5),
        maxScale: 62,
        color: new Color('#ffd166'),
      }
    }
  }, [bellRingPulse])

  useEffect(() => {
    if (hoopScorePulse !== prevHoopRef.current) {
      prevHoopRef.current = hoopScorePulse
      actionWaveState.current = {
        active: true,
        age: 0,
        duration: 0.95,
        origin: airshipState.position.clone(),
        maxScale: 24,
        color: new Color('#ffbe5c'),
      }
    }
  }, [hoopScorePulse])

  const allCrystalsCollected = collectedCount >= AETHER_CRYSTALS.length

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const m = useSkyForgeStore.getState().mood

    // 1. Articulated Clockwork Sky-Tram gliding smoothly back & forth along the curved aqueduct
    const tramRate = reducedMotion ? 0.04 : 0.14
    const phase = Math.sin(t * tramRate) * 0.5 + 0.5 // smooth ease-in-out at endpoints!
    const angMin = Math.PI * 0.99
    const angMax = Math.PI * 2.01
    const leadAng = angMin + phase * (angMax - angMin)
    const dir = Math.cos(t * tramRate) >= 0 ? 1 : -1
    const trailAng = leadAng - dir * 0.082
    const yRail = 3.68
    const r = VIADUCT_RING_RADIUS

    if (tramLeadRef.current) {
      tramLeadRef.current.position.set(Math.cos(leadAng) * r, yRail, Math.sin(leadAng) * r)
      tramLeadRef.current.rotation.set(0, -leadAng + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0)
    }
    if (tramTrailRef.current) {
      tramTrailRef.current.position.set(Math.cos(trailAng) * r, yRail, Math.sin(trailAng) * r)
      tramTrailRef.current.rotation.set(0, -trailAng + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0)
    }

    // 2. Soaring Bioluminescent Aether-Mantas banking gracefully around the skyline
    MANTA_SPECS.forEach((ms, i) => {
      const grp = mantaRefs.current[i]
      if (!grp) return
      const a = ms.phase + t * (reducedMotion ? ms.speed * 0.25 : ms.speed)
      const mx = Math.cos(a) * ms.radiusX
      const mz = Math.sin(a) * ms.radiusZ - 14
      const my = ms.yBase + Math.sin(a * 2.0 + i) * 6.5
      const vx = -Math.sin(a) * ms.radiusX * ms.speed
      const vz = Math.cos(a) * ms.radiusZ * ms.speed
      grp.position.set(mx, my, mz)
      grp.rotation.set(
        Math.sin(t * 0.7 + i) * 0.08,
        Math.atan2(vx, vz),
        Math.cos(a * 2.0) * 0.2,
      )
      const flap = reducedMotion ? 0 : Math.sin(t * 2.6 + i * 1.4) * 0.34
      const lw = leftWingRefs.current[i]
      const rw = rightWingRefs.current[i]
      if (lw) lw.rotation.z = flap
      if (rw) rw.rotation.z = -flap
    })

    // 3. Daytime high-altitude prismatic rainbow smoothly fading with mood
    const targetRb = m === 'day' ? 0.26 : m === 'sunset' ? 0.10 : 0.0
    rainbowMat.uniforms.uOpacity.value += (targetRb - rainbowMat.uniforms.uOpacity.value) * Math.min(1, dt * 4.0)

    // 4. Choreographed mood transition wave ring
    if (moodWaveRef.current && moodWaveMatRef.current) {
      const ws = moodWaveState.current
      if (ws.active) {
        ws.age += dt
        const p = ws.age / ws.duration
        if (p >= 1) {
          ws.active = false
          moodWaveRef.current.visible = false
        } else {
          moodWaveRef.current.visible = true
          const ease = 1 - Math.pow(1 - p, 2.5)
          const sc = 4 + ease * ws.maxScale
          moodWaveRef.current.position.copy(ws.origin)
          moodWaveRef.current.scale.set(sc, sc, 1)
          moodWaveMatRef.current.color.copy(ws.color)
          moodWaveMatRef.current.opacity = (1 - p) * (1 - p) * 0.36
        }
      }
    }

    // 5. Tactile flight action shockwave ring
    if (actionWaveRef.current && actionWaveMatRef.current) {
      const aw = actionWaveState.current
      if (aw.active) {
        aw.age += dt
        const p = aw.age / aw.duration
        if (p >= 1) {
          aw.active = false
          actionWaveRef.current.visible = false
        } else {
          actionWaveRef.current.visible = true
          const ease = 1 - Math.pow(1 - p, 3.0)
          const sc = 1.6 + ease * aw.maxScale
          actionWaveRef.current.position.copy(aw.origin)
          actionWaveRef.current.scale.set(sc, sc, 1)
          actionWaveMatRef.current.color.copy(aw.color)
          actionWaveMatRef.current.opacity = (1 - p) * 0.85
        }
      }
    }

    // 6. All-Crystals Finale animations
    if (finaleLanternsRef.current && allCrystalsCollected) {
      finaleLanternsRef.current.rotation.y = t * (reducedMotion ? 0.08 : 0.32)
    }
    if (finaleBeamRef.current && allCrystalsCollected) {
      const s = 1 + Math.sin(t * 2.2) * 0.14
      finaleBeamRef.current.scale.set(s, 1, s)
    }
    if (leyLinesRef.current && allCrystalsCollected) {
      leyLinesRef.current.children.forEach((child, idx) => {
        const mesh = child as Mesh
        const mat = mesh.material as MeshBasicMaterial
        mat.opacity = 0.28 + Math.sin(t * 2.4 + idx * 0.9) * 0.14
      })
    }
  })

  return (
    <group name="grand-magic-layer">
      {/* 1. Articulated Clockwork Sky-Tram gliding along the curved stone viaduct */}
      <group ref={tramLeadRef} name="sky-tram-lead">
        <SkyTramCar glowTex={glowTex} isLead />
      </group>
      <group ref={tramTrailRef} name="sky-tram-coach">
        <SkyTramCar glowTex={glowTex} isLead={false} />
      </group>

      {/* 2. Soaring Bioluminescent Aether-Mantas */}
      {MANTA_SPECS.map((ms, i) => (
        <group
          key={`manta-${i}`}
          ref={(el) => {
            mantaRefs.current[i] = el
          }}
          scale={ms.scale}
        >
          {/* Sleek central body */}
          <mesh scale={[1.1, 0.28, 2.3]}>
            <octahedronGeometry args={[1.4, 1]} />
            <meshStandardMaterial color={ms.color} emissive={ms.glow} emissiveIntensity={0.28} roughness={0.42} />
          </mesh>
          {/* Undulating Left & Right Pectoral Wings */}
          <group
            ref={(el) => {
              leftWingRefs.current[i] = el
            }}
            position={[-0.95, 0, 0.1]}
          >
            <mesh position={[-1.95, 0, -0.15]} scale={[2.1, 0.08, 1.35]} rotation={[0, 0.25, 0]}>
              <coneGeometry args={[1.15, 2.0, 4]} />
              <meshStandardMaterial color={ms.color} emissive={ms.glow} emissiveIntensity={0.4} roughness={0.36} />
            </mesh>
            <sprite position={[-3.3, 0, -0.35]} scale={[2.2, 2.2, 1]}>
              <spriteMaterial
                map={glowTex}
                color={ms.glow}
                transparent
                opacity={mood === 'night' ? 0.72 : 0.35}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
          <group
            ref={(el) => {
              rightWingRefs.current[i] = el
            }}
            position={[0.95, 0, 0.1]}
          >
            <mesh position={[1.95, 0, -0.15]} scale={[2.1, 0.08, 1.35]} rotation={[0, -0.25, 0]}>
              <coneGeometry args={[1.15, 2.0, 4]} />
              <meshStandardMaterial color={ms.color} emissive={ms.glow} emissiveIntensity={0.4} roughness={0.36} />
            </mesh>
            <sprite position={[3.3, 0, -0.35]} scale={[2.2, 2.2, 1]}>
              <spriteMaterial
                map={glowTex}
                color={ms.glow}
                transparent
                opacity={mood === 'night' ? 0.72 : 0.35}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
          {/* Long glowing trailing ribbon tail */}
          <mesh position={[0, -0.08, -4.6]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.14, 4.6, 5]} />
            <meshBasicMaterial color={ms.glow} transparent opacity={0.62} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* 3. High-altitude prismatic rainbow arc shifted clear of the Noon sun glare */}
      <mesh position={[-24, 9, -128]} rotation={[0, 0.14, 0]} material={rainbowMat}>
        <ringGeometry args={[76, 86, 64, 1, 0.12, Math.PI - 0.24]} />
      </mesh>

      {/* 4. Choreographed subtle mood transition shimmer ring below the Citadel deck */}
      <mesh ref={moodWaveRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.955, 1.0, 72]} />
        <meshBasicMaterial
          ref={moodWaveMatRef}
          color="#ffd478"
          transparent
          opacity={0}
          side={DoubleSide}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 5. Tactile flight magic shockwave ring */}
      <mesh ref={actionWaveRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.84, 1.0, 48]} />
        <meshBasicMaterial
          ref={actionWaveMatRef}
          color="#85efff"
          transparent
          opacity={0}
          side={DoubleSide}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 6. Realm-Wide Finale: Constellation Ley-Lines, Spire Light Pillar & Celebratory Lantern Spiral */}
      {allCrystalsCollected && (
        <group name="aether-finale">
          <group ref={leyLinesRef}>
            {leyGeos.map((geo, i) => (
              <mesh key={`ley-${i}`} geometry={geo}>
                <meshBasicMaterial
                  color={i % 2 === 0 ? '#ffd87a' : '#7ef4ff'}
                  transparent
                  opacity={0.34}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>
          <mesh ref={finaleBeamRef} position={[0, 74, -2.5]}>
            <cylinderGeometry args={[0.45, 2.6, 88, 16, 1, true]} />
            <meshBasicMaterial
              color="#ffe599"
              transparent
              opacity={0.18}
              side={DoubleSide}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <group ref={finaleLanternsRef} position={[0, 12, -2.5]}>
            {Array.from({ length: 18 }).map((_, i) => {
              const a = (i / 18) * Math.PI * 2
              const rad = 18 + (i % 3) * 8
              const y = i * 2.8
              return (
                <sprite key={`fl-${i}`} position={[Math.cos(a) * rad, y, Math.sin(a) * rad]} scale={[2.8, 2.8, 1]}>
                  <spriteMaterial
                    map={glowTex}
                    color={i % 2 === 0 ? '#ffcf6e' : '#8ae8ff'}
                    transparent
                    opacity={0.85}
                    blending={AdditiveBlending}
                    depthWrite={false}
                  />
                </sprite>
              )
            })}
          </group>
        </group>
      )}
    </group>
  )
}
