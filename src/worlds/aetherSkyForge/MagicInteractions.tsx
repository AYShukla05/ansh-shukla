import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Group,
  type PointLight,
} from 'three'
import { airshipState } from './airshipState'
import {
  GREAT_HALL_DECK_Y,
  GREAT_HALL_POS,
  OWLERY_DECK_Y,
  OWLERY_POS,
  QUIDDITCH_DECK_Y,
  QUIDDITCH_POS,
  getSkyDistrict,
} from './islandLayout'
import { MOOD_CONFIG, skyPalette } from './palette'
import { getCrispStarGlowTexture } from './proceduralTextures'
import { playBellTollSound, playHoopScoreSound, playSnitchCatchSound, playSpellCastSound } from './skyForgeAudio'
import { useSkyForgeStore } from './skyForgeStore'

const _obj = new Object3D()

interface FlightRingSpec {
  id: string
  pos: [number, number, number]
  rotY: number
  label: string
}

export const FLIGHT_COURSE_RINGS: FlightRingSpec[] = [
  { id: 'r1', pos: [0, 26.0, 54.0], rotY: 0, label: 'Gateway Arc' },
  { id: 'r2', pos: [-62.0, 30.0, 9.0], rotY: 0.55, label: 'Foundry Pass' },
  { id: 'r3', pos: [0, 52.0, -68.0], rotY: 0, label: 'Spire Crown' },
  { id: 'r4', pos: [65.0, 36.0, -30.0], rotY: -0.55, label: 'Owlery Dive' },
  { id: 'r5', pos: [52.0, 34.0, 34.0], rotY: 0.85, label: 'Orrery Sweep' },
]

const QUIDDITCH_HOOP_WORLD_POSITIONS: Array<{ pos: [number, number, number]; name: string }> = [
  // North trio (matched to QuidditchHoops scale 1.35)
  { pos: [QUIDDITCH_POS[0] - 4.18, QUIDDITCH_DECK_Y + 16.0, QUIDDITCH_POS[1] - 14.58], name: 'North Left Hoop!' },
  { pos: [QUIDDITCH_POS[0], QUIDDITCH_DECK_Y + 20.45, QUIDDITCH_POS[1] - 14.58], name: 'North High Hoop!' },
  { pos: [QUIDDITCH_POS[0] + 4.18, QUIDDITCH_DECK_Y + 16.0, QUIDDITCH_POS[1] - 14.58], name: 'North Right Hoop!' },
  // South trio
  { pos: [QUIDDITCH_POS[0] - 4.18, QUIDDITCH_DECK_Y + 16.0, QUIDDITCH_POS[1] + 14.58], name: 'South Left Hoop!' },
  { pos: [QUIDDITCH_POS[0], QUIDDITCH_DECK_Y + 20.45, QUIDDITCH_POS[1] + 14.58], name: 'South High Hoop!' },
  { pos: [QUIDDITCH_POS[0] + 4.18, QUIDDITCH_DECK_Y + 16.0, QUIDDITCH_POS[1] + 14.58], name: 'South Right Hoop!' },
]

const GODRAY_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const GODRAY_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float vFade = smoothstep(0.0, 0.35, vUv.y) * pow(smoothstep(1.0, 0.05, vUv.y), 1.6);
    float shimmer = 0.78 + 0.22 * sin(vUv.x * 12.566 + uTime * 0.65);
    gl_FragColor = vec4(uColor, vFade * shimmer * uOpacity);
  }
`

const SPELL_VERT = `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SPELL_FRAG = `
  uniform vec3 uInner;
  uniform vec3 uRim;
  uniform float uOpacity;
  uniform float uTime;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  void main() {
    vec3 n = normalize(vNormalView);
    vec3 v = normalize(vViewPos);
    float ndv = max(0.0, dot(n, v));
    // Soft feathered aurora bell-curve (zero hard edge slicing across mountains!)
    float shell = pow(1.0 - ndv, 1.8) * smoothstep(0.0, 0.34, ndv);
    float shimmer = 0.65 + 0.35 * sin(vLocalPos.x * 5.0 + uTime * 4.5) * cos(vLocalPos.y * 6.0 - uTime * 3.8);
    float softCore = pow(ndv, 2.4) * 0.14;
    vec3 col = mix(uInner, uRim, smoothstep(0.1, 0.85, 1.0 - ndv));
    float alpha = (shell * 0.92 * shimmer + softCore) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`

export function MagicInteractions() {
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const ringsCleared = useSkyForgeStore((s) => s.ringsCleared)
  const spellPulse = useSkyForgeStore((s) => s.spellPulse)

  const astrolabeARef = useRef<Group>(null)
  const astrolabeBRef = useRef<Group>(null)
  const astrolabeCRef = useRef<Group>(null)
  const ringRefs = useRef<(Group | null)[]>([])
  const festoonMatRef = useRef<MeshBasicMaterial>(null)
  const festoonBulbRef = useRef<InstancedMesh>(null)
  const festoonBulbGeo = useMemo(() => new SphereGeometry(0.18, 6, 6), [])
  const festoonBulbMat = useMemo(() => new MeshBasicMaterial({ color: '#ffe599', toneMapped: false }), [])

  const spellWaveRef = useRef<Group>(null)
  const spellLightRef = useRef<PointLight>(null)
  const spellRingMatRef = useRef<MeshBasicMaterial>(null)
  const spellSparkRef = useRef<Group>(null)
  const spellStateRef = useRef({ active: false, age: 0, origin: new Vector3() })
  const lastSpellPulseRef = useRef(spellPulse)
  const spellSparkDirs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2
        const y = Math.sin(i * 2.3) * 0.36
        return [Math.cos(a), y, Math.sin(a)] as [number, number, number]
      }),
    [],
  )
  const spellMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uInner: { value: new Color('#38bdf8') },
          uRim: { value: new Color('#d9e8ff') },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: SPELL_VERT,
        fragmentShader: SPELL_FRAG,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  const burstGroupRef = useRef<Group>(null)
  const burstStateRef = useRef({ active: false, age: 0, origin: new Vector3(), color: '#ffd966' })

  const hoopCooldownRef = useRef<number[]>(QUIDDITCH_HOOP_WORLD_POSITIONS.map(() => 0))
  const bellCooldownRef = useRef(0)

  const godRayGeo = useMemo(() => new CylinderGeometry(2.6, 8.2, 42, 16, 1, true), [])
  const godRayMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color('#ffe09e') },
          uOpacity: { value: 0.08 },
          uTime: { value: 0 },
        },
        vertexShader: GODRAY_VERT,
        fragmentShader: GODRAY_FRAG,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  // Graceful catenary fairy-light magic festoons radiating from Clocktower out to surrounding castle wings
  const { festoonCurves, bulbPositions } = useMemo(() => {
    const about = getSkyDistrict('about')
    const edu = getSkyDistrict('education')
    const exp = getSkyDistrict('experience')
    const skills = getSkyDistrict('skills')
    const project = getSkyDistrict('project')

    const apexL = new Vector3(about.position[0] - 5.2, 39.2, about.position[1] - 0.5)
    const apexR = new Vector3(about.position[0] + 5.2, 39.2, about.position[1] - 0.5)
    const apexTop = new Vector3(about.position[0], 43.0, about.position[1] - 1.5)
    const pairs: Array<[Vector3, Vector3]> = [
      [apexTop, new Vector3(GREAT_HALL_POS[0], GREAT_HALL_DECK_Y + 32.0, GREAT_HALL_POS[1])],
      [apexL, new Vector3(edu.position[0], edu.deckY + 11.4, edu.position[1])],
      [apexR, new Vector3(skills.position[0], skills.deckY + 19.6, skills.position[1])],
      [apexL, new Vector3(exp.position[0], exp.deckY + 17.6, exp.position[1])],
      [apexR, new Vector3(project.position[0], project.deckY + 21.8, project.position[1])],
      [apexR, new Vector3(OWLERY_POS[0], OWLERY_DECK_Y + 34.5, OWLERY_POS[1])],
    ]

    const curves: CatmullRomCurve3[] = []
    const bulbs: Vector3[] = []
    pairs.forEach(([start, end]) => {
      const mid = new Vector3().addVectors(start, end).multiplyScalar(0.5)
      mid.y -= Math.min(7.5, start.distanceTo(end) * 0.14)
      const c = new CatmullRomCurve3([start, mid, end])
      curves.push(c)
      const count = 8
      for (let i = 1; i < count; i++) {
        bulbs.push(c.getPoint(i / count))
      }
    })
    return { festoonCurves: curves, bulbPositions: bulbs }
  }, [])

  const burstDirs = useMemo(() => {
    const dirs: [number, number, number][] = []
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      dirs.push([Math.cos(a), Math.sin(a * 3) * 0.45, Math.sin(a)])
    }
    return dirs
  }, [])

  useEffect(() => {
    if (festoonBulbRef.current) {
      bulbPositions.forEach((p, i) => {
        _obj.position.copy(p)
        _obj.scale.setScalar(i % 2 === 0 ? 1.05 : 0.72)
        _obj.rotation.set(0, 0, 0)
        _obj.updateMatrix()
        festoonBulbRef.current!.setMatrixAt(i, _obj.matrix)
      })
      festoonBulbRef.current.instanceMatrix.needsUpdate = true
      festoonBulbRef.current.computeBoundingSphere()
    }
  }, [bulbPositions])

  useEffect(() => {
    return () => {
      festoonBulbGeo.dispose()
      festoonBulbMat.dispose()
      godRayGeo.dispose()
      godRayMat.dispose()
      spellMat.dispose()
    }
  }, [festoonBulbGeo, festoonBulbMat, godRayGeo, godRayMat, spellMat])

  const triggerBurst = (x: number, y: number, z: number, color: string) => {
    burstStateRef.current = { active: true, age: 0, origin: new Vector3(x, y, z), color }
  }

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const nowMs = performance.now()
    const sf = useSkyForgeStore.getState()
    const cfg = MOOD_CONFIG[sf.mood]

    // Majestic counter-rotating Celestial Astrolabe Rings crowning the citadel skyline
    if (astrolabeARef.current) astrolabeARef.current.rotation.y += dt * 0.14
    if (astrolabeBRef.current) {
      astrolabeBRef.current.rotation.y -= dt * 0.1
      astrolabeBRef.current.rotation.z = Math.sin(t * 0.18) * 0.14
    }
    if (astrolabeCRef.current) astrolabeCRef.current.rotation.y += dt * 0.07

    // Volumetric sky god-rays (soft, atmospheric)
    godRayMat.uniforms.uTime.value = t
    const rayTarget = sf.mood === 'night' ? 0.085 : sf.mood === 'sunset' ? 0.068 : 0.042
    godRayMat.uniforms.uOpacity.value += (rayTarget - godRayMat.uniforms.uOpacity.value) * Math.min(1, dt * 3.0)
    const rayHex = sf.mood === 'night' ? '#8ce8ff' : sf.mood === 'sunset' ? '#ffc470' : '#fff0bd'
    godRayMat.uniforms.uColor.value.lerp(new Color(rayHex), Math.min(1, dt * 3.0))

    // Festoon shimmer opacity (delicate, never overpowering Clocktower face)
    if (festoonMatRef.current) {
      const fOp = sf.mood === 'night' ? 0.34 : sf.mood === 'sunset' ? 0.24 : 0.14
      festoonMatRef.current.opacity += (fOp - festoonMatRef.current.opacity) * Math.min(1, dt * 3.5)
    }
    if (festoonBulbRef.current) {
      const bScale = sf.mood === 'night' ? 1.25 : sf.mood === 'sunset' ? 1.05 : 0.68
      festoonBulbMat.color.set(sf.mood === 'night' ? '#ffe9a8' : cfg.sunColor)
      bulbPositions.forEach((p, i) => {
        const twinkle = 0.8 + 0.35 * Math.sin(t * 3.2 + i * 1.1)
        _obj.position.copy(p)
        _obj.scale.setScalar((i % 2 === 0 ? 1.0 : 0.72) * bScale * twinkle)
        _obj.updateMatrix()
        festoonBulbRef.current!.setMatrixAt(i, _obj.matrix)
      })
      festoonBulbRef.current.instanceMatrix.needsUpdate = true
    }

    // Trigger Lumos / Patronus Shockwave Pulse when spellPulse increments
    if (sf.spellPulse !== lastSpellPulseRef.current) {
      lastSpellPulseRef.current = sf.spellPulse
      spellStateRef.current = { active: true, age: 0, origin: airshipState.position.clone() }
      playSpellCastSound()
    }
    if (spellWaveRef.current) {
      const sw = spellStateRef.current
      if (sw.active) {
        sw.age += dt
        if (sw.age > 1.85) {
          sw.active = false
          spellWaveRef.current.visible = false
          if (spellLightRef.current) spellLightRef.current.intensity = 0
        } else {
          spellWaveRef.current.visible = true
          spellWaveRef.current.position.copy(sw.origin)
          const f = sw.age / 1.85
          const rad = 1.6 + Math.pow(f, 0.72) * 32
          spellWaveRef.current.scale.setScalar(rad)
          const fade = Math.sin(Math.min(1, f * 3.2) * Math.PI * 0.5) * Math.pow(1 - f, 1.55)
          spellMat.uniforms.uTime.value = t
          spellMat.uniforms.uOpacity.value = fade * 0.56
          if (spellRingMatRef.current) {
            spellRingMatRef.current.opacity = fade * 0.24
          }
          if (spellLightRef.current) {
            spellLightRef.current.position.copy(sw.origin)
            spellLightRef.current.intensity = fade * 6.5
          }
          if (spellSparkRef.current) {
            spellSparkRef.current.visible = true
            spellSparkRef.current.position.copy(sw.origin)
            const sr = 2.0 + Math.pow(f, 0.75) * 34
            const sc = fade * 3.4
            spellSparkRef.current.children.forEach((sp, i) => {
              const d = spellSparkDirs[i]
              sp.position.set(d[0] * sr, d[1] * sr + Math.sin(t * 4 + i) * 0.9, d[2] * sr)
              sp.scale.setScalar(Math.max(0.05, sc))
            })
          }
        }
      } else {
        spellWaveRef.current.visible = false
        if (spellSparkRef.current) spellSparkRef.current.visible = false
        if (spellLightRef.current) spellLightRef.current.intensity = 0
      }
    }

    // Spin, proximity-fade & check 5 interactive Flight-Course Rune Rings
    const px = airshipState.position.x
    const py = airshipState.position.y
    const pz = airshipState.position.z
    FLIGHT_COURSE_RINGS.forEach((r, idx) => {
      const grp = ringRefs.current[idx]
      const d = Math.hypot(px - r.pos[0], py - r.pos[1], pz - r.pos[2])
      if (grp) {
        grp.children[0].rotation.z = t * 0.8 + idx
        grp.children[1].rotation.z = -t * 1.1 + idx
        // Fade gently when far so arrival skyline stays postcard-clean
        const nearFactor = Math.max(0, Math.min(1, 1 - (d - 34) / 42))
        const mainMat = (grp.children[0] as { material?: { opacity: number } }).material
        const auraMat = (grp.children[1] as { material?: { opacity: number } }).material
        if (mainMat) mainMat.opacity = 0.14 + nearFactor * 0.82
        if (auraMat) auraMat.opacity = 0.08 + nearFactor * 0.42
      }
      if (!sf.ringsCleared.includes(r.id) && d < 6.4) {
        sf.clearRing(r.id)
        playHoopScoreSound()
        triggerBurst(r.pos[0], r.pos[1], r.pos[2], '#5cf0d8')
      }
    })

    // Check 6 Quidditch Hoops for interactive scoring!
    QUIDDITCH_HOOP_WORLD_POSITIONS.forEach((h, i) => {
      if (nowMs < hoopCooldownRef.current[i]) return
      const d = Math.hypot(px - h.pos[0], py - h.pos[1], pz - h.pos[2])
      if (d < 3.6) {
        hoopCooldownRef.current[i] = nowMs + 2200
        sf.addHoopPoints(10, h.name)
        playHoopScoreSound()
        triggerBurst(h.pos[0], h.pos[1], h.pos[2], '#ffd966')
      }
    })

    // Check catchable Golden Snitch!
    if (nowMs > sf.snitchRespawnAt) {
      const a = t * 0.88
      const sx = QUIDDITCH_POS[0] + Math.sin(a) * 10.5
      const sy = QUIDDITCH_DECK_Y + 9.2 + Math.sin(a * 2.0) * 3.4
      const sz = QUIDDITCH_POS[1] + Math.sin(a * 2.0) * 6.5
      if (Math.hypot(px - sx, py - sy, pz - sz) < 4.5) {
        sf.catchSnitch()
        playSnitchCatchSound()
        triggerBurst(sx, sy, sz, '#ffdf6b')
      }
    }

    // Check Clocktower Belfry bell proximity (matched to Clocktower scale 1.48)
    if (nowMs > bellCooldownRef.current) {
      const bellDist = Math.hypot(px - 0, py - 33.7, pz + 2.5)
      if (bellDist < 10.5) {
        bellCooldownRef.current = nowMs + 6000
        sf.ringBell()
        playBellTollSound()
      }
    }

    // Animate radial magic burst sparks
    if (burstGroupRef.current) {
      const b = burstStateRef.current
      if (b.active) {
        b.age += dt
        if (b.age > 1.2) {
          b.active = false
          burstGroupRef.current.visible = false
        } else {
          burstGroupRef.current.visible = true
          burstGroupRef.current.position.copy(b.origin)
          const f = b.age / 1.2
          const spread = 0.8 + f * 9.5
          const sc = (1 - f) * 1.15
          burstGroupRef.current.children.forEach((child, i) => {
            const d = burstDirs[i]
            child.position.set(d[0] * spread, d[1] * spread, d[2] * spread)
            child.scale.setScalar(sc)
          })
        }
      } else {
        burstGroupRef.current.visible = false
      }
    }
  })

  return (
    <group>
      {/* Graceful Celestial Astrolabe Crown perched high behind the Great Hall spires (clean Clocktower sightline) */}
      <group position={[0, 59.0, -52.0]}>
        <group ref={astrolabeARef} rotation={[0.42, 0, 0.12]}>
          <mesh>
            <torusGeometry args={[19, 0.2, 8, 72]} />
            <meshStandardMaterial color={skyPalette.brassBright} emissive="#e5a83c" emissiveIntensity={0.28} metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
        <group ref={astrolabeBRef} rotation={[-0.38, 0.26, -0.18]}>
          <mesh>
            <torusGeometry args={[24.5, 0.14, 8, 80]} />
            <meshStandardMaterial color="#8ae8ff" emissive="#38bdf8" emissiveIntensity={0.45} transparent opacity={0.38} />
          </mesh>
        </group>
        <group ref={astrolabeCRef} rotation={[0.16, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[29.5, 0.14, 6, 96]} />
            <meshStandardMaterial color={skyPalette.brass} emissive="#d99f3f" emissiveIntensity={0.22} metalness={0.88} roughness={0.24} />
          </mesh>
        </group>
      </group>

      {/* Subtle volumetric light shafts rising from Clocktower & Great Hall spires */}
      <mesh geometry={godRayGeo} material={godRayMat} position={[0, 66, -2.5]} scale={[1.6, 1.45, 1.6]} />
      <mesh geometry={godRayGeo} material={godRayMat} position={[GREAT_HALL_POS[0], GREAT_HALL_DECK_Y + 48, GREAT_HALL_POS[1]]} scale={[1.8, 1.5, 1.8]} />

      {/* Graceful glowing catenary fairy-light magic festoons connecting castle wings */}
      {festoonCurves.map((c, i) => (
        <mesh key={`fest-${i}`}>
          <tubeGeometry args={[c, 20, 0.045, 5, false]} />
          <meshBasicMaterial ref={i === 0 ? festoonMatRef : undefined} color="#ffe08f" transparent opacity={0.24} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
      <instancedMesh ref={festoonBulbRef} args={[festoonBulbGeo, festoonBulbMat, bulbPositions.length]} frustumCulled={false} />

      {/* 5 Giant Interactive Enchanted Flight-Course Rune Rings */}
      {FLIGHT_COURSE_RINGS.map((r, idx) => {
        const cleared = ringsCleared.includes(r.id)
        const mainCol = cleared ? '#4ef2c9' : '#e8b648'
        return (
          <group
            key={r.id}
            ref={(el) => {
              ringRefs.current[idx] = el
            }}
            position={r.pos}
            rotation={[0, r.rotY, 0]}
          >
            <mesh>
              <torusGeometry args={[4.8, 0.14, 8, 36]} />
              <meshStandardMaterial
                color={mainCol}
                emissive={mainCol}
                emissiveIntensity={cleared ? 1.15 : 0.62}
                metalness={0.86}
                roughness={0.22}
                transparent
                opacity={0.24}
              />
            </mesh>
            <mesh>
              <torusGeometry args={[5.42, 0.05, 6, 36]} />
              <meshBasicMaterial color={cleared ? '#9efae5' : '#8ce4ff'} transparent opacity={0.14} blending={AdditiveBlending} depthWrite={false} />
            </mesh>
            {/* Cardinal glowing crystal runes orbiting ring rim */}
            {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ang, k) => (
              <mesh key={k} position={[Math.cos(ang) * 4.8, Math.sin(ang) * 4.8, 0]}>
                <octahedronGeometry args={[0.3, 0]} />
                <meshBasicMaterial color={cleared ? '#7effdc' : '#ffe89e'} toneMapped={false} />
              </mesh>
            ))}
          </group>
        )
      })}

      {/* Expanding Feathered Lumos / Patronus Volumetric Shimmer (F key / Spell button) */}
      <group ref={spellWaveRef} visible={false}>
        <mesh material={spellMat}>
          <sphereGeometry args={[1, 24, 18]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.0, 0.048, 8, 56]} />
          <meshBasicMaterial
            ref={spellRingMatRef}
            color="#bae6fd"
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
      {/* Trailing stardust sparkles orbiting the spell pulse */}
      <group ref={spellSparkRef} visible={false}>
        {spellSparkDirs.map((_, i) => (
          <sprite key={`sspk-${i}`}>
            <spriteMaterial
              map={starTex}
              color={i % 2 === 0 ? '#b3f0ff' : '#e6d4ff'}
              transparent
              opacity={0.86}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
      {/* Moving volumetric light wash illuminating nearby stone & broom during spell cast */}
      <pointLight ref={spellLightRef} color="#a6e8ff" intensity={0} distance={64} decay={2} />

      {/* Sparkling burst particles on ring / hoop / Snitch score */}
      <group ref={burstGroupRef} visible={false}>
        {burstDirs.map((_, i) => (
          <sprite key={`mb-${i}`}>
            <spriteMaterial map={starTex} color={i % 2 === 0 ? '#ffd86b' : '#7effea'} transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
      </group>
    </group>
  )
}
