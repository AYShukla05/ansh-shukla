import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  Vector3,
} from 'three'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { registerSolidCircles, registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { interactionPulseState } from './navigation'
import { playTrainBellSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'
import {
  candy,
  icingMaterialProps,
  cookieMaterialProps,
  candyStripeMaterialProps,
  candyShellMaterialProps,
  frostyMaterialProps,
} from './materials/candyPalette'
import { ArchWindow, Bunting, CandyStripePost, Cherry, GumdropRow, IcingDripTrim } from './materials/detailKit'
import { rectPerimeterPoints } from './materials/trimPoints'
import { createSignTexture } from './materials/proceduralTextures'
import { siteMeta } from '../../content/sections'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { useGameStore } from '../../store/useGameStore'
import { characterState } from './characterState'
import { cameraIntroState } from './cameraMode'

// ARRIVAL STATION — the spawn is where a visitor steps off the line and turns
// to explore the isle. The group is rotated to SPAWN_YAW so local +Z is "the
// way the traveller faces" = INTO THE ISLAND, with the whole station BEHIND
// them (local −Z, toward the shore): the platform runs back from their feet to
// the gingerbread hall, a striped canopy over it, a candy-cane track alongside
// on the left with the arriving Ansh Express locomotive + three coaches, and a
// monumental Storybook Welcome Archway bearing ANSH SHUKLA straight ahead.

const [SX, SZ] = SPAWN_POINT
const GROUND = getTerrainHeight(SX, SZ) - 0.6

const DECK = 1.0 // local y of every walkable / rail surface (on the foundation)

// platform: from the traveller's feet (local z ≈ 0) running BACK to the hall
const PLAT_W = 11
const PLAT_Z0 = -42 // hall end
const PLAT_Z1 = 4 // island end (at the spawn point)
const PLAT_MID = (PLAT_Z0 + PLAT_Z1) / 2
const PLAT_LEN = PLAT_Z1 - PLAT_Z0

const TRACK_X = -10 // track centre, off the platform's left edge
const TRACK_Z0 = -64
const TRACK_Z1 = 28 // rails run a little past the platform into the meadow
const LOCO_FRONT_Z = 3 // loco's front (+Z, island end), coaches trail back (−Z)

const HALL_Z = -46 // hall centre, behind the traveller
const HALL_W = 13
const HALL_D = 8
const HALL_H = 5.8
const ROOF_RISE = 3.4
const OVERHANG = 0.7

const ARCH_Z = 9.5 // monumental owner welcome arch straight ahead of spawn
const ARCH_HALF_W = 6.2
const ARCH_PILLAR_H = 8.4

const PORTAL_LX = 8.4
const PORTAL_LZ = 4.8
const PORTAL_COS = Math.cos(SPAWN_YAW)
const PORTAL_SIN = Math.sin(SPAWN_YAW)
const PORTAL_WX = SX + PORTAL_LX * PORTAL_COS + PORTAL_LZ * PORTAL_SIN
const PORTAL_WZ = SZ - PORTAL_LX * PORTAL_SIN + PORTAL_LZ * PORTAL_COS
const PORTAL_LOCAL_Y = getTerrainHeight(PORTAL_WX, PORTAL_WZ) - GROUND - 0.06

const NAME = 'BONBON ISLE'
const SIGN_TEX = createSignTexture(NAME, { bg: candy.cream, fg: candy.cocoa, borderColor: candy.gold, width: 960, height: 216 })
const PORTAL_TEX = createSignTexture('PORTAL', {
  bg: candy.cream,
  fg: candy.chocolate,
  borderColor: candy.strawberryRich,
  subtitle: 'WORLD GATE',
  width: 440,
  height: 150,
})
const OWNER_ARCH_TEX = createSignTexture(siteMeta.name.toUpperCase(), {
  bg: candy.cream,
  fg: candy.chocolate,
  borderColor: candy.strawberryRich,
  subtitle: 'BONBON ISLE · SWEET PORTFOLIO WORLD',
  width: 1024,
  height: 270,
})
const EXPRESS_TEX = createSignTexture('ANSH EXPRESS', {
  bg: candy.chocolateDeep,
  fg: candy.goldBright,
  borderColor: candy.goldBright,
  width: 640,
  height: 170,
})

const COLLIDER_R = 10

// ---------------------------------------------------------------------------

function NameBoard({
  width,
  height = 1.9,
  position,
  rotationY = 0,
  texture = SIGN_TEX,
}: {
  width: number
  height?: number
  position: [number, number, number]
  rotationY?: number
  texture?: ReturnType<typeof createSignTexture>
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow>
        <boxGeometry args={[width, height, 0.34]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      {[0.18, -0.18].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[width - 0.5, height - 0.38]} />
          <meshStandardMaterial map={texture} roughness={0.48} side={DoubleSide} />
        </mesh>
      ))}
      <IcingDripTrim points={rectPerimeterPoints(width, height, 0.9)} y={0} beadRadius={0.11} droop={0.05} />
    </group>
  )
}

const GABLE_GEO = (() => {
  const d = HALL_D / 2
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([-d, 0, 0, d, 0, 0, 0, ROOF_RISE, 0]), 3))
  g.computeVertexNormals()
  return g
})()

/** Monumental Storybook Welcome Arch directly ahead of spawn bearing Ansh Shukla's name. */
function OwnerWelcomeArch() {
  const portal = useContext(HtmlPortalContext)
  const crestRef = useRef<HTMLDivElement>(null)

  const archCurve = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 24; i++) {
      const f = i / 24
      const a = Math.PI * (1 - f)
      pts.push(new Vector3(Math.cos(a) * ARCH_HALF_W, ARCH_PILLAR_H + Math.sin(a) * 3.1, 0))
    }
    return new CatmullRomCurve3(pts)
  }, [])

  useFrame(() => {
    if (!crestRef.current) return
    if (cameraIntroState.active) {
      crestRef.current.style.opacity = '1'
      return
    }
    const dist = Math.hypot(characterState.position.x - SX, characterState.position.z - SZ)
    const alpha = dist <= 45 ? 1 : dist >= 85 ? 0 : 1 - (dist - 45) / 40
    crestRef.current.style.opacity = alpha.toFixed(2)
  })

  return (
    <group position={[0, DECK, ARCH_Z]}>
      {/* twin peppermint & graham arch pillars clear of the central trail */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * ARCH_HALF_W, 0, 0]}>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.92, 1.08, 1.1, 14]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
          </mesh>
          <CandyStripePost height={ARCH_PILLAR_H - 0.5} radius={0.34} position={[0, 0.8, 0]} colorB={candy.strawberryRich} />
          <mesh position={[0, ARCH_PILLAR_H + 0.45, 0]} castShadow>
            <sphereGeometry args={[0.56, 14, 12]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
          </mesh>
          {/* glowing sugar lantern projecting slightly inward */}
          <mesh position={[-side * 0.72, 4.8, 0]}>
            <sphereGeometry args={[0.34, 12, 10]} />
            <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.35} roughness={0.25} />
          </mesh>
          <mesh position={[-side * 0.36, 5.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.75, 8]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
          </mesh>
        </group>
      ))}

      {/* sweeping frosted arch spanning high above chase-camera clearance */}
      <mesh castShadow>
        <tubeGeometry args={[archCurve, 28, 0.38, 10, false]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>

      {/* overhead bunting & decorative candy beads along the arch */}
      <Bunting from={[-ARCH_HALF_W + 0.6, ARCH_PILLAR_H + 0.2, 0.35]} to={[ARCH_HALF_W - 0.6, ARCH_PILLAR_H + 0.2, 0.35]} count={11} sag={0.95} />
      <GumdropRow
        points={Array.from({ length: 9 }, (_, i) => [-4.4 + (i / 8) * 8.8, 0.24] as [number, number])}
        y={ARCH_PILLAR_H + 2.45}
        radius={0.26}
      />

      {/* bold royal crest signboard bearing ANSH SHUKLA */}
      <NameBoard width={9.6} height={2.35} position={[0, ARCH_PILLAR_H + 1.2, 0]} texture={OWNER_ARCH_TEX} />
      <Cherry radius={0.52} position={[0, ARCH_PILLAR_H + 3.7, 0]} />

      {/* crisp HTML storybook banner echoing Night Island's Plaza name badge */}
      <Html position={[0, ARCH_PILLAR_H + 5.1, 0]} center portal={portal ? (portal as RefObject<HTMLElement>) : undefined}>
        <div ref={crestRef} className="choco-plaza-sign">
          <div className="choco-plaza-kicker">Welcome to Bonbon Isle</div>
          <div className="choco-plaza-name">{siteMeta.name}</div>
          <div className="choco-plaza-tagline">{siteMeta.tagline}</div>
        </div>
      </Html>
    </group>
  )
}

/** The hall stands at the BACK (−Z) end of the platform, its FRONT (+Z) facing
 * up the platform toward the traveller / the island. */
function StationHall() {
  const frontZ = HALL_D / 2
  const halfDepth = HALL_D / 2 + OVERHANG
  const slopeLen = Math.hypot(halfDepth, ROOF_RISE)
  const angle = Math.atan2(ROOF_RISE, halfDepth)
  const roofStripe = candyStripeMaterialProps(candy.cream, candy.candyRed, 3)

  return (
    <group position={[0, DECK, HALL_Z]}>
      <mesh position={[0, HALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[HALL_W, HALL_H, HALL_D]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GABLE_GEO} position={[0, HALL_H, (s * HALL_D) / 2]} rotation={[0, s > 0 ? 0 : Math.PI, 0]} castShadow>
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} side={DoubleSide} />
        </mesh>
      ))}
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[(halfDepth / 2) * side, HALL_H + ROOF_RISE / 2, 0]}
          rotation={[0, 0, side > 0 ? -angle : angle]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[slopeLen, 0.26, HALL_D + OVERHANG * 2]} />
          <meshStandardMaterial {...roofStripe} />
        </mesh>
      ))}
      <mesh position={[0, HALL_H + ROOF_RISE + 0.12, 0]} castShadow>
        <boxGeometry args={[0.4, 0.3, HALL_D + OVERHANG * 2 + 0.1]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanilla)} />
      </mesh>
      <IcingDripTrim
        points={rectPerimeterPoints(HALL_W + OVERHANG * 2, HALL_D + OVERHANG * 2, 0.9)}
        y={HALL_H + 0.02}
        beadRadius={0.16}
      />
      <Bunting from={[-HALL_W / 2, HALL_H + 0.5, frontZ + 0.1]} to={[HALL_W / 2, HALL_H + 0.5, frontZ + 0.1]} count={11} sag={1.5} />
      <mesh position={[0, 1.2, frontZ + 0.02]} castShadow>
        <boxGeometry args={[1.8, 2.6, 0.4]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <mesh position={[0, 1.15, frontZ + 0.22]}>
        <boxGeometry args={[1.3, 2.4, 0.08]} />
        <meshStandardMaterial color={candy.candyRed} roughness={0.4} />
      </mesh>
      <mesh position={[0, 2.85, frontZ + 0.34]}>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.25} roughness={0.25} />
      </mesh>
      <ArchWindow position={[-4.2, 1.5, frontZ + 0.02]} axis="z" dir={1} glow={candy.candyYellow} />
      <ArchWindow position={[4.2, 1.5, frontZ + 0.02]} axis="z" dir={1} glow={candy.candyYellow} />
      <NameBoard width={10} position={[0, HALL_H - 0.3, frontZ + 0.35]} rotationY={0} />
      <group position={[0, HALL_H + 1.55, frontZ + 0.22]}>
        <mesh castShadow>
          <torusGeometry args={[1.02, 0.14, 10, 24]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <circleGeometry args={[0.96, 24]} />
          <meshStandardMaterial color={candy.cream} emissive={candy.sunWarm} emissiveIntensity={0.25} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.26, 0.04]}>
          <boxGeometry args={[0.09, 0.56, 0.05]} />
          <meshStandardMaterial color={candy.chocolateDeep} roughness={0.4} />
        </mesh>
        <mesh position={[0.24, 0.04, 0.05]} rotation={[0, 0, -1.15]}>
          <boxGeometry args={[0.08, 0.48, 0.05]} />
          <meshStandardMaterial color={candy.chocolateDeep} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.08, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
        </mesh>
      </group>
      <ArchWindow position={[-4.2, 1.5, -frontZ - 0.02]} axis="z" dir={-1} glow={candy.candyOrange} />
      <ArchWindow position={[4.2, 1.5, -frontZ - 0.02]} axis="z" dir={-1} glow={candy.candyOrange} />
    </group>
  )
}

function Foundation() {
  const cx = (TRACK_X - 2 + PLAT_W / 2 + 3) / 2
  const w = PLAT_W / 2 + 3 - (TRACK_X - 2)
  const z0 = HALL_Z - HALL_D / 2 - 2
  const z1 = PLAT_Z1 + 3
  const len = z1 - z0
  const cz = (z0 + z1) / 2
  return (
    <group>
      <mesh position={[cx, DECK - 0.4, cz]} receiveShadow castShadow>
        <boxGeometry args={[w, 0.8, len]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <mesh position={[cx, DECK - 0.8 - 2, cz]}>
        <boxGeometry args={[w - 0.8, 4, len - 0.8]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
    </group>
  )
}

function Platform() {
  return (
    <group position={[0, DECK, PLAT_MID]}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[PLAT_W, 0.2, PLAT_LEN]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {[-1, 1].map((s) => (
        <IcingDripTrim
          key={s}
          points={Array.from({ length: 30 }, (_, i) => [(s * PLAT_W) / 2, -PLAT_LEN / 2 + (i / 29) * PLAT_LEN] as [number, number])}
          y={0.24}
          beadRadius={0.16}
          droop={0.04}
        />
      ))}
    </group>
  )
}

function Canopy() {
  const z0 = PLAT_Z0 + 2
  const z1 = -16
  const H = 5.4
  const W = PLAT_W + 1.2
  const posts: [number, number][] = []
  for (let z = z0; z <= z1; z += 6) {
    posts.push([-PLAT_W / 2 + 0.6, z])
    posts.push([PLAT_W / 2 - 0.6, z])
  }
  return (
    <group position={[0, DECK, 0]}>
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, H / 2, z]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, H, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * W) / 4.2, H + 0.5, (z0 + z1) / 2]} rotation={[0, 0, s > 0 ? -0.28 : 0.28]} castShadow receiveShadow>
          <boxGeometry args={[W / 2, 0.18, z1 - z0 + 2]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.mintDeep, 3)} />
        </mesh>
      ))}
      <mesh position={[0, H + 1.05, (z0 + z1) / 2]} castShadow>
        <boxGeometry args={[0.3, 0.28, z1 - z0 + 2.2]} />
        <meshStandardMaterial {...icingMaterialProps(candy.vanilla)} />
      </mesh>
      <IcingDripTrim
        points={Array.from({ length: 24 }, (_, i) => [-W / 2, z0 - 1 + (i / 23) * (z1 - z0 + 2)] as [number, number])}
        y={H + 0.15}
        beadRadius={0.12}
      />
      <IcingDripTrim
        points={Array.from({ length: 24 }, (_, i) => [W / 2, z0 - 1 + (i / 23) * (z1 - z0 + 2)] as [number, number])}
        y={H + 0.15}
        beadRadius={0.12}
      />
    </group>
  )
}

function Rails() {
  const railStripe = useMemo(() => candyStripeMaterialProps(candy.cream, candy.chocolateDeep, 14), [])
  const sleeperMat = useMemo(() => cookieMaterialProps(candy.gingerbreadDeep), [])
  const sleepersRef = useRef<InstancedMesh>(null)
  const len = TRACK_Z1 - TRACK_Z0
  const cz = (TRACK_Z0 + TRACK_Z1) / 2
  const sleeperCount = Math.round(len / 1.4)

  useEffect(() => {
    const mesh = sleepersRef.current
    if (!mesh) return
    const mat = new Matrix4()
    for (let i = 0; i < sleeperCount; i++) {
      mat.makeTranslation(0, 0.06, -len / 2 + 0.7 + i * 1.4)
      mesh.setMatrixAt(i, mat)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [len, sleeperCount])

  return (
    <group position={[TRACK_X, DECK, cz]}>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.3, len]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[x, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, len, 10]} />
          <meshStandardMaterial {...railStripe} />
        </mesh>
      ))}
      <instancedMesh ref={sleepersRef} args={[undefined, undefined, sleeperCount]} castShadow>
        <boxGeometry args={[2.4, 0.14, 0.4]} />
        <meshStandardMaterial {...sleeperMat} />
      </instancedMesh>
    </group>
  )
}

function Wheels({
  count,
  spacing,
  radius,
  wheelAngleRef,
}: {
  count: number
  spacing: number
  radius: number
  wheelAngleRef?: { current: number }
}) {
  const wheelRefs = useRef<(Group | null)[]>([])

  useFrame(() => {
    if (!wheelAngleRef) return
    const angle = wheelAngleRef.current / radius
    wheelRefs.current.forEach((g) => {
      if (g) g.rotation.x = angle
    })
  })

  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const z = (i - (count - 1) / 2) * spacing
        return (
          <group
            key={i}
            ref={(el) => {
              wheelRefs.current[i] = el
            }}
            position={[0, radius, z]}
          >
            {[-0.75, 0.75].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[radius, radius, 0.2, 16]} />
                  <meshStandardMaterial {...icingMaterialProps(candy.candyPurple)} />
                </mesh>
                {/* gold wheel hub + crank pin so spinning motion is visible */}
                <mesh position={[x > 0 ? 0.11 : -0.11, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[radius * 0.32, radius * 0.32, 0.06, 10]} />
                  <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
                </mesh>
                <mesh position={[x > 0 ? 0.13 : -0.13, radius * 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 0.08, 8]} />
                  <meshStandardMaterial {...candyShellMaterialProps(candy.cream)} />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}
    </group>
  )
}

function CowcatcherSwirl() {
  const curve = useMemo(() => {
    const pts: Vector3[] = []
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      const r = 0.5 * (1 - t)
      const a = t * 2.2 * Math.PI * 2
      pts.push(new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0))
    }
    return new CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
  }, [])
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 48, 0.07, 6, false]} />
      <meshStandardMaterial color={candy.candyRed} roughness={0.3} />
    </mesh>
  )
}

const BOILER_R = 1.05
const BOILER_LEN = 5.0

function LocomotiveSteam({ position }: { position: [number, number, number] }) {
  const puffsRef = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const bellElapsed = (performance.now() - interactionPulseState.trainBellAt) / 1000
    const burst = bellElapsed >= 0 && bellElapsed < 2.2 ? 1 - bellElapsed / 2.2 : 0
    puffsRef.current.forEach((mesh, i) => {
      if (!mesh) return
      const phase = (t * (0.44 + burst * 0.7) + i / 6) % 1
      mesh.position.set(
        Math.sin(t * 1.1 + i * 1.4) * (0.42 + burst * 0.6) * phase,
        phase * (5.8 + burst * 3.4),
        -phase * (2.2 + burst * 0.8),
      )
      const s = 0.28 + phase * (1.05 + burst * 0.85)
      mesh.scale.setScalar(s)
    })
  })

  return (
    <group position={position}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffsRef.current[i] = el
          }}
        >
          <sphereGeometry args={[0.5, 10, 8]} />
          <meshStandardMaterial color={candy.marshmallow} roughness={0.95} transparent opacity={0.65} />
        </mesh>
      ))}
    </group>
  )
}

/** Locomotive facing +Z (into the island). Includes moving piston side-rods, headlamp cone, and ANSH EXPRESS nameplate. */
function Locomotive({ wheelAngleRef }: { wheelAngleRef: { current: number } }) {
  const bodyRef = useRef<Group>(null)
  const leftRodRef = useRef<Mesh>(null)
  const rightRodRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const bellElapsed = (performance.now() - interactionPulseState.trainBellAt) / 1000
    const hop = bellElapsed >= 0 && bellElapsed < 0.75 ? Math.sin((bellElapsed / 0.75) * Math.PI * 3) * (1 - bellElapsed / 0.75) * 0.2 : 0
    if (bodyRef.current) {
      // gentle engine suspension breathing + chug rock + bell whistle bounce
      bodyRef.current.position.y = Math.sin(t * 3.4) * 0.032 + Math.abs(hop)
      bodyRef.current.rotation.z = Math.sin(t * 1.7) * 0.012 + hop * 0.14
    }
    const crankAngle = wheelAngleRef.current / 0.62
    const cy = 0.62 + Math.cos(crankAngle) * 0.34
    const cz = Math.sin(crankAngle) * 0.34
    if (leftRodRef.current) leftRodRef.current.position.set(-0.9, cy, cz)
    if (rightRodRef.current) rightRodRef.current.position.set(0.9, cy, cz)
  })

  const handleLocoClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.trainBellAt = performance.now()
    playTrainBellSound()
    useChocoStore.getState().showToast('All aboard the Ansh Express!')
  }

  return (
    <group
      onClick={handleLocoClick}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <Wheels count={3} spacing={1.6} radius={0.62} wheelAngleRef={wheelAngleRef} />
      {/* animated brass piston connecting rods */}
      <mesh ref={leftRodRef} position={[-0.9, 0.62, 0]} castShadow>
        <boxGeometry args={[0.1, 0.14, 3.6]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
      </mesh>
      <mesh ref={rightRodRef} position={[0.9, 0.62, 0]} castShadow>
        <boxGeometry args={[0.1, 0.14, 3.6]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
      </mesh>

      <group ref={bodyRef}>
        <mesh position={[0, 0.62 + BOILER_R, 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[BOILER_R, BOILER_R, BOILER_LEN, 18]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
        </mesh>
        {/* smokebox + ANSH EXPRESS headboard + golden headlamp beam */}
        <mesh position={[0, 0.62 + BOILER_R, BOILER_LEN / 2 + 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[BOILER_R * 1.03, BOILER_R * 1.03, 0.16, 18]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.chocolate)} />
        </mesh>
        {/* locomotive front headlamp + warm beam cone */}
        <mesh position={[0, 0.62 + BOILER_R * 1.65, BOILER_LEN / 2 + 0.58]}>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial color={candy.sunWarm} emissive={candy.candyYellow} emissiveIntensity={1.6} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.62 + BOILER_R * 1.4, BOILER_LEN / 2 + 3.6]} rotation={[-Math.PI / 2 + 0.08, 0, 0]}>
          <coneGeometry args={[1.65, 6.2, 18, 1, true]} />
          <meshBasicMaterial color={candy.sunWarm} transparent opacity={0.14} depthWrite={false} blending={AdditiveBlending} side={DoubleSide} />
        </mesh>
        {/* bold ANSH EXPRESS headboard */}
        <mesh position={[0, 0.62 + BOILER_R * 0.72, BOILER_LEN / 2 + 0.56]}>
          <planeGeometry args={[1.65, 0.46]} />
          <meshStandardMaterial map={EXPRESS_TEX} roughness={0.4} />
        </mesh>
        {/* side nameplates on boiler */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (BOILER_R + 0.04), 0.62 + BOILER_R, 0.2]} rotation={[0, (side * Math.PI) / 2, 0]}>
            <planeGeometry args={[2.5, 0.58]} />
            <meshStandardMaterial map={EXPRESS_TEX} roughness={0.4} />
          </mesh>
        ))}

        <group position={[0, 0.55, BOILER_LEN / 2 + 0.7]}>
          <CowcatcherSwirl />
        </group>
        {/* funnel + steam dome + rising marshmallow steam puffs */}
        <mesh position={[0, 0.62 + BOILER_R * 2 + 0.55, BOILER_LEN * 0.28]} castShadow>
          <cylinderGeometry args={[0.34, 0.46, 1.3, 12]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
        </mesh>
        <mesh position={[0, 0.62 + BOILER_R * 2 + 1.3, BOILER_LEN * 0.28]} castShadow>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
        </mesh>
        <LocomotiveSteam position={[0, 0.62 + BOILER_R * 2 + 1.5, BOILER_LEN * 0.28]} />
        <mesh position={[0, 0.62 + BOILER_R * 2 + 0.2, -BOILER_LEN * 0.06]} castShadow>
          <sphereGeometry args={[0.44, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
        </mesh>
        {/* cab at the back (−Z) */}
        <mesh position={[0, 0.62 + 1.3, -BOILER_LEN / 2 - 1.2]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 2.6, 2.6]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
        </mesh>
        <mesh position={[0, 0.62 + 2.75, -BOILER_LEN / 2 - 1.2]} castShadow>
          <boxGeometry args={[2.9, 0.24, 2.9]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
        </mesh>
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x * 1.32, 0.62 + 1.5, -BOILER_LEN / 2 - 1.2]}>
            <boxGeometry args={[0.08, 1.0, 1.3]} />
            <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={0.95} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Coach({ tint, index, wheelAngleRef }: { tint: string; index: number; wheelAngleRef: { current: number } }) {
  const LEN = 6.6
  const H = 2.6
  const Y = 0.55
  const swayRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (swayRef.current) {
      const t = clock.elapsedTime
      swayRef.current.rotation.z = Math.sin(t * 1.9 + index * 1.3) * 0.015
      swayRef.current.position.y = Math.sin(t * 2.8 + index * 1.1) * 0.02
    }
  })

  return (
    <group>
      <Wheels count={2} spacing={3.6} radius={0.55} wheelAngleRef={wheelAngleRef} />
      <group ref={swayRef}>
        <mesh position={[0, Y + H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.7, H, LEN]} />
          <meshStandardMaterial {...candyStripeMaterialProps(tint, candy.cream, 9)} />
        </mesh>
        <mesh position={[0, Y + H + 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.4, 1.4, LEN, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
        </mesh>
        {[-1, 1].map((x) =>
          [-2, 0, 2].map((z) => (
            <mesh key={`${x}-${z}`} position={[x * 1.38, Y + H * 0.6, z]}>
              <boxGeometry args={[0.08, 1.1, 1.3]} />
              <meshStandardMaterial color={candy.sunWarm} emissive={candy.candyYellow} emissiveIntensity={0.85} roughness={0.35} />
            </mesh>
          )),
        )}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, Y + 0.2, s * (LEN / 2 + 0.22)]} castShadow>
            <boxGeometry args={[0.3, 0.3, 0.44]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Smoothly glides the Ansh Express along the station rails on entry and keeps it alive at idle. */
function ArrivingTrain() {
  const trainRef = useRef<Group>(null)
  const travelProgressRef = useRef(0)
  const wheelTravelRef = useRef(0)
  const coaches = [candy.strawberry, candy.candyTeal, candy.candyPurple]
  const START_OFFSET = -26

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (useGameStore.getState().appReady && travelProgressRef.current < 1) {
      travelProgressRef.current = Math.min(1, travelProgressRef.current + dt / 3.9)
    }
    const eased = 1 - Math.pow(1 - travelProgressRef.current, 3)
    const zPos = START_OFFSET * (1 - eased)
    wheelTravelRef.current = (eased * Math.abs(START_OFFSET)) + (travelProgressRef.current >= 1 ? 0 : 0)
    if (trainRef.current) {
      trainRef.current.position.z = zPos
    }
  })

  return (
    <group ref={trainRef} position={[0, 0, START_OFFSET]}>
      <group position={[TRACK_X, DECK, LOCO_FRONT_Z - BOILER_LEN / 2 - 1]}>
        <Locomotive wheelAngleRef={wheelTravelRef} />
      </group>
      {coaches.map((tint, i) => (
        <group key={i} position={[TRACK_X, DECK, LOCO_FRONT_Z - BOILER_LEN - 4 - i * 7.4]}>
          <Coach tint={tint} index={i} wheelAngleRef={wheelTravelRef} />
        </group>
      ))}
    </group>
  )
}

function LampPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 3, 10]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 3)} />
      </mesh>
      <mesh position={[0, 3.15, 0]}>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color={candy.cream} emissive={candy.candyYellow} emissiveIntensity={1} />
      </mesh>
      <mesh position={[0, 3.5, 0]} castShadow>
        <coneGeometry args={[0.34, 0.4, 10]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyRed)} />
      </mesh>
    </group>
  )
}

function Luggage({ position }: { position: [number, number, number] }) {
  const cases: [number, number, number, string][] = [
    [0, 0.5, 0, candy.caramel],
    [0.15, 1.35, 0.1, candy.strawberryDeep],
    [1.3, 0.42, -0.3, candy.mintRich],
  ]
  return (
    <group position={position}>
      {cases.map(([x, y, z, c], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, i * 0.5, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.3, i === 1 ? 0.7 : 0.9, 0.9]} />
            <meshStandardMaterial {...cookieMaterialProps(c)} />
          </mesh>
          <mesh position={[0, 0, 0.46]}>
            <boxGeometry args={[1.32, 0.16, 0.04]} />
            <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CandyWorldPortal() {
  const ringRef = useRef<Group>(null)
  const coreRef = useRef<Mesh>(null)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const nearPortal = Math.hypot(characterState.position.x - PORTAL_WX, characterState.position.z - PORTAL_WZ) < 5.6
    useChocoStore.getState().setNearPortal(nearPortal)

    if (ringRef.current) {
      ringRef.current.rotation.y += dt * (nearPortal ? 1.85 : 0.78)
      ringRef.current.rotation.z = Math.sin(t * 1.15) * 0.2
    }
    if (coreRef.current) {
      coreRef.current.rotation.y -= dt * 1.25
      coreRef.current.position.y = 2.35 + Math.sin(t * 2.2) * 0.14
    }
  })

  return (
    <group
      position={[PORTAL_LX, PORTAL_LOCAL_Y, PORTAL_LZ]}
      onClick={(e) => {
        if (e.delta > 5) return
        e.stopPropagation()
        useChocoStore.getState().setPortalOpen(true)
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      {/* Wafer & frosting plinth */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.18, 1.42, 0.72, 12]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      <mesh position={[0, 0.94, 0]} castShadow>
        <cylinderGeometry args={[0.7, 0.94, 0.6, 12]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      {/* Glowing mint sugar ground halo */}
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.48, 1.78, 32]} />
        <meshBasicMaterial color={candy.mintRich} transparent opacity={0.62} />
      </mesh>
      {/* Spinning caramel-gold & mint-sugar portal rings */}
      <group ref={ringRef} position={[0, 2.35, 0]}>
        <mesh rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.9, 0.075, 10, 28]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
        </mesh>
        <mesh rotation={[-Math.PI / 4, Math.PI / 2, 0]}>
          <torusGeometry args={[0.7, 0.055, 8, 24]} />
          <meshStandardMaterial color={candy.mintRich} emissive={candy.mintRich} emissiveIntensity={1.15} />
        </mesh>
      </group>
      {/* Floating sugar-crystal core */}
      <mesh ref={coreRef} position={[0, 2.35, 0]}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color={candy.strawberry} emissive={candy.strawberryRich} emissiveIntensity={1.65} roughness={0.18} />
      </mesh>
      {/* Crisp signboard facing back toward spawn */}
      <NameBoard width={2.3} height={0.85} position={[0, 3.65, 0]} rotationY={-Math.PI / 4} texture={PORTAL_TEX} />
      <pointLight position={[0, 2.4, 0]} color={candy.strawberry} intensity={10} distance={16} decay={2} />
    </group>
  )
}

export function ArrivalStation() {
  useEffect(() => {
    const cosY = Math.cos(SPAWN_YAW)
    const sinY = Math.sin(SPAWN_YAW)
    const toWorld = (lx: number, lz: number, radius: number) => ({
      x: SX + lx * cosY + lz * sinY,
      z: SZ - lx * sinY + lz * cosY,
      radius,
    })
    const hx = SX + sinY * HALL_Z
    const hz = SZ + cosY * HALL_Z
    const id = registerStructureCollider(hx, hz, COLLIDER_R, { solid: false })
    const trainZs = [-23.5, -20.5, -17.5, -14.5, -11.5, -8.5, -5.5, -2.5, 0.5, 3.0]
    const clearSolids = registerSolidCircles([
      // Station hall footprint behind the platform
      toWorld(-3.2, HALL_Z, 4.1),
      toWorld(0, HALL_Z, 4.2),
      toWorld(3.2, HALL_Z, 4.1),
      // Ansh Express locomotive + three coaches along the left track
      ...trainZs.map((z) => toWorld(TRACK_X, z, 1.45)),
      // Twin welcome arch pillars (leaving the wide central walkway open)
      toWorld(-ARCH_HALF_W, ARCH_Z, 1.0),
      toWorld(ARCH_HALF_W, ARCH_Z, 1.0),
      // Spawn World Portal pedestal
      toWorld(PORTAL_LX, PORTAL_LZ, 1.55),
    ])
    return () => {
      unregisterStructureCollider(id)
      clearSolids()
    }
  }, [])

  return (
    <group position={[SX, GROUND, SZ]} rotation={[0, SPAWN_YAW, 0]}>
      <Foundation />
      <Platform />
      <Canopy />
      <StationHall />
      <OwnerWelcomeArch />
      <CandyWorldPortal />

      <Rails />
      <ArrivingTrain />

      {/* platform name totem, on the traveller's right at spawn */}
      <group position={[PLAT_W / 2 + 1, DECK, 1]}>
        <mesh position={[0, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 4.8, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
        </mesh>
        <NameBoard width={5.4} height={1.5} position={[0, 3.9, 0]} rotationY={-Math.PI / 2} />
        <Cherry radius={0.34} position={[0, 4.9, 0]} />
      </group>

      <LampPost position={[PLAT_W / 2 - 0.9, DECK, PLAT_Z0 + 5]} />
      <LampPost position={[PLAT_W / 2 - 0.9, DECK, PLAT_MID]} />
      <LampPost position={[PLAT_W / 2 - 0.9, DECK, -8]} />

      <Luggage position={[PLAT_W / 2 - 3, DECK, PLAT_Z0 + 6]} />
      <Luggage position={[-PLAT_W / 2 + 2.5, DECK, -6]} />
    </group>
  )
}
