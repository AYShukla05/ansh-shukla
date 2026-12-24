import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  MeshStandardMaterial,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshPhysicalMaterial,
  type PointLight,
  type SpriteMaterial,
} from 'three'
import { autopilotAirshipTo } from './airshipState'
import { cancelSkyArrivalIntro, skyCameraState } from './cameraMode'
import { PORTAL_GATE_POS, SOUTH_PLAZA_DECK_Y, getSkyDistrict, type SkyIsletDef } from './islandLayout'
import { MOOD_CONFIG, skyPalette } from './palette'
import {
  getBrickTexture,
  getBrushedBrassBumpTexture,
  getClockFaceTexture,
  getGlowSpriteTexture,
  getLimestoneBumpTexture,
  getLimestoneTexture,
  getRoofShingleBumpTexture,
  getSoftShadowTexture,
  getStainedGlassTexture,
  getVerdigrisTexture,
} from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'
import { stopSkyTour } from './tour'
import { useGameStore } from '../../store/useGameStore'

function ContactDisc({ radius, y = 0.04 }: { radius: number; y?: number }) {
  const tex = useMemo(() => getSoftShadowTexture(), [])
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial map={tex} transparent opacity={0.48} depthWrite={false} />
    </mesh>
  )
}

function StylizedCypress({ pos, scale = 1 }: { pos: [number, number, number]; scale?: number }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.24, 1.7, 6]} />
        <meshStandardMaterial color="#4f3420" roughness={0.94} />
      </mesh>
      <mesh position={[0, 2.5, 0]} castShadow>
        <coneGeometry args={[0.92, 3.2, 7]} />
        <meshStandardMaterial color="#2c5838" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 3.7, 0]}>
        <coneGeometry args={[0.62, 1.9, 7]} />
        <meshStandardMaterial color="#3f7a44" roughness={0.84} flatShading />
      </mesh>
    </group>
  )
}

function LushTree({ pos, scale = 1 }: { pos: [number, number, number]; scale?: number }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.28, 2.0, 7]} />
        <meshStandardMaterial color="#5c3d28" roughness={0.92} />
      </mesh>
      <mesh position={[0, 2.6, 0]} castShadow>
        <dodecahedronGeometry args={[1.35, 0]} />
        <meshStandardMaterial color={skyPalette.foliageDeep} roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0.42, 3.3, 0.28]}>
        <dodecahedronGeometry args={[0.88, 0]} />
        <meshStandardMaterial color={skyPalette.foliageLight} roughness={0.84} flatShading />
      </mesh>
    </group>
  )
}

/** Corkscrew spiral verdigris wizard turret inspired by the Day concept art */
function SpiralTurret({
  pos,
  height = 8,
  radius = 1.05,
  verdigrisMap,
  stoneMap,
  glowColor = '#38bdf8',
}: {
  pos: [number, number, number]
  height?: number
  radius?: number
  verdigrisMap: ReturnType<typeof getVerdigrisTexture>
  stoneMap: ReturnType<typeof getLimestoneTexture>
  glowColor?: string
}) {
  return (
    <group position={pos}>
      <mesh position={[0, height * 0.5, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.85, radius * 1.02, height, 10]} />
        <meshStandardMaterial map={stoneMap} color="#c4b59a" roughness={0.82} />
      </mesh>
      {/* Brass cornice collar */}
      <mesh position={[0, height, 0]}>
        <cylinderGeometry args={[radius * 1.18, radius * 0.88, 0.55, 10]} />
        <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.28} />
      </mesh>
      {/* Stacked twisted spire rings */}
      {[0, 1, 2, 3, 4].map((i) => {
        const f = i / 4
        const r = radius * (1.18 - f * 0.92)
        const y = height + 0.8 + i * 0.92
        return (
          <mesh key={i} position={[Math.sin(f * 2.2) * 0.14, y, Math.cos(f * 2.2) * 0.14]} rotation={[0.08, f * 1.2, 0.08]}>
            <coneGeometry args={[r, 1.35, 8]} />
            <meshStandardMaterial map={verdigrisMap} roughness={0.42} metalness={0.5} />
          </mesh>
        )
      })}
      {/* Glowing tip crystal */}
      <mesh position={[0, height + 5.2, 0]}>
        <octahedronGeometry args={[0.32, 0]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={1.9} />
      </mesh>
    </group>
  )
}

function BeaconRing({ radius, color, active }: { radius: number; color: string; active: boolean }) {
  const ref = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const pulse = active ? 1 + Math.sin(clock.elapsedTime * 3.2) * 0.04 : 1
    ref.current.scale.set(pulse, pulse, 1)
  })
  return (
    <mesh ref={ref} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius * 0.9, radius, 40]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={active ? 0.72 : 0.16}
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

function PlanterBox({ pos, rotY = 0 }: { pos: [number, number, number]; rotY?: number }) {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.64, 0.85]} />
        <meshStandardMaterial color="#a66244" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <boxGeometry args={[1.42, 0.12, 0.96]} />
        <meshStandardMaterial color="#bd7351" roughness={0.8} />
      </mesh>
      <mesh position={[-0.26, 0.95, 0]}>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color={skyPalette.foliageDeep} roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0.26, 0.92, 0.04]}>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color={skyPalette.foliageLight} roughness={0.84} flatShading />
      </mesh>
      <mesh position={[-0.1, 1.24, 0.12]}>
        <sphereGeometry args={[0.1, 6, 6]} />
        <meshStandardMaterial color="#f6d57a" roughness={0.6} />
      </mesh>
    </group>
  )
}

function CourtyardPennant({ pos, rotY = 0 }: { pos: [number, number, number]; rotY?: number }) {
  const flagRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!flagRef.current) return
    flagRef.current.rotation.y = Math.sin(clock.elapsedTime * 2.4 + pos[0] * 0.5) * 0.22
  })
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.055, 0.08, 3.8, 6]} />
        <meshStandardMaterial color={skyPalette.brass} metalness={0.84} roughness={0.28} />
      </mesh>
      <group ref={flagRef} position={[0.02, 3.4, 0]}>
        <mesh position={[0.6, 0, 0]}>
          <boxGeometry args={[1.2, 0.54, 0.05]} />
          <meshStandardMaterial color="#a93242" roughness={0.68} />
        </mesh>
      </group>
    </group>
  )
}

function CargoCrates({ pos, rotY = 0, scale = 1 }: { pos: [number, number, number]; rotY?: number; scale?: number }) {
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.88, 0.84, 0.88]} />
        <meshStandardMaterial color="#7d5434" roughness={0.88} />
      </mesh>
      <mesh position={[0.86, 0.34, 0.12]} rotation={[0, 0.24, 0]}>
        <boxGeometry args={[0.68, 0.68, 0.68]} />
        <meshStandardMaterial color="#644128" roughness={0.9} />
      </mesh>
      <mesh position={[0.18, 1.1, -0.04]} rotation={[0, -0.32, 0]}>
        <boxGeometry args={[0.56, 0.52, 0.56]} />
        <meshStandardMaterial color="#91643f" roughness={0.85} />
      </mesh>
    </group>
  )
}

function MooredSkySkiff({ pos, rotY = 0 }: { pos: [number, number, number]; rotY?: number }) {
  const skiffRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!skiffRef.current) return
    const t = clock.elapsedTime
    skiffRef.current.position.y = pos[1] + Math.sin(t * 1.15) * 0.24
    skiffRef.current.rotation.z = Math.sin(t * 0.85) * 0.04
  })
  return (
    <group ref={skiffRef} position={pos} rotation={[0, rotY, 0]}>
      <mesh scale={[1.8, 0.62, 0.82]} castShadow>
        <sphereGeometry args={[1.35, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
        <meshStandardMaterial color="#6b4227" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.14, 0]} scale={[1.68, 0.12, 0.74]}>
        <cylinderGeometry args={[1.34, 1.34, 1, 12]} />
        <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.42, 0]}>
        <boxGeometry args={[1.6, 0.1, 1.25]} />
        <meshStandardMaterial color="#ece0c8" roughness={0.88} />
      </mesh>
      <mesh position={[0, -0.74, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.22, 1.1, 6, 10]} />
        <meshStandardMaterial color="#a83b46" roughness={0.75} />
      </mesh>
      <mesh position={[-2.05, 0.52, 0]}>
        <sphereGeometry args={[0.18, 8, 8]} />
        <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.9} />
      </mesh>
    </group>
  )
}

export function SkyLandmarks() {
  const verdigrisMap = useMemo(() => getVerdigrisTexture(), [])
  const clockMap = useMemo(() => getClockFaceTexture(), [])
  const glassMap = useMemo(() => getStainedGlassTexture(), [])
  const stoneMap = useMemo(() => getLimestoneTexture(), [])
  const stoneBump = useMemo(() => getLimestoneBumpTexture(), [])
  const roofBump = useMemo(() => getRoofShingleBumpTexture(), [])
  const brassBump = useMemo(() => getBrushedBrassBumpTexture(), [])
  const brickMap = useMemo(() => getBrickTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])

  const sharedGlassMat = useMemo(
    () =>
      new MeshStandardMaterial({
        map: glassMap,
        color: '#ffe5ad',
        emissive: skyPalette.amberWindow,
        emissiveMap: glassMap,
        emissiveIntensity: MOOD_CONFIG.day.windowGlow,
        roughness: 0.22,
      }),
    [glassMap],
  )
  const sharedClockMat = useMemo(
    () =>
      new MeshStandardMaterial({
        map: clockMap,
        emissive: '#ffe08f',
        emissiveMap: clockMap,
        emissiveIntensity: 0.55,
        roughness: 0.28,
      }),
    [clockMap],
  )

  const bellRef = useRef<Group>(null)
  const clockGearLRef = useRef<Group>(null)
  const clockGearRRef = useRef<Group>(null)
  const obsHaloRingRef = useRef<Group>(null)
  const orreryRingARef = useRef<Group>(null)
  const orreryRingBRef = useRef<Group>(null)
  const orreryRingCRef = useRef<Group>(null)
  const foundryWheelRef = useRef<Mesh>(null)
  const obsDomeRef = useRef<Group>(null)
  const portalSwirlRef = useRef<Mesh>(null)
  const clockGlowRef = useRef<PointLight>(null)
  const foundryGlowRef = useRef<PointLight>(null)
  const orreryGlowRef = useRef<PointLight>(null)
  const conservGlowRef = useRef<PointLight>(null)
  const conservDomeMatRef = useRef<MeshPhysicalMaterial>(null)
  const obsBeamMatRef = useRef<MeshBasicMaterial>(null)
  const hourHandRefs = useRef<(Group | null)[]>([])
  const minHandRefs = useRef<(Group | null)[]>([])
  const haloMatRefs = useRef<(SpriteMaterial | null)[]>([])

  const beamFadeTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 128
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, c.width, c.height)
    const grad = ctx.createLinearGradient(0, 0, 0, c.height)
    grad.addColorStop(0.0, '#ffffff')
    grad.addColorStop(0.28, '#909090')
    grad.addColorStop(0.68, '#242424')
    grad.addColorStop(1.0, '#000000')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, c.width, c.height)
    const tex = new CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(
    () => () => {
      sharedGlassMat.dispose()
      sharedClockMat.dispose()
      beamFadeTex.dispose()
      document.body.style.cursor = 'auto'
    },
    [sharedGlassMat, sharedClockMat, beamFadeTex],
  )

  const flyToDistrict = (d: SkyIsletDef) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    stopSkyTour()
    cancelSkyArrivalIntro()
    const sf = useSkyForgeStore.getState()
    sf.setReelActive(false)
    sf.setActiveVista(null)
    skyCameraState.vistaPos = null
    skyCameraState.vistaLookAt = null
    skyCameraState.mode = 'follow'
    const tx = d.position[0] - Math.sin(d.facingYaw) * d.approachDist
    const tz = d.position[1] - Math.cos(d.facingYaw) * d.approachDist
    autopilotAirshipTo(tx, d.deckY + d.dockHoverY, tz, d.facingYaw)
  }

  const pointerHandlers = {
    onPointerOver: () => {
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      document.body.style.cursor = 'auto'
    },
  }

  const nearId = useGameStore((s) => s.nearBuildingId)
  const nearPortal = useSkyForgeStore((s) => s.nearPortal)

  const copperPipeCurve = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(2.8, 3.0, 2.0),
        new Vector3(4.5, 5.2, 1.8),
        new Vector3(4.3, 7.8, -1.2),
        new Vector3(2.4, 8.2, -1.6),
      ]),
    [],
  )

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const mood = useSkyForgeStore.getState().mood
    const cfg = MOOD_CONFIG[mood]
    const k = Math.min(1, dt * 4)

    sharedGlassMat.emissiveIntensity += (cfg.windowGlow - sharedGlassMat.emissiveIntensity) * k
    const clockTarget = mood === 'night' ? 2.1 : mood === 'sunset' ? 1.25 : 0.48
    sharedClockMat.emissiveIntensity += (clockTarget - sharedClockMat.emissiveIntensity) * k

    const poolFactor = mood === 'night' ? 1.0 : mood === 'sunset' ? 0.62 : 0.1
    if (clockGlowRef.current) clockGlowRef.current.intensity += (poolFactor * 58 - clockGlowRef.current.intensity) * k
    if (foundryGlowRef.current)
      foundryGlowRef.current.intensity += ((0.45 + poolFactor * 1.15) * 48 - foundryGlowRef.current.intensity) * k
    if (orreryGlowRef.current)
      orreryGlowRef.current.intensity += ((0.4 + poolFactor * 1.15) * 46 - orreryGlowRef.current.intensity) * k
    if (conservGlowRef.current)
      conservGlowRef.current.intensity += ((0.14 + poolFactor * 1.2) * 54 - conservGlowRef.current.intensity) * k
    if (conservDomeMatRef.current) {
      const domeGlow = mood === 'night' ? 0.85 : mood === 'sunset' ? 0.56 : 0.18
      conservDomeMatRef.current.emissiveIntensity += (domeGlow - conservDomeMatRef.current.emissiveIntensity) * k
    }

    const haloTarget = mood === 'night' ? 0.78 : mood === 'sunset' ? 0.48 : 0.12
    haloMatRefs.current.forEach((m) => {
      if (m) m.opacity += (haloTarget - m.opacity) * k
    })

    if (bellRef.current) bellRef.current.rotation.z = Math.sin(t * 1.4) * 0.14
    if (clockGearLRef.current) clockGearLRef.current.rotation.z += dt * 0.28
    if (clockGearRRef.current) clockGearRRef.current.rotation.z -= dt * 0.22
    if (obsHaloRingRef.current) obsHaloRingRef.current.rotation.z += dt * 0.34
    const minAngle = -t * 0.12 - 0.9
    const hourAngle = -t * 0.015 + 0.85
    minHandRefs.current.forEach((g) => {
      if (g) g.rotation.z = minAngle
    })
    hourHandRefs.current.forEach((g) => {
      if (g) g.rotation.z = hourAngle
    })
    if (obsBeamMatRef.current) {
      const beamTarget = mood === 'night' ? 0.34 : mood === 'sunset' ? 0.16 : 0
      obsBeamMatRef.current.opacity += (beamTarget - obsBeamMatRef.current.opacity) * k
    }
    if (orreryRingARef.current) orreryRingARef.current.rotation.y += dt * 0.4
    if (orreryRingBRef.current) {
      orreryRingBRef.current.rotation.x += dt * 0.28
      orreryRingBRef.current.rotation.z += dt * 0.18
    }
    if (orreryRingCRef.current) orreryRingCRef.current.rotation.y -= dt * 0.5
    if (foundryWheelRef.current) foundryWheelRef.current.rotation.x += dt * 0.9
    if (obsDomeRef.current) obsDomeRef.current.rotation.y = Math.sin(t * 0.14) * 0.4
    if (portalSwirlRef.current) portalSwirlRef.current.rotation.z += dt * 0.65
  })

  const about = getSkyDistrict('about')
  const edu = getSkyDistrict('education')
  const exp = getSkyDistrict('experience')
  const skills = getSkyDistrict('skills')
  const project = getSkyDistrict('project')
  const contact = getSkyDistrict('contact')

  return (
    <group>
      {/* =========================================================
          1. GRAND ASTRAL CLOCKTOWER (Center of Citadel Rock)
         ========================================================= */}
      <group
        position={[about.position[0], about.deckY, about.position[1]]}
        scale={1.48}
        onClick={flyToDistrict(about)}
        {...pointerHandlers}
      >
        <ContactDisc radius={9.5} />
        <BeaconRing radius={10.2} color={about.accentColor} active={nearId === 'about'} />

        {/* Stepped carved sandstone & bronze plinth */}
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[6.8, 7.8, 2.0, 8]} />
          <meshStandardMaterial map={stoneMap} bumpMap={stoneBump} bumpScale={0.14} color="#7d6d56" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.4, 1.3, 9.4]} />
          <meshStandardMaterial map={stoneMap} bumpMap={stoneBump} bumpScale={0.14} color="#a49072" roughness={0.88} />
        </mesh>

        {/* Towering central masonry shaft (rich warm bronze-sandstone) */}
        <mesh position={[0, 10.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 15.8, 6.4]} />
          <meshStandardMaterial map={stoneMap} bumpMap={stoneBump} bumpScale={0.16} color="#ab9575" roughness={0.88} />
        </mesh>
        {/* Verdigris gothic arch apron & bronze cornice bands */}
        {[5.8, 12.2, 18.4].map((by, i) => (
          <mesh key={`cband-${i}`} position={[0, by, 0]}>
            <boxGeometry args={[i === 2 ? 7.9 : 7.1, i === 2 ? 1.15 : 0.52, i === 2 ? 7.9 : 7.1]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} roughness={0.3} />
          </mesh>
        ))}

        {/* Corner pilasters + dramatic flying buttresses */}
        {[
          [-3.25, -3.25],
          [3.25, -3.25],
          [-3.25, 3.25],
          [3.25, 3.25],
        ].map(([px, pz], i) => (
          <group key={i}>
            <mesh position={[px, 10.6, pz]} castShadow>
              <boxGeometry args={[0.92, 16.4, 0.92]} />
              <meshStandardMaterial color={skyPalette.verdigrisDark} roughness={0.5} metalness={0.45} />
            </mesh>
            <mesh position={[px * 1.36, 4.4, pz * 1.36]} rotation={[pz > 0 ? -0.28 : 0.28, 0, px > 0 ? 0.28 : -0.28]}>
              <boxGeometry args={[0.78, 5.4, 0.78]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.78} roughness={0.34} />
            </mesh>
          </group>
        ))}

        {/* Glowing warm light pool + golden clock & doorway halos */}
        <pointLight ref={clockGlowRef} position={[0, 7.6, 8.2]} color="#ffbe55" intensity={6} distance={28} decay={2} />
        <sprite position={[0, 15.2, 4.2]} scale={[8.6, 8.6, 1]}>
          <spriteMaterial
            ref={(m) => {
              haloMatRefs.current[0] = m
            }}
            map={glowTex}
            color="#ffcb73"
            transparent
            opacity={0.14}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <sprite position={[0, 4.1, 4.8]} scale={[6.8, 6.8, 1]}>
          <spriteMaterial
            ref={(m) => {
              haloMatRefs.current[1] = m
            }}
            map={glowTex}
            color="#ffba55"
            transparent
            opacity={0.14}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        {/* Illuminated Gothic Lancet Windows & Animated Clockfaces on all 4 sides */}
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, i) => (
          <group key={i} rotation={[0, ry, 0]}>
            <mesh position={[0, 8.8, 3.28]} material={sharedGlassMat}>
              <planeGeometry args={[2.1, 4.8]} />
            </mesh>
            <mesh position={[0, 11.15, 3.34]}>
              <torusGeometry args={[1.08, 0.16, 6, 16, Math.PI]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.22} />
            </mesh>
            {/* Brass filigree mullion bar */}
            <mesh position={[0, 8.8, 3.34]}>
              <boxGeometry args={[0.14, 4.9, 0.1]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.28} />
            </mesh>
            {/* Clockface medallion + ticking 3D brass hands */}
            <group position={[0, 15.2, 3.35]}>
              <mesh material={sharedClockMat}>
                <circleGeometry args={[2.35, 28]} />
              </mesh>
              <mesh position={[0, 0, -0.02]}>
                <torusGeometry args={[2.42, 0.22, 8, 28]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
              </mesh>
              <group
                ref={(el) => {
                  hourHandRefs.current[i] = el
                }}
                position={[0, 0, 0.06]}
              >
                <mesh position={[0, 0.5, 0]}>
                  <boxGeometry args={[0.16, 1.1, 0.05]} />
                  <meshStandardMaterial color="#2a1e12" roughness={0.4} metalness={0.5} />
                </mesh>
              </group>
              <group
                ref={(el) => {
                  minHandRefs.current[i] = el
                }}
                position={[0, 0, 0.11]}
              >
                <mesh position={[0, 0.74, 0]}>
                  <boxGeometry args={[0.1, 1.62, 0.05]} />
                  <meshStandardMaterial color="#24190e" roughness={0.36} metalness={0.55} />
                </mesh>
              </group>
              <mesh position={[0, 0, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.08, 12]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Crafted emerald-gold stained-glass arched doorway with bronze mullions */}
        <group position={[0, 3.9, 3.85]}>
          <mesh>
            <boxGeometry args={[2.5, 3.7, 0.35]} />
            <meshStandardMaterial color="#1d6e68" emissive="#22b39c" emissiveIntensity={0.62} roughness={0.28} metalness={0.2} />
          </mesh>
          {/* Central double-door bronze frame & transom */}
          <mesh position={[0, 0, 0.2]}>
            <boxGeometry args={[0.14, 3.7, 0.12]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.45, 0.2]}>
            <boxGeometry args={[2.5, 0.14, 0.12]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.85, 0.08]}>
            <torusGeometry args={[1.38, 0.24, 6, 18, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.22} />
          </mesh>
        </group>

        {/* Side gabled verdigris wing halls */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 4.8, 3.8, -0.5]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[3.4, 4.6, 4.8]} />
              <meshStandardMaterial map={stoneMap} color="#968368" roughness={0.86} />
            </mesh>
            <mesh position={[0, 3.6, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[3.4, 3.0, 4]} />
              <meshStandardMaterial map={verdigrisMap} roughness={0.42} metalness={0.52} />
            </mesh>
          </group>
        ))}

        {/* Open ornate Belfry Pavilion with swinging bronze bell */}
        {[
          [-2.35, -2.35],
          [2.35, -2.35],
          [-2.35, 2.35],
          [2.35, 2.35],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 21.4, pz]}>
            <cylinderGeometry args={[0.32, 0.4, 5.2, 8]} />
            <meshStandardMaterial color={skyPalette.verdigrisDark} roughness={0.48} metalness={0.5} />
          </mesh>
        ))}
        <group ref={bellRef} position={[0, 22.8, 0]}>
          <mesh position={[0, -1.25, 0]}>
            <cylinderGeometry args={[0.62, 1.38, 2.1, 14]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
        </group>

        {/* 4 Ornate Gothic Corner Turret Pinnacles crowning the belfry cornice */}
        {[
          [-3.45, -3.45],
          [3.45, -3.45],
          [-3.45, 3.45],
          [3.45, 3.45],
        ].map(([px, pz], i) => (
          <group key={`cpin-${i}`} position={[px, 19.2, pz]}>
            <mesh position={[0, 1.4, 0]}>
              <cylinderGeometry args={[0.42, 0.56, 2.8, 8]} />
              <meshStandardMaterial map={stoneMap} color="#c2b195" roughness={0.82} />
            </mesh>
            <mesh position={[0, 3.6, 0]}>
              <coneGeometry args={[0.72, 2.4, 8]} />
              <meshStandardMaterial map={verdigrisMap} roughness={0.38} metalness={0.55} />
            </mesh>
            <mesh position={[0, 5.05, 0]}>
              <octahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.65} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Giant Projecting Rotating Antique Brass Clockwork Flank Gears (Refs 1, 7, 8, 9, 11, 12) */}
        <group ref={clockGearLRef} position={[-5.1, 12.2, 0.8]}>
          <mesh>
            <torusGeometry args={[3.4, 0.34, 8, 28]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh>
            <torusGeometry args={[1.4, 0.2, 6, 18]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.24} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} rotation={[0, 0, (k / 6) * Math.PI]}>
              <boxGeometry args={[0.28, 6.8, 0.26]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.26} />
            </mesh>
          ))}
          {Array.from({ length: 12 }).map((_, k) => {
            const a = (k / 12) * Math.PI * 2
            return (
              <mesh key={`tl-${k}`} position={[Math.cos(a) * 3.85, Math.sin(a) * 3.85, 0]} rotation={[0, 0, a]}>
                <boxGeometry args={[0.58, 0.42, 0.32]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
              </mesh>
            )
          })}
        </group>
        <group ref={clockGearRRef} position={[5.2, 10.6, 1.2]}>
          <mesh>
            <torusGeometry args={[2.55, 0.28, 8, 24]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.9} roughness={0.2} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation={[0, 0, (k / 4) * Math.PI]}>
              <boxGeometry args={[0.24, 5.1, 0.22]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
          {Array.from({ length: 10 }).map((_, k) => {
            const a = (k / 10) * Math.PI * 2
            return (
              <mesh key={`tr-${k}`} position={[Math.cos(a) * 2.92, Math.sin(a) * 2.92, 0]} rotation={[0, 0, a]}>
                <boxGeometry args={[0.46, 0.36, 0.28]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
              </mesh>
            )
          })}
        </group>

        {/* Grand ribbed Verdigris Dome Crown & Golden Spire */}
        <mesh position={[0, 24.4, 0]} castShadow>
          <sphereGeometry args={[3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial map={verdigrisMap} roughness={0.38} metalness={0.54} />
        </mesh>
        <mesh position={[0, 28.4, 0]}>
          <coneGeometry args={[1.65, 3.8, 8]} />
          <meshStandardMaterial map={verdigrisMap} roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[0, 31.4, 0]}>
          <cylinderGeometry args={[0.09, 0.28, 3.2, 8]} />
          <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.16} />
        </mesh>
        <mesh position={[0, 33.2, 0]}>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.9} />
        </mesh>

        {/* Asymmetric flanking CORKSCREW SPIRAL WIZARD TURRETS matching concept art! */}
        <SpiralTurret pos={[-5.6, 8.2, -2.4]} height={9.8} radius={1.08} verdigrisMap={verdigrisMap} stoneMap={stoneMap} glowColor="#38bdf8" />
        <SpiralTurret pos={[5.4, 9.6, -2.2]} height={11.4} radius={1.15} verdigrisMap={verdigrisMap} stoneMap={stoneMap} glowColor="#a78bfa" />

        {/* Courtyard greenery, cypress trees & crimson pennants */}
        <StylizedCypress pos={[-5.4, 0, 6.2]} scale={1.05} />
        <StylizedCypress pos={[5.2, 0, 6.4]} scale={0.98} />
        <PlanterBox pos={[-3.2, 0, 7.6]} />
        <PlanterBox pos={[3.2, 0, 7.6]} />
        <CourtyardPennant pos={[-4.5, 0, 10.2]} />
        <CourtyardPennant pos={[4.5, 0, 10.2]} rotY={Math.PI} />
      </group>

      {/* =========================================================
          2. GLASS BOTANICAL CONSERVATORY (West Shoulder of Central Rock)
         ========================================================= */}
      <group
        position={[edu.position[0], edu.deckY, edu.position[1]]}
        scale={1.42}
        onClick={flyToDistrict(edu)}
        {...pointerHandlers}
      >
        <ContactDisc radius={6.8} />
        <BeaconRing radius={7.4} color={edu.accentColor} active={nearId === 'education'} />

        {/* Stone plinth */}
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[5.8, 6.3, 1.5, 16]} />
          <meshStandardMaterial map={stoneMap} color="#98866b" roughness={0.86} />
        </mesh>
        <pointLight ref={conservGlowRef} position={[0, 4.4, 0]} color="#ffdc88" intensity={6} distance={20} decay={2} />
        <mesh position={[0, 1.55, 0]}>
          <cylinderGeometry args={[5.1, 5.3, 0.25, 16]} />
          <meshStandardMaterial color="#366b3f" roughness={0.92} />
        </mesh>
        <LushTree pos={[0, 1.6, 0]} scale={1.25} />
        <LushTree pos={[-1.8, 1.6, -1.2]} scale={0.72} />
        <LushTree pos={[1.9, 1.6, 1.3]} scale={0.68} />
        <sprite position={[0, 4.4, 0]} scale={[8.8, 8.8, 1]}>
          <spriteMaterial
            ref={(m) => {
              haloMatRefs.current[2] = m
            }}
            map={glowTex}
            color="#ffe08f"
            transparent
            opacity={0.16}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        {/* Victorian ribbed glass dome */}
        <mesh position={[0, 1.65, 0]} renderOrder={3}>
          <sphereGeometry args={[5.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial
            ref={conservDomeMatRef}
            color="#dffff7"
            emissive="#4ee8c8"
            emissiveIntensity={0.34}
            transparent
            opacity={0.46}
            roughness={0.07}
            metalness={0.22}
            iridescence={0.92}
            iridescenceIOR={1.38}
            clearcoat={0.85}
            clearcoatRoughness={0.1}
            depthWrite={false}
          />
        </mesh>
        {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ry, i) => (
          <mesh key={i} position={[0, 1.65, 0]} rotation={[0, ry, 0]}>
            <torusGeometry args={[5.42, 0.14, 6, 26, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.2} />
          </mesh>
        ))}
        {/* Cupola crown */}
        <mesh position={[0, 7.2, 0]}>
          <coneGeometry args={[1.3, 1.8, 8]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
        </mesh>
        {/* Flanking Victorian Vaulted Crystal Palace Side Wings (Refs 4, 7, 8, 9, 10, 11, 12) */}
        {[-1, 1].map((side) => (
          <group key={`cwing-${side}`} position={[side * 4.8, 0, 1.2]} rotation={[0, side * 0.28, 0]}>
            <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.4, 1.3, 4.2]} />
              <meshStandardMaterial map={stoneMap} color="#9c8a6f" roughness={0.86} />
            </mesh>
            <mesh position={[0, 2.35, 0]} renderOrder={3}>
              <boxGeometry args={[2.9, 2.1, 3.6]} />
              <meshPhysicalMaterial
                color="#d8fff6"
                emissive="#4ee8c8"
                emissiveIntensity={0.42}
                transparent
                opacity={0.48}
                roughness={0.08}
                metalness={0.18}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 3.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[1.48, 1.48, 3.68, 12, 1, false, 0, Math.PI]} />
              <meshPhysicalMaterial
                color="#d8fff6"
                emissive="#58f0d0"
                emissiveIntensity={0.36}
                transparent
                opacity={0.5}
                roughness={0.08}
                depthWrite={false}
              />
            </mesh>
            {/* Brass roof ridge & crystal finial */}
            <mesh position={[0, 4.92, 0]}>
              <boxGeometry args={[0.16, 0.16, 3.74]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, 5.45, 0]}>
              <octahedronGeometry args={[0.28, 0]} />
              <meshStandardMaterial color="#b4fff0" emissive="#5ef2d6" emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
          </group>
        ))}

        {/* Grounded brass-framed glass conservatory entrance foyer facing the courtyard */}
        <group position={[5.4, 0, -1.6]} rotation={[0, -0.35, 0]}>
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.8, 1.5, 2.8]} />
            <meshStandardMaterial map={stoneMap} color="#8a7962" roughness={0.86} />
          </mesh>
          <mesh position={[0, 2.55, 0]}>
            <boxGeometry args={[2.4, 2.1, 2.4]} />
            <meshStandardMaterial color="#f5e3be" emissive={skyPalette.amberWindow} emissiveIntensity={0.32} transparent opacity={0.58} />
          </mesh>
          <mesh position={[0, 3.65, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[1.25, 1.25, 2.55, 12, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.26} />
          </mesh>
        </group>
      </group>

      {/* =========================================================
          3. SPIRAL STARLIGHT OBSERVATORY (East-Back Shoulder of Central Rock)
         ========================================================= */}
      <group
        position={[skills.position[0], skills.deckY, skills.position[1]]}
        scale={1.42}
        onClick={flyToDistrict(skills)}
        {...pointerHandlers}
      >
        <ContactDisc radius={6.8} />
        <BeaconRing radius={7.4} color={skills.accentColor} active={nearId === 'skills'} />

        {/* Stepped sandstone rotunda tower */}
        <mesh position={[0, 5.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.6, 4.4, 10.8, 16]} />
          <meshStandardMaterial map={stoneMap} color="#a08d71" roughness={0.84} />
        </mesh>
        {[0, Math.PI * 0.6, Math.PI * 1.25, -Math.PI * 0.45].map((ry, i) => (
          <mesh
            key={`obswin-${i}`}
            position={[Math.sin(ry) * 4.08, 3.0 + (i % 2) * 3.0, Math.cos(ry) * 4.08]}
            rotation={[0, ry, 0]}
            material={sharedGlassMat}
          >
            <planeGeometry args={[1.05, 2.1]} />
          </mesh>
        ))}
        {/* Brass trim bands */}
        {[3.8, 7.6].map((by, i) => (
          <mesh key={`obsb-${i}`} position={[0, by, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[4.28 - i * 0.24, 0.16, 6, 26]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.22} />
          </mesh>
        ))}
        {/* Bold sweeping exterior spiral staircase with golden brass balustrade posts */}
        {Array.from({ length: 18 }).map((_, i) => {
          const frac = i / 17
          const ang = frac * Math.PI * 2.1
          const r = 4.5 - frac * 0.4
          return (
            <group
              key={i}
              position={[Math.cos(ang) * r, 0.7 + frac * 8.8, Math.sin(ang) * r]}
              rotation={[0, -ang, 0]}
            >
              <mesh castShadow>
                <boxGeometry args={[1.65, 0.42, 1.3]} />
                <meshStandardMaterial color="#9e8e76" roughness={0.84} />
              </mesh>
              <mesh position={[0.72, 0.62, 0]}>
                <cylinderGeometry args={[0.07, 0.08, 0.95, 6]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.22} />
              </mesh>
              {i % 4 === 0 && (
                <mesh position={[0.72, 1.18, 0]}>
                  <octahedronGeometry args={[0.16, 0]} />
                  <meshStandardMaterial color="#fff3c4" emissive={skyPalette.lanternGold} emissiveIntensity={1.6} toneMapped={false} />
                </mesh>
              )}
            </group>
          )
        })}
        {/* Orbiting golden celestial astrolabe ring crowning the Observatory dome */}
        <group ref={obsHaloRingRef} position={[0, 12.6, 0]} rotation={[0.55, 0.25, 0]}>
          <mesh>
            <torusGeometry args={[5.4, 0.14, 8, 40]} />
            <meshStandardMaterial color={skyPalette.brassBright} emissive="#e5a83c" emissiveIntensity={0.38} metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[5.4, 0, 0]}>
            <sphereGeometry args={[0.28, 10, 10]} />
            <meshStandardMaterial color="#9ef2ff" emissive="#38bdf8" emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
        </group>
        {/* Rotating ribbed Verdigris Dome & Giant Brass Refractor Telescope */}
        <group ref={obsDomeRef} position={[0, 10.8, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[3.95, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial map={verdigrisMap} roughness={0.38} metalness={0.54} />
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[4.02, 0.26, 8, 24]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <group position={[0, 2.0, 1.0]} rotation={[-0.68, 0, 0]}>
            <mesh position={[0, 0, 3.0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.74, 0.54, 5.8, 12]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0, 5.9]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.84, 0.84, 0.35, 12]} />
              <meshStandardMaterial color="#b8f0ff" emissive={skyPalette.crystalCyan} emissiveIntensity={1.6} />
            </mesh>
            <mesh position={[0, 0, 15.0]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[3.4, 18.0, 20, 1, true]} />
              <meshBasicMaterial
                ref={obsBeamMatRef}
                color="#9ce8ff"
                alphaMap={beamFadeTex}
                transparent
                opacity={0}
                blending={AdditiveBlending}
                side={DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      </group>

      {/* =========================================================
          4. STEAM & RUNE FOUNDRY (West Flanking Crag)
         ========================================================= */}
      <group
        position={[exp.position[0], exp.deckY, exp.position[1]]}
        rotation={[0, Math.PI * 0.18, 0]}
        scale={1.45}
        onClick={flyToDistrict(exp)}
        {...pointerHandlers}
      >
        <ContactDisc radius={8.6} />
        <BeaconRing radius={9.2} color={exp.accentColor} active={nearId === 'experience'} />

        <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.8, 6.8, 6.4]} />
          <meshStandardMaterial map={brickMap} roughness={0.88} />
        </mesh>
        {/* Side timber cottage annex */}
        <mesh position={[-5.4, 2.2, 0.6]} castShadow>
          <boxGeometry args={[3.2, 4.4, 4.8]} />
          <meshStandardMaterial map={stoneMap} color="#7d6e5a" roughness={0.9} />
        </mesh>
        <mesh position={[-5.4, 5.2, 0.6]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[3.6, 2.2, 4]} />
          <meshStandardMaterial color={skyPalette.slateRoof} roughness={0.76} />
        </mesh>
        <pointLight ref={foundryGlowRef} position={[0, 3.0, 5.2]} color="#ff8e38" intensity={16} distance={24} decay={2} />
        <sprite position={[0, 2.4, 4.0]} scale={[7.8, 7.8, 1]}>
          <spriteMaterial
            ref={(m) => {
              haloMatRefs.current[3] = m
            }}
            map={glowTex}
            color="#ff993b"
            transparent
            opacity={0.2}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh position={[0, 7.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[6.9, 3.2, 4]} />
          <meshStandardMaterial color={skyPalette.slateRoof} roughness={0.74} />
        </mesh>
        {/* Glowing amber forge arch */}
        <mesh position={[0, 2.1, 3.28]}>
          <planeGeometry args={[3.2, 3.5]} />
          <meshStandardMaterial color="#ffcf73" emissive="#ff8826" emissiveIntensity={1.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 3.85, 3.32]}>
          <torusGeometry args={[1.62, 0.24, 6, 16, Math.PI]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.26} />
        </mesh>
        {/* Twin copper smokestacks */}
        {[-2.2, 2.2].map((cx, i) => (
          <group key={i} position={[cx, 9.2, -1.4]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.76, 1.0, 5.8, 12]} />
              <meshStandardMaterial color={skyPalette.copper} metalness={0.78} roughness={0.3} />
            </mesh>
            <mesh position={[0, 2.9, 0]}>
              <torusGeometry args={[0.86, 0.16, 6, 14]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
            </mesh>
          </group>
        ))}
        <mesh>
          <tubeGeometry args={[copperPipeCurve, 16, 0.34, 8, false]} />
          <meshStandardMaterial color={skyPalette.copper} metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh ref={foundryWheelRef} position={[4.85, 3.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[2.2, 0.3, 8, 16]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
        </mesh>
        <CargoCrates pos={[3.4, 0, 5.0]} rotY={-0.2} />
        <CargoCrates pos={[-3.4, 0, 5.2]} rotY={0.4} scale={0.86} />
      </group>

      {/* =========================================================
          5. CELESTIAL BRASS ORRERY (East Flanking Crag)
         ========================================================= */}
      <group
        position={[project.position[0], project.deckY, project.position[1]]}
        scale={1.45}
        onClick={flyToDistrict(project)}
        {...pointerHandlers}
      >
        <ContactDisc radius={8.8} />
        <BeaconRing radius={9.2} color={project.accentColor} active={nearId === 'project'} />

        {/* Stepped golden-trimmed lotus stone dais */}
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[6.4, 7.2, 1.3, 18]} />
          <meshStandardMaterial map={stoneMap} color="#96846a" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[6.45, 0.24, 8, 28]} />
          <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Sculpted bronze pedestal */}
        <mesh position={[0, 3.9, 0]} castShadow>
          <cylinderGeometry args={[0.72, 1.85, 5.4, 12]} />
          <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
        </mesh>

        <pointLight ref={orreryGlowRef} position={[0, 10.6, 0]} color="#ffc857" intensity={16} distance={32} decay={2} />
        <sprite position={[0, 10.6, 0]} scale={[13.2, 13.2, 1]}>
          <spriteMaterial
            ref={(m) => {
              haloMatRefs.current[4] = m
            }}
            map={glowTex}
            color="#ffd16b"
            transparent
            opacity={0.3}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh position={[0, 10.6, 0]}>
          <sphereGeometry args={[2.05, 20, 20]} />
          <meshStandardMaterial color="#fff6d4" emissive="#ffc247" emissiveIntensity={2.6} roughness={0.12} toneMapped={false} />
        </mesh>

        {/* Thick beveled concentric golden armillary rings */}
        <group position={[0, 10.6, 0]}>
          <group ref={orreryRingARef}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[4.6, 0.24, 8, 36]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.16} />
            </mesh>
            <mesh position={[4.6, 0, 0]}>
              <sphereGeometry args={[0.62, 14, 14]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.26} metalness={0.35} />
            </mesh>
          </group>
          <group ref={orreryRingBRef}>
            <mesh rotation={[0.45, 0, 0.35]}>
              <torusGeometry args={[6.1, 0.26, 8, 40]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, 2.7, 5.4]}>
              <sphereGeometry args={[0.78, 14, 14]} />
              <meshStandardMaterial color="#2e8b82" roughness={0.3} metalness={0.28} />
            </mesh>
          </group>
          <group ref={orreryRingCRef}>
            <mesh rotation={[0.1, 0, 1.15]}>
              <torusGeometry args={[7.5, 0.28, 8, 44]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[-7.1, 1.9, 0]}>
              <sphereGeometry args={[0.68, 14, 14]} />
              <meshStandardMaterial color="#e07856" roughness={0.32} />
            </mesh>
          </group>
        </group>

        {/* Companion ornate terrestrial globe pedestal matching concept art */}
        <group position={[6.8, 1.3, 4.6]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.45, 0.65, 2.0, 8]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.84} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.7, 0]}>
            <sphereGeometry args={[0.92, 14, 14]} />
            <meshStandardMaterial color="#3c6e91" roughness={0.32} metalness={0.28} />
          </mesh>
          <mesh position={[0, 2.7, 0]} rotation={[0.35, 0, 0.25]}>
            <torusGeometry args={[1.15, 0.08, 6, 22]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      </group>

      {/* =========================================================
          6. VIADUCT LIBRARY ARCADE (South Covered Barrel-Vault Station)
         ========================================================= */}
      <group
        position={[contact.position[0], contact.deckY, contact.position[1]]}
        rotation={[0, -0.35, 0]}
        scale={1.38}
        onClick={flyToDistrict(contact)}
        {...pointerHandlers}
      >
        <ContactDisc radius={7.4} />
        <BeaconRing radius={8.0} color={contact.accentColor} active={nearId === 'contact'} />

        {/* Covered weathered verdigris barrel-vault arcade station */}
        <mesh position={[0, 2.4, -0.8]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 4.8, 4.8]} />
          <meshStandardMaterial map={stoneMap} bumpMap={stoneBump} bumpScale={0.14} color="#82715a" roughness={0.92} />
        </mesh>
        <mesh position={[0, 4.8, -0.8]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[2.55, 2.55, 8.8, 18, 1, false, 0, Math.PI]} />
          <meshStandardMaterial map={verdigrisMap} bumpMap={roofBump} bumpScale={0.1} color="#287a72" roughness={0.62} metalness={0.32} />
        </mesh>
        {/* Warm arched arcade bays */}
        {[-2.4, 0, 2.4].map((ax, i) => (
          <mesh key={i} position={[ax, 2.2, 1.66]} material={sharedGlassMat}>
            <planeGeometry args={[1.65, 3.2]} />
          </mesh>
        ))}
        {/* Pier apron + moored sky-skiff */}
        <mesh position={[0, 0.2, 4.2]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.55, 5.2]} />
          <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.78} />
        </mesh>
        <CargoCrates pos={[-1.3, 0.5, 4.8]} scale={0.78} />
        <MooredSkySkiff pos={[0, 1.25, 9.6]} rotY={0.22} />
      </group>

      {/* =========================================================
          7. WORLD GATEWAY ARCH (Forward South Prow Balcony)
         ========================================================= */}
      <group position={[PORTAL_GATE_POS[0], SOUTH_PLAZA_DECK_Y, PORTAL_GATE_POS[2]]} scale={1.36}>
        <ContactDisc radius={4.8} />
        <BeaconRing radius={5.4} color="#38bdf8" active={nearPortal} />
        {[-2.9, 2.9].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.88, 1.08, 1.0, 8]} />
              <meshStandardMaterial map={stoneMap} bumpMap={stoneBump} bumpScale={0.12} color="#786b5c" roughness={0.92} />
            </mesh>
            <mesh position={[0, 3.85, 0]} castShadow>
              <cylinderGeometry args={[0.52, 0.66, 5.8, 10]} />
              <meshStandardMaterial bumpMap={brassBump} bumpScale={0.05} color="#b58636" metalness={0.78} roughness={0.38} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 6.75, 0]}>
          <torusGeometry args={[2.9, 0.44, 10, 28, Math.PI]} />
          <meshStandardMaterial bumpMap={brassBump} bumpScale={0.05} color="#c99c46" metalness={0.8} roughness={0.34} />
        </mesh>
        <mesh position={[0, 9.95, 0]}>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial color="#d8f6ff" emissive={skyPalette.crystalCyan} emissiveIntensity={1.8} />
        </mesh>
        <mesh ref={portalSwirlRef} position={[0, 4.1, 0]}>
          <torusGeometry args={[2.0, 0.09, 6, 28]} />
          <meshBasicMaterial color={skyPalette.crystalCyan} transparent opacity={nearPortal ? 0.9 : 0.52} />
        </mesh>
        <mesh position={[0, 4.1, 0]}>
          <circleGeometry args={[1.95, 24]} />
          <meshBasicMaterial
            color="#ffd475"
            transparent
            opacity={nearPortal ? 0.32 : 0.14}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}
