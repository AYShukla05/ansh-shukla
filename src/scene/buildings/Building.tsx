import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import type { BuildingConfig } from './buildingLayout'
import { HoloIcosahedron } from './HoloIcosahedron'
import { useGameStore } from '../../store/useGameStore'
import { DistanceFadeLabel } from '../DistanceFadeLabel'
import { carState } from '../carState'

// Chasing the true rooftop on tall buildings (the tower, the lighthouse)
// doesn't work: the chase camera looks down at the car, not up, so an
// elevated label projects off the top of the frame long before it's ever
// "far enough back" to be in view. Capping the height to roughly what
// already works for the shorter buildings keeps it reliably on-screen.
const LABEL_HEIGHT_CAP = 4.2

// Measured from the car, not the camera: the chase camera trails the car
// by a roughly constant ~5-6 unit offset that doesn't track any specific
// building, so parked anywhere near the plaza every building read as
// "about the same, fairly far" camera-distance regardless of which one
// was actually nearby.
//
// fadeEnd used to sit at 8 — inside a 13-unit-radius island that's barely
// past "just arrived," so the label was already fading out again almost
// as soon as it faded in, on top of the distanceFactor shrink that used
// to make it small in the first place. The actual goal (per direct
// feedback: identify the building whenever it's plausibly on screen, not
// only in a narrow "close enough" band) means this should stay fully
// opaque across nearly the whole island — 20 units is close to the
// farthest two points on it can be from each other, so this only fades at
// all once you're on roughly the opposite side from a building, i.e.
// genuinely too far for it to matter.
const LABEL_FADE_START = 12
const LABEL_FADE_END = 20

function BuildingNameLabel({ config }: { config: BuildingConfig }) {
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  // The "ENTER" prompt already shows the name once you're this close.
  if (nearBuildingId === config.id) return null

  const labelHeight = Math.min(config.height + 1.7, LABEL_HEIGHT_CAP)

  return (
    <DistanceFadeLabel
      position={[0, labelHeight, 0]}
      // No distanceFactor: that's what made this shrink with distance like
      // a real object (drei's Html perspective-scale). On a phone screen
      // that meant it was often too small to actually read well before it
      // was close enough to matter — dropping it keeps the label a fixed,
      // legible on-screen size regardless of how far or close the camera
      // is, so it identifies the building the moment it's visible at all
      // rather than only once you're right on top of it.
      fadeStart={LABEL_FADE_START}
      fadeEnd={LABEL_FADE_END}
      measureFromCar
      className="building-label"
      style={{ borderColor: config.color }}
    >
      {config.label}
    </DistanceFadeLabel>
  )
}

function RotatingBeacon({
  color,
  speed = 0.8,
  phase = 0,
}: {
  color: string
  speed?: number
  phase?: number
}) {
  const ref = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = phase + clock.elapsedTime * speed
  })

  return (
    <group ref={ref}>
      <mesh position={[1, 0, 0]}>
        <boxGeometry args={[2, 0.05, 0.05]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.5}
          transparent
          opacity={0.7}
        />
      </mesh>
    </group>
  )
}

function WindowStrip({
  y,
  color,
  z = 1.51,
  width = 2,
}: {
  y: number
  color: string
  z?: number
  width?: number
}) {
  return (
    <mesh position={[0, y, z]}>
      <boxGeometry args={[width, 0.22, 0.02]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.8}
        metalness={0.4}
        roughness={0.3}
      />
    </mesh>
  )
}

// A dark brown reads as "a different, roof-like material" up close, but
// at the low ambient light this scene runs at, and further muted by fog
// at any real distance, its luminance was low enough to nearly disappear
// against the night sky — the body's much brighter color stayed visible
// under the same conditions while the roof silently lost all contrast.
// Lightened while keeping the same warm, distinctly-not-wall hue.
const ROOF_COLOR = '#9c6234'

const SMOKE_COUNT = 4
const SMOKE_RISE = 1.3
const SMOKE_CYCLE = 4.5

// A handful of reused puffs cycling through the same rise-and-fade rather
// than a real particle system — cheap, and this is the kind of detail
// meant to reward someone idling nearby, not carry the scene.
function ChimneySmoke({ position }: { position: [number, number, number] }) {
  const puffRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const mesh = puffRefs.current[i]
      if (!mesh) continue
      const phase = ((clock.elapsedTime + (i * SMOKE_CYCLE) / SMOKE_COUNT) % SMOKE_CYCLE) / SMOKE_CYCLE
      mesh.position.y = phase * SMOKE_RISE
      mesh.position.x = Math.sin(phase * Math.PI * 2.5 + i * 1.7) * 0.12
      mesh.scale.setScalar(0.12 + phase * 0.3)
      const material = mesh.material as MeshStandardMaterial
      material.opacity = phase < 0.15 ? (phase / 0.15) * 0.32 : (1 - phase) * 0.38
    }
  })

  return (
    <group position={position}>
      {Array.from({ length: SMOKE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[1, 6, 6]} />
          <meshStandardMaterial color="#c7cde0" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

// A pyramid roof in the *same* color as the walls reads as one continuous
// tilted blob, not "a roof sitting on a house" — real roofs are a
// different material from the walls beneath them. A contrasting roof
// color plus a chimney are what actually make this silhouette parse as a
// house from any angle, not just the one facing the door.
function HouseBuilding({ config }: { config: BuildingConfig }) {
  return (
    <>
      <mesh position={[0, config.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3, config.height, 3]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={config.height * 0.7} color={config.color} />
      <mesh position={[0, 0.55, 1.51]}>
        <boxGeometry args={[0.7, 1.1, 0.03]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      {/* A 4-sided cone's vertices land on the cardinal axes (0°, 90°...),
          while the box's corners are on the diagonals — left unrotated,
          the roof's face-centers (its widest points) lined up with the
          box's flat walls but its narrower face-midpoints landed over the
          box's corners, so the corners poked out past the roof instead of
          the roof overhanging evenly all the way round. Rotating 45° puts
          the roof's vertices over the box's corners instead, so it
          overhangs the walls uniformly like an actual roof. */}
      <mesh position={[0, config.height + 0.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.3, 0.9, 4]} />
        <meshStandardMaterial color={ROOF_COLOR} flatShading roughness={0.8} metalness={0.05} />
      </mesh>
      <mesh position={[0.7, config.height + 0.5, 0.4]} castShadow>
        <boxGeometry args={[0.32, 1.0, 0.32]} />
        <meshStandardMaterial color={ROOF_COLOR} flatShading roughness={0.8} metalness={0.05} />
      </mesh>
      <ChimneySmoke position={[0.7, config.height + 1.05, 0.4]} />
    </>
  )
}

// A geodesic dome roof instead of the house's pyramid — reads as
// "observatory," and gives the rotating icosahedron something to visibly
// sit inside instead of floating disconnected off to the side.
function WorkshopBuilding({ config }: { config: BuildingConfig }) {
  // The box body is 3x3, so its corners sit 2.12 units out from center
  // (half the diagonal) — a dome radius of 2.0 was actually *smaller*
  // than that, so the box's own corners poked out past the dome's edge
  // instead of the dome covering the whole footprint. 2.3 matches the
  // margin the house's roof already uses over the same 3x3 box.
  const domeRadius = 2.3

  return (
    <>
      <mesh position={[0, config.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3, config.height, 3]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={config.height * 0.55} color={config.color} />

      {/* Dome ring the glass shell sits in, so the transition from box to
          dome doesn't look like the roof is just floating on top */}
      <mesh position={[0, config.height + 0.05, 0]}>
        <cylinderGeometry args={[domeRadius, domeRadius, 0.15, 10]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, config.height + 0.1, 0]} castShadow>
        <sphereGeometry args={[domeRadius, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={0.3}
          transparent
          opacity={0.4}
          flatShading
        />
      </mesh>

      <HoloIcosahedron
        position={[0, config.height + 0.1 + domeRadius * 0.45, 0]}
        color={config.color}
      />
    </>
  )
}

// An open market stall — flat canopy on corner posts with a signboard
// hanging underneath — instead of a solid slab, so the single project
// building doesn't read as just a smaller, unrelated version of the
// others.
function Pavilion({ config }: { config: BuildingConfig }) {
  const postHeight = config.height
  const postOffset = 0.48

  const postPositions: [number, number][] = [
    [postOffset, postOffset],
    [postOffset, -postOffset],
    [-postOffset, postOffset],
    [-postOffset, -postOffset],
  ]

  return (
    <>
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 0.24, 1.4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {postPositions.map(([px, pz]) => (
        <mesh key={`${px}-${pz}`} position={[px, postHeight / 2, pz]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, postHeight, 6]} />
          <meshStandardMaterial color="#3b4664" flatShading roughness={0.55} metalness={0.25} />
        </mesh>
      ))}

      {/* Flat canopy roof — kept small (this building sits unusually close
          to the spawn camera's default trailing arc, and a wider canopy,
          or a peaked cap on top of it, clipped straight through the camera
          there) */}
      <mesh position={[0, postHeight + 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.18, 1.6]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {/* Signboard hanging under the canopy's front edge */}
      <mesh position={[0, postHeight * 0.62, 0.72]} castShadow>
        <boxGeometry args={[1.0, 0.4, 0.06]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      <mesh position={[0, postHeight * 0.62, 0.76]}>
        <boxGeometry args={[0.84, 0.28, 0.02]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={1.6}
        />
      </mesh>
    </>
  )
}

// Two distinct lit tiers rather than one uniform shaft — Experience now
// carries two full roles' worth of timeline detail (previously split
// across two separate project pavilions), so the tower reads as "two
// chapters stacked" rather than a single undifferentiated block.
function Tower({ config }: { config: BuildingConfig }) {
  const tier1Height = config.height * 0.52
  const tier2Height = config.height * 0.48
  const beltY = tier1Height

  return (
    <>
      {/* Lower tier */}
      <mesh position={[0, tier1Height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.8, tier1Height, 2.8]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={tier1Height * 0.32} color={config.color} z={1.41} />
      <WindowStrip y={tier1Height * 0.68} color={config.color} z={1.41} />

      {/* Belt marking the division between the two tiers */}
      <mesh position={[0, beltY, 0]} castShadow>
        <boxGeometry args={[3.0, 0.15, 3.0]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={1}
          flatShading
        />
      </mesh>

      {/* Upper tier, slightly narrower */}
      <mesh position={[0, beltY + tier2Height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, tier2Height, 2.4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={beltY + tier2Height * 0.35} color={config.color} z={1.21} width={1.7} />
      <WindowStrip y={beltY + tier2Height * 0.72} color={config.color} z={1.21} width={1.7} />

      <mesh position={[0, config.height + 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.6, 6]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, config.height + 0.65, 0]}>
        <sphereGeometry args={[0.18, 8, 8]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={2}
        />
      </mesh>
      <group position={[0, config.height + 0.65, 0]}>
        <RotatingBeacon color={config.color} speed={0.8} phase={0} />
      </group>
    </>
  )
}

// The cylindrical "lantern room" used the same primitive (cylinder) as the
// tapering shaft beneath it, so from most angles the whole thing read as
// one continuous leaning obelisk with no distinct feature at the top. A
// boxy glass room breaks that continuity and is unambiguously "the light."
function Lighthouse({ config }: { config: BuildingConfig }) {
  const shaftHeight = config.height * 0.82
  const lanternY = shaftHeight + 0.3

  return (
    <>
      <mesh position={[0, shaftHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 1.4, shaftHeight, 10]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      {/* Stripe bands, a lighthouse's most recognizable trait */}
      <mesh position={[0, shaftHeight * 0.35, 0]}>
        <cylinderGeometry args={[1.08, 1.14, shaftHeight * 0.16, 10]} />
        <meshStandardMaterial color="#eafcff" flatShading roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, shaftHeight * 0.68, 0]}>
        <cylinderGeometry args={[0.94, 1.0, shaftHeight * 0.16, 10]} />
        <meshStandardMaterial color="#eafcff" flatShading roughness={0.4} metalness={0.2} />
      </mesh>

      {/* Gallery deck the lantern room sits on */}
      <mesh position={[0, shaftHeight + 0.05, 0]} castShadow>
        <cylinderGeometry args={[1.0, 1.0, 0.1, 10]} />
        <meshStandardMaterial color="#3b4664" flatShading roughness={0.55} metalness={0.25} />
      </mesh>

      {/* Lantern room — boxy, distinct from the round shaft below it */}
      <mesh position={[0, lanternY, 0]} castShadow>
        <boxGeometry args={[1.3, 0.6, 1.3]} />
        <meshStandardMaterial
          color="#eafcff"
          emissive={config.color}
          emissiveIntensity={2.2}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh position={[0, lanternY, 0]}>
        <boxGeometry args={[1.34, 0.64, 1.34]} />
        <meshStandardMaterial color="#3b4664" wireframe />
      </mesh>

      <mesh position={[0, lanternY + 0.5, 0]} castShadow>
        <coneGeometry args={[1.0, 0.6, 4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, lanternY + 0.95, 0]}>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2.5} />
      </mesh>

      {/* The lamp room previously just sat there lit — a real lighthouse
          beacon sweeps. Reuses the tower's rotating beacon bar, sized to
          clear the lantern room's glass walls. Different speed and phase
          from the tower's beacon so the two don't turn in lockstep — two
          buildings visibly sharing one rotation read as a bug, not two
          independent ambient details. */}
      <group position={[0, lanternY, 0]}>
        <RotatingBeacon color="#eafcff" speed={1.35} phase={Math.PI * 0.6} />
      </group>
    </>
  )
}

// How close the car needs to be for a building's own lights to sit at
// full brightness, and how far out they've fully dimmed back down. Used
// to deliberately mirror the name label's fade range so the two read as
// one coordinated "it notices you" moment — now intentionally decoupled:
// the label's own range widened to prioritize staying legible from much
// farther away (see LABEL_FADE_START/END above), but the lights
// brightening only this close is still the right "you've actually arrived"
// signal on its own.
const GLOW_NEAR = 4
const GLOW_FAR = 9
const GLOW_DIM = 0.35
const GLOW_DAMP = 3

// Dims every emissive accent (window strips, belts, signboards, the
// lantern room, beacon bars) to a fraction of its usual brightness by
// default, then eases back up to full as the car approaches — walked via
// a plain scene traversal rather than plumbing a ref through every
// individual light-bearing mesh in every building variant above. Each
// material's own starting emissiveIntensity is read once and cached, so
// this works uniformly regardless of which kind of building it's on.
function useApproachGlow(position: [number, number, number]) {
  const groupRef = useRef<Group>(null)
  const initialized = useRef(false)
  const factor = useRef(GLOW_DIM)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return

    if (!initialized.current) {
      group.traverse((obj) => {
        const mesh = obj as Mesh
        const material = mesh.material as MeshStandardMaterial | undefined
        if (material?.emissiveIntensity) {
          material.userData.baseEmissive = material.emissiveIntensity
        }
      })
      initialized.current = true
    }

    const dx = carState.position.x - position[0]
    const dz = carState.position.z - position[2]
    const dist = Math.hypot(dx, dz)
    const t = MathUtils.clamp((dist - GLOW_NEAR) / (GLOW_FAR - GLOW_NEAR), 0, 1)
    const target = MathUtils.lerp(1, GLOW_DIM, t)
    factor.current = MathUtils.damp(factor.current, target, GLOW_DAMP, delta)

    group.traverse((obj) => {
      const mesh = obj as Mesh
      const material = mesh.material as MeshStandardMaterial | undefined
      const base = material?.userData.baseEmissive
      if (material && base !== undefined) {
        material.emissiveIntensity = base * factor.current
      }
    })
  })

  return groupRef
}

// A thin glowing ring at each building's base, echoing the plaza's own
// pedestal ring — the same "landing pad" language repeated at every stop
// instead of just the center, so the ground itself ties the whole loop
// together rather than only the road surface.
function LandingPad({ color, radius }: { color: string; radius: number }) {
  const ref = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const material = ref.current?.material as MeshStandardMaterial | undefined
    if (material) {
      material.emissiveIntensity = 0.55 + Math.sin(clock.elapsedTime * 1.4) * 0.2
    }
  })

  return (
    <mesh ref={ref} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius, radius + 0.12, 32]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.55}
        transparent
        opacity={0.85}
        depthWrite={false}
      />
    </mesh>
  )
}

export function Building({ config }: { config: BuildingConfig }) {
  const [x, , z] = config.position
  const glowRef = useApproachGlow(config.position)
  // Every building's lit face (window strips, signboards, lantern rooms —
  // all authored on the local +Z side) used to sit at world-Z-forward
  // regardless of where the building actually stood on the ring, so
  // whichever ones didn't happen to face the road showed only their plain
  // back/side walls to a passing car. Facing local +Z toward the origin
  // instead means the lit side always faces the plaza/road, which is
  // where the car actually drives past from.
  const facing = Math.atan2(-x, -z)
  return (
    <group position={[x, 0, z]} rotation={[0, facing, 0]}>
      <LandingPad color={config.color} radius={config.collisionRadius + 0.4} />
      <group ref={glowRef}>
        {config.kind === 'house' && <HouseBuilding config={config} />}
        {config.kind === 'workshop' && <WorkshopBuilding config={config} />}
        {config.kind === 'pavilion' && <Pavilion config={config} />}
        {config.kind === 'tower' && <Tower config={config} />}
        {config.kind === 'lighthouse' && <Lighthouse config={config} />}
      </group>
      <BuildingNameLabel config={config} />
    </group>
  )
}
