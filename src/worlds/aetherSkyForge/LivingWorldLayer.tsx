import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  LatheGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import { useGameStore } from '../../store/useGameStore'
import { airshipState, flightInput } from './airshipState'
import {
  AETHER_CRYSTALS,
  FLIGHT_COURSE_RINGS,
  GREAT_HALL_DECK_Y,
  GREAT_HALL_POS,
  OWLERY_DECK_Y,
  OWLERY_POS,
  PORTAL_GATE_POS,
  QUIDDITCH_POS,
  SKY_DISTRICTS,
  SOUTH_PLAZA_DECK_Y,
  VIADUCT_RING_RADIUS,
  getSkyDistrict,
} from './islandLayout'
import { getCrispStarGlowTexture, getGlowSpriteTexture, getSoftPuffTexture } from './proceduralTextures'
import { playCelebrationFanfare } from './skyForgeAudio'
import { useSkyForgeStore } from './skyForgeStore'

const WATERFALL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const WATERFALL_FRAG = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float flow = sin(vUv.y * 22.0 + uTime * 7.5) * 0.5 + 0.5;
    float edge = sin(vUv.x * 3.14159);
    float fadeTopBottom = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), flow * 0.45);
    gl_FragColor = vec4(col, edge * fadeTopBottom * uOpacity);
  }
`

const RAINBOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RAINBOW_FRAG = `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float r = vUv.y;
    vec3 col = mix(vec3(0.45, 0.72, 1.0), vec3(0.48, 0.96, 0.78), smoothstep(0.15, 0.45, r));
    col = mix(col, vec3(1.0, 0.92, 0.52), smoothstep(0.42, 0.68, r));
    col = mix(col, vec3(1.0, 0.58, 0.64), smoothstep(0.66, 0.92, r));
    float endFade = sin(vUv.x * 3.14159);
    float bandFade = sin(vUv.y * 3.14159);
    gl_FragColor = vec4(col, endFade * bandFade * uOpacity);
  }
`

const BEAM_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BEAM_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float fade = smoothstep(0.0, 0.14, vUv.y) * pow(smoothstep(1.0, 0.08, vUv.y), 1.8);
    gl_FragColor = vec4(uColor, fade * uOpacity);
  }
`

function createCruisingSkiffHull(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.02, -1.75),
    new Vector2(0.3, -1.4),
    new Vector2(0.62, -0.8),
    new Vector2(0.76, 0.0),
    new Vector2(0.68, 0.85),
    new Vector2(0.36, 1.45),
    new Vector2(0.05, 1.95),
  ]
  const geo = new LatheGeometry(pts, 12)
  geo.rotateZ(Math.PI / 2)
  geo.scale(1.0, 0.62, 1.08)
  return geo
}

/** Living enchanted world details: soaring castle owls, cruising viaduct lantern skiffs, lantern procession arcs, outer waterfalls, guiding stardust tether, pollen burst, bell shockwave & speed-boost slipstream */
export function LivingWorldLayer() {
  const mood = useSkyForgeStore((s) => s.mood)
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const puffTex = useMemo(() => getSoftPuffTexture(), [])
  const skiffHullGeo = useMemo(() => createCruisingSkiffHull(), [])

  // 1. Soaring flock of snowy owls gliding between Clocktower, Great Hall & Owlery
  const owlGroupRef = useRef<Group>(null)
  const owlFlock = useMemo(
    () => [
      { cx: -6, cz: -22, rx: 28, rz: 20, y: 34, speed: 0.34, phase: 0.0, scale: 1.05 },
      { cx: -10, cz: -20, rx: 24, rz: 18, y: 36, speed: 0.38, phase: 0.65, scale: 0.9 },
      { cx: 8, cz: -18, rx: 32, rz: 22, y: 38, speed: -0.31, phase: 1.7, scale: 1.1 },
      { cx: 12, cz: -24, rx: 22, rz: 26, y: 42, speed: 0.29, phase: 2.8, scale: 0.88 },
      { cx: 0, cz: -8, rx: 40, rz: 26, y: 31, speed: -0.26, phase: 3.6, scale: 1.0 },
      { cx: 24, cz: -16, rx: 26, rz: 20, y: 35, speed: 0.36, phase: 4.4, scale: 0.94 },
      { cx: -28, cz: -12, rx: 22, rz: 24, y: 29, speed: -0.33, phase: 5.1, scale: 0.96 },
      { cx: (OWLERY_POS[0] + GREAT_HALL_POS[0]) * 0.5, cz: (OWLERY_POS[1] + GREAT_HALL_POS[1]) * 0.5, rx: 34, rz: 16, y: 44, speed: 0.28, phase: 1.2, scale: 1.08 },
    ],
    [],
  )

  // 2. Cruising golden lantern gondolas gliding gently around the viaduct arch ring
  const skiffRefs = useRef<(Group | null)[]>([])
  const skiffSpecs = useMemo(
    () => [
      { ang0: 3.3, ang1: 5.95, y: 4.5, speed: 0.045, phase: 0.0 },
      { ang0: 3.3, ang1: 5.95, y: 6.2, speed: 0.038, phase: 0.52 },
      { ang0: 3.3, ang1: 5.95, y: 3.4, speed: -0.042, phase: 0.25 },
    ],
    [],
  )

  // 3. Grand floating lantern procession arcing over the castle gates at Sunset & Night
  const procRef = useRef<Group>(null)
  const procSpecs = useMemo(() => {
    const arr: Array<{ u0: number; yOff: number; zOff: number; color: string }> = []
    const colors = ['#ffd778', '#ffb26b', '#ff8c66', '#ffe9a8']
    for (let i = 0; i < 24; i++) {
      arr.push({
        u0: i / 24,
        yOff: (i % 3) * 1.4 - 1.2,
        zOff: Math.sin(i * 1.7) * 2.2,
        color: colors[i % colors.length],
      })
    }
    return arr
  }, [])
  const procCurve = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(-68, 22, 34),
        new Vector3(-32, 34, 48),
        new Vector3(0, 38, 44),
        new Vector3(32, 35, 42),
        new Vector3(68, 26, 26),
      ]),
    [],
  )

  // 4. Shimmering distant waterfalls pouring off outer citadel ledges into mist
  const fallMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new Color('#b8ebff') },
          uOpacity: { value: 0.54 },
        },
        vertexShader: WATERFALL_VERT,
        fragmentShader: WATERFALL_FRAG,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )
  const falls = useMemo(
    () => [
      // Hero arrival visible cascades pouring off central citadel & Great Hall cliffs
      { pos: [-16.5, -18.5, 26.8] as [number, number, number], rotY: -0.45, w: 4.8, h: 38 },
      { pos: [21.5, -18.0, 22.8] as [number, number, number], rotY: 0.65, w: 4.2, h: 38 },
      { pos: [GREAT_HALL_POS[0] - 18.5, -17, GREAT_HALL_POS[1] + 15.0] as [number, number, number], rotY: 0.35, w: 4.0, h: 42 },
      { pos: [QUIDDITCH_POS[0] + 10.5, -19, QUIDDITCH_POS[1] + 15.5] as [number, number, number], rotY: 0.5, w: 3.4, h: 44 },
      { pos: [OWLERY_POS[0] - 6.0, -16, OWLERY_POS[1] + 11.2] as [number, number, number], rotY: -0.45, w: 2.8, h: 46 },
    ],
    [],
  )

  // Soft drifting chimney smoke wisps rising from Foundry stacks & Great Hall eaves
  const smokeRef = useRef<Group>(null)
  const smokeStacks = useMemo(
    () => [
      { x: -58.5, y: 18.2, z: 6.8, count: 5, speed: 0.34, scale: 3.8 },
      { x: -53.2, y: 17.4, z: 8.6, count: 5, speed: 0.38, scale: 3.4 },
      { x: GREAT_HALL_POS[0] - 10.5, y: 24.5, z: GREAT_HALL_POS[1] + 3.0, count: 4, speed: 0.28, scale: 2.6 },
    ],
    [],
  )

  // 5. Golden guiding stardust ribbon curving smoothly toward the next unvisited landmark or uncleared ring
  const guideDotRef = useRef<Points>(null)
  const guideGeo = useMemo(() => {
    const count = 18
    const pos = new Float32Array(count * 3)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    return g
  }, [])
  const guideMatRef = useRef<PointsMaterial>(null)

  // 6. Reactive Conservatory pollen sparkle burst when swooping near the glass dome
  const pollenRef = useRef<Group>(null)
  const pollenStateRef = useRef({ active: false, age: 0, cooldown: 0 })
  const pollenDirs = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2
        const up = 0.25 + (i % 4) * 0.22
        return [Math.cos(a), up, Math.sin(a)] as [number, number, number]
      }),
    [],
  )

  // 7. Clocktower bell golden shockwave ring expanding across the skyline
  const bellWaveRef = useRef<Mesh>(null)
  const bellWaveMatRef = useRef<MeshBasicMaterial>(null)
  const bellPulseRef = useRef(0)
  const bellWaveAgeRef = useRef(-1)

  // 8. Boost wind slipstream streaks whipping past the broom rider
  const streakGroupRef = useRef<Group>(null)
  const streakSpecs = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        const r = 1.6 + (i % 3) * 0.85
        return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.72 + 0.6, phase: i * 0.37 }
      }),
    [],
  )

  // 9. Celebratory sky-firework burst above the Great Hall when all crystals or rings are completed
  const fireworkRef = useRef<Group>(null)
  const fireworkStateRef = useRef({ announced: false, timer: 0, burstOrigin: new Vector3(0, 56, -46) })
  const fireworkDirs = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 24)
        const theta = Math.PI * (1 + Math.sqrt(5)) * i
        return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)] as [number, number, number]
      }),
    [],
  )

  // 10. Grand lived-in architectural details & spell-reactive viaduct runes
  const viaductBannerRef = useRef<Group>(null)
  const viaductRuneRef = useRef<Group>(null)
  const spellReactRef = useRef({ lastPulse: 0, age: -1, origin: new Vector3() })
  const startledOwlRef = useRef<Group>(null)
  const cliffShardRef = useRef<Group>(null)
  const brazierGlowRef = useRef<Group>(null)

  const viaductSpecs = useMemo(() => {
    const colors = ['#9b2836', '#216344', '#22477c', '#c9932e']
    return Array.from({ length: 12 }, (_, i) => {
      const ang = 3.25 + (i / 11) * 2.85
      return {
        x: Math.cos(ang) * (VIADUCT_RING_RADIUS - 0.8),
        z: Math.sin(ang) * (VIADUCT_RING_RADIUS - 0.8),
        rotY: -ang + Math.PI * 0.5,
        col: colors[i % colors.length],
        phase: i * 0.7,
      }
    })
  }, [])

  const brazierPositions = useMemo<[number, number, number][]>(
    () => [
      [GREAT_HALL_POS[0] - 8.2, GREAT_HALL_DECK_Y + 0.6, GREAT_HALL_POS[1] + 15.2],
      [GREAT_HALL_POS[0] + 8.2, GREAT_HALL_DECK_Y + 0.6, GREAT_HALL_POS[1] + 15.2],
      [PORTAL_GATE_POS[0] - 5.2, SOUTH_PLAZA_DECK_Y + 0.5, PORTAL_GATE_POS[2] + 3.2],
      [PORTAL_GATE_POS[0] + 5.2, SOUTH_PLAZA_DECK_Y + 0.5, PORTAL_GATE_POS[2] + 3.2],
    ],
    [],
  )

  const shardSpecs = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2
        return { r: 22 + (i % 3) * 8, y: -18 - (i % 4) * 5.2, speed: 0.14 + (i % 3) * 0.05, phase: a, s: 1.0 + (i % 3) * 0.45 }
      }),
    [],
  )

  // 11. Waterfall mist rainbow shader, sweeping night/dusk beams, portal filigree, mood air particles & landmark wake-ups
  const rainbowMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uOpacity: { value: 0.24 } },
        vertexShader: RAINBOW_VERT,
        fragmentShader: RAINBOW_FRAG,
        transparent: true,
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )
  const beamMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uColor: { value: new Color('#9fe8ff') }, uOpacity: { value: 0.11 } },
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        transparent: true,
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  const moodAirRef = useRef<Points>(null)
  const moodAirMatRef = useRef<PointsMaterial>(null)
  const moodAirCount = 110
  const moodAirSeeds = useMemo(
    () =>
      Array.from({ length: moodAirCount }, (_, i) => {
        const a = i * 2.39996
        const r = 6 + ((i * 19) % 58)
        return {
          x: Math.cos(a) * r,
          y0: 4 + ((i * 7) % 34),
          z: Math.sin(a) * r,
          speed: 0.22 + (i % 5) * 0.09,
          phase: i * 0.71,
        }
      }),
    [],
  )
  const moodAirGeo = useMemo(() => {
    const pos = new Float32Array(moodAirCount * 3)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    return g
  }, [])

  const portalFiligreeRef = useRef<Group>(null)
  const butterflyRef = useRef<Group>(null)
  const obsBeamGroupRef = useRef<Group>(null)
  const obsConstellationRef = useRef<Group>(null)
  const clockBeamRef = useRef<Group>(null)
  const forgeEmberRef = useRef<Group>(null)
  const orreryRingRef = useRef<Mesh>(null)
  const orreryRingMatRef = useRef<MeshBasicMaterial>(null)

  const eduPos = useMemo(() => getSkyDistrict('education'), [])
  const skillsPos = useMemo(() => getSkyDistrict('skills'), [])
  const expPos = useMemo(() => getSkyDistrict('experience'), [])
  const projPos = useMemo(() => getSkyDistrict('project'), [])

  useEffect(() => {
    return () => {
      fallMat.dispose()
      guideGeo.dispose()
      rainbowMat.dispose()
      beamMat.dispose()
      moodAirGeo.dispose()
      skiffHullGeo.dispose()
    }
  }, [fallMat, guideGeo, rainbowMat, beamMat, moodAirGeo, skiffHullGeo])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const nowMs = performance.now()
    const sf = useSkyForgeStore.getState()
    const visited = useGameStore.getState().visitedSectionIds

    // 1. Animate soaring owls between spires
    if (owlGroupRef.current) {
      owlFlock.forEach((o, i) => {
        const g = owlGroupRef.current!.children[i]
        if (!g) return
        const ang = o.phase + t * o.speed
        const nx = o.cx + Math.cos(ang) * o.rx
        const nz = o.cz + Math.sin(ang) * o.rz
        const ny = o.y + Math.sin(t * 1.1 + o.phase) * 1.6
        g.position.set(nx, ny, nz)
        const vx = -Math.sin(ang) * o.rx * o.speed
        const vz = Math.cos(ang) * o.rz * o.speed
        g.rotation.y = Math.atan2(vx, vz)
        const flap = Math.sin(t * 6.4 + i * 1.3) * 0.58
        if (g.children[1]) g.children[1].rotation.z = flap
        if (g.children[2]) g.children[2].rotation.z = -flap
      })
    }

    // 2. Cruise golden lantern skiffs smoothly around the grand viaduct arc
    skiffRefs.current.forEach((grp, i) => {
      if (!grp) return
      const s = skiffSpecs[i]
      const span = s.ang1 - s.ang0
      const p = (s.phase + t * Math.abs(s.speed) * 0.45) % 1
      const frac = s.speed > 0 ? p : 1 - p
      const ang = s.ang0 + frac * span
      const r = VIADUCT_RING_RADIUS - 3.5
      grp.position.set(Math.cos(ang) * r, s.y + Math.sin(t * 1.3 + i) * 0.7, Math.sin(ang) * r)
      grp.rotation.y = -ang + (s.speed > 0 ? 0 : Math.PI)
    })

    // 3. Procession of drifting sky lanterns over the castle gates (Sunset & Night) with proximity brightening wave
    if (procRef.current) {
      const show = sf.mood !== 'day'
      procRef.current.visible = show
      if (show) {
        procSpecs.forEach((ps, i) => {
          const child = procRef.current!.children[i]
          if (!child) return
          const u = (ps.u0 + t * 0.022) % 1
          const pt = procCurve.getPoint(u)
          const lx = pt.x
          const ly = pt.y + ps.yOff + Math.sin(t * 1.6 + i) * 0.5
          const lz = pt.z + ps.zOff
          child.position.set(lx, ly, lz)
          const d = Math.hypot(airshipState.position.x - lx, airshipState.position.y - ly, airshipState.position.z - lz)
          const wave = d < 32 ? 1.0 + (1 - d / 32) * 0.72 : 1.0
          child.scale.set(2.1 * wave, 2.4 * wave, 1)
        })
      }
    }

    // 4. Shimmering waterfalls flow speed & gentle drifting chimney smoke
    fallMat.uniforms.uTime.value = t
    fallMat.uniforms.uOpacity.value = sf.mood === 'night' ? 0.52 : sf.mood === 'sunset' ? 0.64 : 0.72

    if (smokeRef.current) {
      let ptr = 0
      smokeStacks.forEach((st) => {
        for (let k = 0; k < st.count; k++) {
          const sp = smokeRef.current!.children[ptr++]
          if (!sp) return
          const f = (t * st.speed + k / st.count) % 1
          sp.position.set(st.x + f * 3.8 + Math.sin(t + k) * 0.6, st.y + f * 14.0, st.z + Math.cos(t * 0.7 + k) * 0.5)
          const sc = st.scale * (0.45 + f * 1.15)
          sp.scale.set(sc, sc * 0.85, 1)
        }
      })
    }

    // 5. Gentle golden stardust trail pointing toward next unvisited landmark or uncleared ring
    if (guideDotRef.current && guideMatRef.current) {
      const nextRing = FLIGHT_COURSE_RINGS.find((r) => !sf.ringsCleared.includes(r.id))
      const nextDistrict = SKY_DISTRICTS.find((d) => !visited.includes(d.id))
      const target = nextRing
        ? new Vector3(nextRing.pos[0], nextRing.pos[1], nextRing.pos[2])
        : nextDistrict
          ? new Vector3(nextDistrict.position[0], nextDistrict.deckY + nextDistrict.dockHoverY, nextDistrict.position[1])
          : null

      if (target) {
        const start = airshipState.position
        const dist = start.distanceTo(target)
        if (dist > 14 && dist < 160) {
          guideDotRef.current.visible = true
          const attr = guideGeo.attributes.position as BufferAttribute
          const dirX = (target.x - start.x) / dist
          const dirY = (target.y - start.y) / dist
          const dirZ = (target.z - start.z) / dist
          const trailLen = Math.min(dist - 4, 24)
          for (let i = 0; i < 18; i++) {
            const f = (i / 17)
            const flow = ((f + t * 0.42) % 1)
            const stepDist = 4.2 + flow * trailLen
            const arc = Math.sin(flow * Math.PI) * 2.2
            attr.setXYZ(i, start.x + dirX * stepDist, start.y + dirY * stepDist + arc, start.z + dirZ * stepDist)
          }
          attr.needsUpdate = true
          guideMatRef.current.opacity = sf.mood === 'night' ? 0.72 : sf.mood === 'sunset' ? 0.62 : 0.48
        } else {
          guideDotRef.current.visible = false
        }
      } else {
        guideDotRef.current.visible = false
      }
    }

    // 6. Reactive pollen shimmer burst near the Glass Botanical Conservatory
    const edu = getSkyDistrict('education')
    const ps = pollenStateRef.current
    if (ps.cooldown > 0) ps.cooldown -= dt
    const nearConserv =
      Math.hypot(
        airshipState.position.x - edu.position[0],
        airshipState.position.y - (edu.deckY + 8.5),
        airshipState.position.z - edu.position[1],
      ) < 16.5
    if (nearConserv && ps.cooldown <= 0 && !ps.active) {
      ps.active = true
      ps.age = 0
      ps.cooldown = 7.5
      sf.setMagicToast('Botanical Pollen Shimmer!')
    }
    if (pollenRef.current) {
      if (ps.active) {
        ps.age += dt
        if (ps.age > 2.2) {
          ps.active = false
          pollenRef.current.visible = false
        } else {
          pollenRef.current.visible = true
          pollenRef.current.position.set(edu.position[0], edu.deckY + 7.5, edu.position[1])
          const f = ps.age / 2.2
          const rad = 2.0 + f * 15.0
          const sc = Math.sin(f * Math.PI) * 1.4
          pollenRef.current.children.forEach((child, i) => {
            const d = pollenDirs[i]
            child.position.set(d[0] * rad, d[1] * rad * 0.7, d[2] * rad)
            child.scale.setScalar(Math.max(0.01, sc))
          })
        }
      } else {
        pollenRef.current.visible = false
      }
    }

    // 7. Golden Clocktower bell shockwave ring expanding across sky lanterns
    if (sf.bellRingPulse !== bellPulseRef.current) {
      bellPulseRef.current = sf.bellRingPulse
      bellWaveAgeRef.current = 0
    }
    if (bellWaveRef.current && bellWaveMatRef.current) {
      if (bellWaveAgeRef.current >= 0) {
        bellWaveAgeRef.current += dt
        const age = bellWaveAgeRef.current
        if (age > 2.2) {
          bellWaveAgeRef.current = -1
          bellWaveRef.current.visible = false
        } else {
          const f = age / 2.2
          bellWaveRef.current.visible = true
          const r = 4 + Math.pow(f, 0.7) * 78
          bellWaveRef.current.scale.setScalar(r)
          bellWaveMatRef.current.opacity = Math.pow(1 - f, 1.35) * 0.75
        }
      } else {
        bellWaveRef.current.visible = false
      }
    }

    // 8. Speed-boost wind slipstream streaks whipping past the rider
    if (streakGroupRef.current) {
      const boosting = flightInput.boost || nowMs < sf.speedBoostUntil || airshipState.speed > 26
      streakGroupRef.current.visible = boosting
      if (boosting) {
        streakGroupRef.current.position.copy(airshipState.position)
        streakGroupRef.current.rotation.set(0, airshipState.yaw, 0)
        streakSpecs.forEach((st, i) => {
          const m = streakGroupRef.current!.children[i]
          if (!m) return
          const z = 4.5 - (((t * 14 + st.phase) % 1) * 11.5)
          m.position.set(st.x, st.y, z)
        })
      }
    }

    // 9. Celebratory sky-fireworks over Great Hall once all crystals or all flight rings are collected
    const allComplete =
      sf.collectedCrystals.length >= AETHER_CRYSTALS.length || sf.ringsCleared.length >= FLIGHT_COURSE_RINGS.length
    if (allComplete && fireworkRef.current) {
      const fw = fireworkStateRef.current
      if (!fw.announced) {
        fw.announced = true
        playCelebrationFanfare()
        sf.setMagicToast('Grand Sky-Fireworks Unlocked!')
      }
      fw.timer = (fw.timer + dt) % 4.0
      const f = fw.timer / 2.2
      if (f <= 1.0) {
        fireworkRef.current.visible = true
        const spread = 2.0 + Math.pow(f, 0.72) * 26.0
        const sc = Math.sin(f * Math.PI) * 1.85
        fireworkRef.current.position.set(
          Math.sin(Math.floor(t / 4.0) * 2.1) * 16,
          56 + Math.cos(Math.floor(t / 4.0) * 1.4) * 8,
          GREAT_HALL_POS[1],
        )
        fireworkRef.current.children.forEach((sp, i) => {
          const d = fireworkDirs[i]
          sp.position.set(d[0] * spread, d[1] * spread - f * f * 5.0, d[2] * spread)
          sp.scale.setScalar(Math.max(0.01, sc))
        })
      } else {
        fireworkRef.current.visible = false
      }
    } else if (fireworkRef.current) {
      fireworkRef.current.visible = false
    }

    // 10. Spell-reactive viaduct runes, startled spiraling owls, fluttering banners, braziers & cliff shards
    if (sf.spellPulse !== spellReactRef.current.lastPulse) {
      spellReactRef.current.lastPulse = sf.spellPulse
      spellReactRef.current.age = 0
      spellReactRef.current.origin.copy(airshipState.position)
    }
    if (spellReactRef.current.age >= 0) {
      spellReactRef.current.age += dt
      if (spellReactRef.current.age > 3.2) spellReactRef.current.age = -1
    }

    if (viaductBannerRef.current) {
      viaductBannerRef.current.children.forEach((b, i) => {
        b.rotation.x = Math.sin(t * 2.4 + viaductSpecs[i].phase) * 0.14
      })
    }
    if (viaductRuneRef.current) {
      const sa = spellReactRef.current.age
      viaductRuneRef.current.children.forEach((rn, i) => {
        const sp = viaductSpecs[i]
        let boost = 0
        if (sa >= 0) {
          const d = Math.hypot(sp.x - spellReactRef.current.origin.x, sp.z - spellReactRef.current.origin.z)
          const waveDist = sa * 48
          boost = Math.max(0, 1 - Math.abs(d - waveDist) / 20) * (1 - sa / 3.2)
        }
        const s = 0.72 + boost * 1.65
        rn.scale.setScalar(s)
        rn.rotation.y = t * (1.2 + boost * 3.0) + i
      })
    }
    if (startledOwlRef.current) {
      const sa = spellReactRef.current.age
      const show = sa >= 0 && sa < 2.8
      startledOwlRef.current.visible = show
      if (show) {
        const f = sa / 2.8
        startledOwlRef.current.children.forEach((ow, i) => {
          const ang = i * 0.63 + f * 5.2
          const rad = 3.5 + f * 16.0
          ow.position.set(
            OWLERY_POS[0] + Math.cos(ang) * rad,
            OWLERY_DECK_Y + 26.0 + f * 24.0 + Math.sin(i + f * 6) * 2,
            OWLERY_POS[1] + Math.sin(ang) * rad,
          )
          const flap = Math.sin(t * 14 + i) * 0.72
          if (ow.children[1]) ow.children[1].rotation.z = flap
          if (ow.children[2]) ow.children[2].rotation.z = -flap
        })
      }
    }
    if (cliffShardRef.current) {
      cliffShardRef.current.children.forEach((ch, i) => {
        if (i < shardSpecs.length) {
          const sh = shardSpecs[i]
          const a = sh.phase + t * sh.speed
          ch.position.set(Math.cos(a) * sh.r, sh.y + Math.sin(t * 0.9 + i) * 1.4, Math.sin(a) * sh.r)
          ch.rotation.set(t * 0.3 + i, t * 0.45, 0)
        } else {
          ch.rotation.z = t * (i % 2 === 0 ? 0.22 : -0.16)
        }
      })
    }
    if (brazierGlowRef.current) {
      brazierGlowRef.current.children.forEach((sp, i) => {
        const flicker = 0.85 + Math.sin(t * 7.5 + i * 2.1) * 0.18 + Math.cos(t * 11.2 + i) * 0.1
        sp.scale.set(3.2 * flicker, 3.6 * flicker, 1)
      })
    }

    // 11. Waterfall mist rainbow opacity, South Portal filigree, mood-linked drifting air, sweeping sky beams & landmark wake-ups
    rainbowMat.uniforms.uOpacity.value = sf.mood === 'night' ? 0 : sf.mood === 'sunset' ? 0.22 : 0.28

    if (portalFiligreeRef.current) {
      portalFiligreeRef.current.children.forEach((c, i) => {
        c.position.y = 7.4 + (2 - Math.abs(i - 2)) * 0.85 + Math.sin(t * 1.9 + i * 0.9) * 0.42
        c.rotation.y = t * 1.1 + i
      })
    }

    if (moodAirRef.current && moodAirMatRef.current) {
      const attr = moodAirGeo.attributes.position as BufferAttribute
      const riseDir = sf.mood === 'sunset' ? 1.8 : sf.mood === 'night' ? 0.45 : -0.35
      moodAirSeeds.forEach((s, i) => {
        const swayX = s.x + Math.sin(t * 0.55 + s.phase) * 2.4
        const swayZ = s.z + Math.cos(t * 0.45 + s.phase) * 2.1
        const driftY = ((s.y0 + t * s.speed * riseDir * 2.2) % 36 + 36) % 36 + 4
        attr.setXYZ(i, swayX, driftY, swayZ)
      })
      attr.needsUpdate = true
      const airHex = sf.mood === 'night' ? '#b8ebff' : sf.mood === 'sunset' ? '#ffad5c' : '#fff2b0'
      moodAirMatRef.current.color.lerp(new Color(airHex), Math.min(1, dt * 3.0))
      const airOp = sf.mood === 'night' ? 0.78 : sf.mood === 'sunset' ? 0.68 : 0.52
      moodAirMatRef.current.opacity += (airOp - moodAirMatRef.current.opacity) * Math.min(1, dt * 3.0)
    }

    // Sweeping light shafts from Clocktower & Observatory at Sunset / Night
    const beamTargetOp = sf.mood === 'night' ? 0.14 : sf.mood === 'sunset' ? 0.08 : 0.0
    beamMat.uniforms.uOpacity.value += (beamTargetOp - beamMat.uniforms.uOpacity.value) * Math.min(1, dt * 2.5)
    beamMat.uniforms.uColor.value.lerp(new Color(sf.mood === 'night' ? '#9be7ff' : '#ffd594'), Math.min(1, dt * 2.5))
    if (clockBeamRef.current) {
      clockBeamRef.current.visible = beamMat.uniforms.uOpacity.value > 0.006
      clockBeamRef.current.rotation.y = Math.sin(t * 0.24) * 0.95
    }
    if (obsBeamGroupRef.current) {
      obsBeamGroupRef.current.visible = beamMat.uniforms.uOpacity.value > 0.006
      obsBeamGroupRef.current.rotation.y = t * 0.18
    }

    // Signature landmark wake-up reactions on approach!
    const px = airshipState.position.x
    const py = airshipState.position.y
    const pz = airshipState.position.z

    // Conservatory: gentle always-orbiting butterflies that bloom wider on approach
    const dEdu = Math.hypot(px - eduPos.position[0], py - (eduPos.deckY + 8), pz - eduPos.position[1])
    if (butterflyRef.current) {
      const bloom = dEdu < 22 ? 1.55 : 1.0
      butterflyRef.current.children.forEach((bf, i) => {
        const a = t * (0.85 + (i % 3) * 0.18) + i * 0.78
        const rad = (5.2 + (i % 4) * 1.4) * bloom
        bf.position.set(
          Math.cos(a) * rad,
          3.8 + ((i * 0.9 + t * 0.7) % 8.5),
          Math.sin(a) * rad,
        )
        bf.rotation.y = -a
        const flap = Math.sin(t * 14 + i) * 0.75
        if (bf.children[0]) bf.children[0].rotation.y = flap
        if (bf.children[1]) bf.children[1].rotation.y = -flap
      })
    }

    // Observatory: glowing constellation projection arc over the telescope dome (brighter up close & at night)
    const dSkills = Math.hypot(px - skillsPos.position[0], py - (skillsPos.deckY + 14), pz - skillsPos.position[1])
    if (obsConstellationRef.current) {
      const showConst = sf.mood !== 'day' || dSkills < 26
      obsConstellationRef.current.visible = showConst
      if (showConst) {
        obsConstellationRef.current.rotation.y = t * 0.22
        const sc = dSkills < 26 ? 1.32 : 1.0
        obsConstellationRef.current.scale.setScalar(sc)
      }
    }

    // Foundry: brighter rising molten ember sparks above the copper chimneys
    const dExp = Math.hypot(px - expPos.position[0], py - (expPos.deckY + 12), pz - expPos.position[1])
    if (forgeEmberRef.current) {
      const boost = dExp < 26 ? 1.55 : 0.85
      forgeEmberRef.current.children.forEach((em, i) => {
        const f = (t * 0.55 + i * 0.14) % 1
        em.position.set(
          expPos.position[0] + (i % 2 === 0 ? -2.2 : 2.8) + Math.sin(t * 3 + i) * 1.4,
          17.5 + f * 15.0 * boost,
          expPos.position[1] + Math.cos(t * 2.5 + i) * 1.2,
        )
        em.scale.setScalar(Math.sin(f * Math.PI) * 1.5 * boost)
      })
    }

    // Orrery: pulsing harmonic golden chime ring radiating outward when approaching
    const dProj = Math.hypot(px - projPos.position[0], py - (projPos.deckY + 12), pz - projPos.position[1])
    if (orreryRingRef.current && orreryRingMatRef.current) {
      const f = (t * (dProj < 28 ? 0.95 : 0.42)) % 1
      orreryRingRef.current.scale.setScalar(4.0 + f * (dProj < 28 ? 16.0 : 10.0))
      orreryRingMatRef.current.opacity = Math.sin(f * Math.PI) * (dProj < 28 ? 0.65 : 0.22)
    }
  })

  return (
    <group>
      {/* 1. Soaring flock of snowy owls gliding between spires */}
      <group ref={owlGroupRef}>
        {owlFlock.map((o, i) => (
          <group key={`flk-${i}`} scale={o.scale}>
            <mesh>
              <capsuleGeometry args={[0.16, 0.36, 4, 6]} />
              <meshBasicMaterial color="#faf8f2" />
            </mesh>
            <mesh position={[-0.6, 0.06, 0]} rotation={[0, 0.18, 0]}>
              <boxGeometry args={[1.12, 0.06, 0.38]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0.6, 0.06, 0]} rotation={[0, -0.18, 0]}>
              <boxGeometry args={[1.12, 0.06, 0.38]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. Cruising golden lantern skiffs with tapered hulls, masts, sails & rigging */}
      {skiffSpecs.map((_, i) => (
        <group
          key={`skiff-${i}`}
          ref={(el) => {
            skiffRefs.current[i] = el
          }}
          scale={1.15}
        >
          <mesh geometry={skiffHullGeo} castShadow>
            <meshStandardMaterial color="#684126" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.78, 0.85, 1]}>
            <torusGeometry args={[1.0, 0.045, 6, 18]} />
            <meshStandardMaterial color="#d4a24c" metalness={0.86} roughness={0.26} />
          </mesh>
          {/* Slender mast, yardarm & billowing glowing sail */}
          <mesh position={[0.1, 1.15, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 2.2, 6]} />
            <meshStandardMaterial color="#462d1b" roughness={0.88} />
          </mesh>
          <mesh position={[0.24, 1.32, 0]} rotation={[0, Math.PI / 2, 0]} scale={[0.84, 0.65, 0.34]}>
            <sphereGeometry args={[1.0, 10, 8, 0, Math.PI]} />
            <meshStandardMaterial color="#efe3c9" emissive="#ffd98a" emissiveIntensity={0.26} side={DoubleSide} roughness={0.86} />
          </mesh>
          {/* Prow bowsprit & rigging lines */}
          <mesh position={[2.0, 0.34, 0]} rotation={[0, 0, -1.06]}>
            <cylinderGeometry args={[0.035, 0.07, 1.15, 5]} />
            <meshStandardMaterial color="#e0b35c" metalness={0.88} roughness={0.22} />
          </mesh>
          {[-0.65, 0.65].map((rz, rIdx) => (
            <mesh key={`skrig-${rIdx}`} position={[-0.45, 1.05, rz * 0.48]} rotation={[rz * 0.25, 0, -0.52]}>
              <cylinderGeometry args={[0.014, 0.014, 2.0, 4]} />
              <meshStandardMaterial color="#c9b48a" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[-1.92, 0.44, 0]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial color="#fff3c4" emissive="#ffc44f" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
          <sprite position={[-1.92, 0.44, 0]} scale={[2.6, 2.6, 1]}>
            <spriteMaterial map={glowTex} color="#ffcf75" transparent opacity={0.62} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        </group>
      ))}

      {/* 3. Grand skyway lantern procession arcing over the gates at Sunset & Night */}
      <group ref={procRef} visible={mood !== 'day'}>
        {procSpecs.map((ps, i) => (
          <sprite key={`proc-${i}`} scale={[2.1, 2.4, 1]}>
            <spriteMaterial map={glowTex} color={ps.color} transparent opacity={0.82} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
      </group>

      {/* 4. Prominent shimmering waterfalls with crest foam & billowing mist plumes */}
      {falls.map((f, i) => (
        <group key={`ofall-${i}`} position={f.pos} rotation={[0, f.rotY, 0]}>
          <mesh material={fallMat}>
            <planeGeometry args={[f.w, f.h]} />
          </mesh>
          {/* Foaming top crest */}
          <sprite position={[0, f.h * 0.47, 0.4]} scale={[f.w * 2.1, f.w * 1.0, 1]}>
            <spriteMaterial map={puffTex} color="#f5fcff" transparent opacity={mood === 'night' ? 0.34 : 0.62} depthWrite={false} />
          </sprite>
          {/* Soft billowing bottom mist plume */}
          <sprite position={[0, -f.h * 0.42, 0.8]} scale={[f.w * 5.2, f.w * 3.1, 1]}>
            <spriteMaterial
              map={puffTex}
              color={mood === 'night' ? '#6d82bd' : mood === 'sunset' ? '#ffe0bd' : '#f2f9ff'}
              transparent
              opacity={mood === 'night' ? 0.34 : 0.56}
              depthWrite={false}
            />
          </sprite>
          {/* Sunlit mist rainbow arching delicately across Day & Sunset waterfall spray */}
          {mood !== 'night' && i < 2 && (
            <mesh position={[f.w * 0.6, -f.h * 0.3, 1.4]} rotation={[0, 0, -0.35]} material={rainbowMat}>
              <ringGeometry args={[f.w * 1.1, f.w * 1.75, 22, 1, 0.25, Math.PI * 0.72]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Gentle drifting chimney smoke plumes */}
      <group ref={smokeRef}>
        {smokeStacks.flatMap((st, si) =>
          Array.from({ length: st.count }).map((_, k) => (
            <sprite key={`smk-${si}-${k}`}>
              <spriteMaterial
                map={puffTex}
                color={mood === 'night' ? '#525c8f' : mood === 'sunset' ? '#f5cfa8' : '#f0f4fa'}
                transparent
                opacity={mood === 'night' ? 0.24 : 0.36}
                depthWrite={false}
              />
            </sprite>
          )),
        )}
      </group>

      {/* 5. Gentle golden guiding stardust trail toward next unvisited landmark or ring */}
      <points ref={guideDotRef} geometry={guideGeo} frustumCulled={false}>
        <pointsMaterial
          ref={guideMatRef}
          map={starTex}
          color="#ffe28a"
          size={1.65}
          sizeAttenuation
          transparent
          opacity={0.55}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* 6. Reactive Conservatory botanical pollen shimmer burst */}
      <group ref={pollenRef} visible={false}>
        {pollenDirs.map((_, i) => (
          <sprite key={`pol-${i}`}>
            <spriteMaterial
              map={starTex}
              color={i % 2 === 0 ? '#7effd4' : '#ffe68c'}
              transparent
              opacity={0.92}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>

      {/* 7. Golden Clocktower bell shockwave ripple */}
      <mesh ref={bellWaveRef} position={[0, 33.7, -2.5]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[1, 0.032, 6, 64]} />
        <meshBasicMaterial
          ref={bellWaveMatRef}
          color="#ffe08f"
          transparent
          opacity={0}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* 8. Boost wind slipstream streaks whipping past the broom rider */}
      <group ref={streakGroupRef} visible={false}>
        {streakSpecs.map((_, i) => (
          <mesh key={`stk-${i}`} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 2.4, 4]} />
            <meshBasicMaterial
              color="#dcf8ff"
              transparent
              opacity={0.45}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* 9. Celebratory Great Hall completion sky-firework burst */}
      <group ref={fireworkRef} visible={false}>
        {fireworkDirs.map((_, i) => (
          <sprite key={`fw-${i}`}>
            <spriteMaterial
              map={starTex}
              color={i % 3 === 0 ? '#ffe48c' : i % 3 === 1 ? '#7effec' : '#ff94b8'}
              transparent
              opacity={0.94}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>

      {/* 10. Fluttering house banners & spell-reactive glowing runes along the curving viaduct parapet */}
      <group ref={viaductBannerRef}>
        {viaductSpecs.map((vs, i) => (
          <group key={`vban-${i}`} position={[vs.x, 2.2, vs.z]} rotation={[0, vs.rotY, 0]}>
            <mesh position={[0, 1.3, 0]}>
              <boxGeometry args={[1.35, 3.4, 0.08]} />
              <meshStandardMaterial color={vs.col} roughness={0.74} />
            </mesh>
            <mesh position={[0, 1.8, 0.06]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color="#f5cf70" emissive="#e5a93e" emissiveIntensity={0.8} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={viaductRuneRef}>
        {viaductSpecs.map((vs, i) => (
          <mesh key={`vrune-${i}`} position={[vs.x, 6.2, vs.z]}>
            <octahedronGeometry args={[0.42, 0]} />
            <meshBasicMaterial color="#7ef4ff" transparent opacity={0.72} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Warm flickering golden braziers flanking the Great Hall terrace & South Portal */}
      {brazierPositions.map((bp, i) => (
        <group key={`brz-${i}`} position={bp}>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.58, 0.34, 1.6, 8]} />
            <meshStandardMaterial color="#423b32" roughness={0.75} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.72, 0]}>
            <octahedronGeometry args={[0.46, 0]} />
            <meshStandardMaterial color="#fff0b3" emissive="#ff9c38" emissiveIntensity={2.1} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <group ref={brazierGlowRef}>
        {brazierPositions.map((bp, i) => (
          <sprite key={`brzg-${i}`} position={[bp[0], bp[1] + 2.0, bp[2]]} scale={[3.2, 3.6, 1]}>
            <spriteMaterial map={glowTex} color="#ffbc59" transparent opacity={0.62} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
      </group>

      {/* Startled flock of snowy owls spiraling upward from the Owlery when casting a spell (F) */}
      <group ref={startledOwlRef} visible={false}>
        {Array.from({ length: 10 }).map((_, i) => (
          <group key={`sowl-${i}`} scale={0.95}>
            <mesh>
              <capsuleGeometry args={[0.16, 0.36, 4, 6]} />
              <meshBasicMaterial color="#fffdf5" />
            </mesh>
            <mesh position={[-0.58, 0.06, 0]}>
              <boxGeometry args={[1.06, 0.06, 0.34]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0.58, 0.06, 0]}>
              <boxGeometry args={[1.06, 0.06, 0.34]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Levitating cliff rock shards & rotating arcane cyan rings orbiting beneath the central citadel */}
      <group ref={cliffShardRef}>
        {shardSpecs.map((sh, i) => (
          <mesh key={`shd-${i}`} scale={[sh.s, sh.s * 1.4, sh.s * 0.85]}>
            <dodecahedronGeometry args={[1.0, 0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#574e45' : '#403932'} roughness={0.95} flatShading />
          </mesh>
        ))}
        <mesh position={[0, -24, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[19, 0.22, 6, 48]} />
          <meshBasicMaterial color="#6ceaff" transparent opacity={0.42} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh position={[0, -30, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[13, 0.18, 6, 40]} />
          <meshBasicMaterial color="#b492ff" transparent opacity={0.38} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>

      {/* 11. Delicate glowing rune filigree crowning the South Portal archway */}
      <group ref={portalFiligreeRef} position={[PORTAL_GATE_POS[0], SOUTH_PLAZA_DECK_Y, PORTAL_GATE_POS[2]]}>
        {[-3.4, -1.8, 0, 1.8, 3.4].map((xOff, i) => (
          <mesh key={`pfil-${i}`} position={[xOff, 7.4 + (2 - Math.abs(i - 2)) * 0.85, 0]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#ffe599' : '#8ef2ff'} transparent opacity={0.86} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Mood-linked drifting air particles (sunlit pollen at Day, amber embers at Sunset, silver-blue fireflies at Night) */}
      <points ref={moodAirRef} geometry={moodAirGeo} frustumCulled={false}>
        <pointsMaterial
          ref={moodAirMatRef}
          map={starTex}
          color="#fff2b0"
          size={1.25}
          sizeAttenuation
          transparent
          opacity={0.55}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* Sweeping twilight & night volumetric light shafts from Clocktower & Observatory */}
      <group ref={clockBeamRef} position={[0, 39.5, -2.5]}>
        <mesh position={[0, 10, -28]} rotation={[Math.PI * 0.36, 0, 0]} material={beamMat}>
          <coneGeometry args={[11, 58, 12, 1, true]} />
        </mesh>
      </group>
      <group ref={obsBeamGroupRef} position={[skillsPos.position[0], skillsPos.deckY + 20.5, skillsPos.position[1]]}>
        <mesh position={[0, 18, -14]} rotation={[Math.PI * 0.24, 0, 0]} material={beamMat}>
          <coneGeometry args={[8.5, 44, 12, 1, true]} />
        </mesh>
      </group>

      {/* Landmark wake-up: shimmering glass butterflies orbiting the Botanical Conservatory */}
      <group ref={butterflyRef} position={[eduPos.position[0], eduPos.deckY, eduPos.position[1]]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <group key={`bf-${i}`} scale={0.75}>
            <mesh position={[-0.28, 0, 0]}>
              <planeGeometry args={[0.52, 0.34]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#7effd4' : '#ffe68c'} side={DoubleSide} transparent opacity={0.88} toneMapped={false} />
            </mesh>
            <mesh position={[0.28, 0, 0]}>
              <planeGeometry args={[0.52, 0.34]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#7effd4' : '#ffe68c'} side={DoubleSide} transparent opacity={0.88} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Landmark wake-up: glowing constellation projection fanning above the Observatory dome */}
      <group ref={obsConstellationRef} position={[skillsPos.position[0], skillsPos.deckY + 26.5, skillsPos.position[1]]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.5, 0.06, 6, 32]} />
          <meshBasicMaterial color="#9fe8ff" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
        {[0, 1.1, 2.3, 3.6, 4.8, 5.7].map((a, k) => (
          <sprite key={`cst-${k}`} position={[Math.cos(a) * (3.2 + (k % 3) * 1.4), (k - 2.5) * 1.2, Math.sin(a) * 3.8]} scale={[1.8, 1.8, 1]}>
            <spriteMaterial map={starTex} color={k % 2 === 0 ? '#d8f4ff' : '#ffe59c'} transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
      </group>

      {/* Landmark wake-up: rising molten ember sparks above Foundry copper smokestacks */}
      <group ref={forgeEmberRef}>
        {Array.from({ length: 12 }).map((_, i) => (
          <sprite key={`femb-${i}`}>
            <spriteMaterial map={starTex} color={i % 2 === 0 ? '#ff9d38' : '#ffe07d'} transparent opacity={0.88} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        ))}
      </group>

      {/* Landmark wake-up: golden harmonic chime ring pulsing outward around the Celestial Orrery */}
      <mesh ref={orreryRingRef} position={[projPos.position[0], projPos.deckY + 13.5, projPos.position[1]]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.04, 6, 44]} />
        <meshBasicMaterial ref={orreryRingMatRef} color="#ffdf7d" transparent opacity={0.28} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
