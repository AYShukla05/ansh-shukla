import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { Mesh, MeshStandardMaterial } from 'three'
import { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { carState } from './carState'
import { autopilotInput } from './autopilot'
import { useGameStore } from '../../store/useGameStore'
import { buildings } from './buildings/buildingLayout'
import { SPRAY_HIGHLIGHT, SPRAY_ORANGE, SPRAY_YELLOW, SPRAY_CYAN, SPRAY_SKY, SPRAY_GOLD } from './decals/graffitiTexture'
import { LiveryArtDecal } from './decals/LiveryArtDecal'
import { applyGarageWallCollision } from './buildings/garageShutter'

// 9 -> 12 -> 14 -> now 21, by direct request: this is meant to feel like a
// racing game's top end, not a speed-limited street — building up to a
// real top speed on the straights, needing an actual brake into corners
// rather than carrying full speed through them. Turn rate/turning radius
// (TURN_FALLOFF, BASE_TURN_RATE below) are intentionally untouched, so
// that braking-into-corners tradeoff is real, not just cosmetic. Higher
// values tried during tuning made the car harder to place precisely on
// touch input, and — since autopilot's own cruise speed is derived
// directly from this (0.25x, in AutoPilotController.tsx) — ate into the
// road network's turn-radius margin enough to make auto-drive circle its
// target instead of arriving.
export const MAX_SPEED = 21
const MAX_REVERSE_SPEED = 4
// Joystick's full-deflection throttle caps below keyboard's, so touch top
// speed reads as a notch under desktop's rather than identical.
const JOYSTICK_MAX_SPEED = 16
// "Maximum acceleration," by direct request — reaches MAX_SPEED from a
// standstill in ~0.3s instead of ~1.75s. Deliberately not literally
// instantaneous (which would read as a teleport/snap rather than an
// accelerating car), but close enough to feel like flooring it.
const ACCEL = 100
const BRAKE = 18
const FRICTION = 6
const BASE_TURN_RATE = 2.6
const TURN_FALLOFF = 0.65 // fraction turn rate drops by at max speed
// Grown alongside buildingLayout.ts's 1.6x spacing pass (buildings now sit
// at radius ~15.3) so the push-back boundary still clears every building's
// outer collision edge with the same kind of margin the old 13 gave the
// old ~9.5 radius layout.
//
// Raised again from 19 to 22, by direct request, specifically so the car
// can get behind the Garage: that building's depth (GARAGE_DEPTH, ~7.7 —
// far deeper than any other building's footprint) puts its back wall's
// outer face at ~19.94 from the origin, just past the old boundary — the
// one spot on the island a car could never quite reach. 22 clears that
// with a real ~2-unit margin instead of grazing it. Pushing this out
// shifts the chase camera's own worst-case reach out too (see
// DistantSkyline.tsx's SKYLINE_RADIUS, raised from 48 to 54 alongside this
// change to keep the fog fully engaging before the skyline — the
// "unfogged, looming skyline" bug that pairing guards against).
export const ISLAND_RADIUS = 22

// Holding drift while turning at real speed doesn't change the physics
// model much (still no lateral slip) — it snaps the turn rate up and
// scrubs a little speed, which is enough to read as "kicking the tail
// out" once it's paired with the wider, denser tire marks and rear
// smoke puffs that react to the same flag.
const DRIFT_TURN_BOOST = 1.7
const DRIFT_SPEED_SCRUB = 0.988
const DRIFT_MIN_SPEED = 2.5

const forwardVec = new THREE.Vector3()
const centerVec = new THREE.Vector3()

// Glossy clearcoat finish shared by every body panel (chassis, hood, nose
// and tail bumpers, tail deck) — one bold color rather than the old
// two-tone chassis/cabin split, so the paint itself (not a second color)
// is what's doing the "premium" work. Low-to-mid metalness + low roughness
// + a clearcoat layer reads as clean automotive lacquer (catches the
// scene's neon point lights and the Environment/Lightformer reflections,
// see Experience.tsx) without tipping into mirror-chrome or metallic-flake.
// flatShading is explicitly off (unlike the rest of this low-poly world's
// buildings) — smooth per-vertex normals are what actually let a highlight
// roll continuously across a curved RoundedBox panel below; flat shading
// forces a hard per-face facet on every panel regardless of how rounded its
// geometry is, which is what kept reading as "blocky" through two earlier
// passes at this even after the panels themselves stopped being flat steps.
// Color is a deliberate one-off, by direct request — every existing themed
// color on offer (the building palette, the world's own teal accent) was
// turned down in favor of something that reads as this car's own identity
// rather than a section's. Deep indigo/violet: dark and glossy enough to
// let the neon livery stripes below actually pop against it (a bright body
// would fight them for contrast), while still sitting in the same cool
// blue/violet family the rest of the world's palette lives in rather than
// clashing with it.
const CAR_BODY_COLOR = '#2e1065'
const CAR_BODY_MATERIAL = {
  color: CAR_BODY_COLOR,
  flatShading: false,
  metalness: 0.4,
  roughness: 0.2,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.4,
} as const

// By direct request the car's art moved off the graffiti system entirely —
// the reference photos it's now styled on use flat, sharp-edged racing
// livery rather than the building walls' hand-sprayed, feathered/noisy
// look, and no amount of tuning the graffiti canvas renderer gets there;
// it's built to look painted-on-with-a-can, not vinyl-wrapped. A first pass
// at that (straight nose-to-tail stripes) read as "bland" by direct
// feedback — real character came from swapping lines for actual shapes (see
// LiveryArtDecal.tsx's flame/bolt graphics below), not from any amount of
// stripe rearranging. Colors still pull from the existing shared SPRAY_*
// palette (the same constants the building graffiti draws from) — only the
// one-off body color above departs from "reuse an existing value". Two
// separate color families keep the two motifs visually distinct: bolts are
// yellow (the actual color lightning reads as everywhere from hazard signs
// to Pikachu — magenta, the first pass's color, isn't associated with
// lightning at all, by direct feedback), flames get an orange-yellow-white
// fire gradient. Both share the same dark-indigo outline treatment (see
// FLAME_OUTLINE_COLOR) for a consistent "cap outline" look across the
// livery rather than each motif inventing its own.
const BOLT_COLOR = SPRAY_YELLOW
const BOLT_OUTLINE_COLOR = CAR_BODY_COLOR
// A real bolt photographs as a blinding white core burning through a gold
// ring before fading into the dark of the sky around it — a flat single
// color (a first pass's approach) has none of that falloff. BOLT_DEEP_COLOR
// reuses the body's own deep indigo (same "reads as a moody, already-dark
// value rather than a new one" reasoning as FLAME_OUTLINE_COLOR below) as
// the outer edge the gradient fades down to; BOLT_MID_COLOR (SPRAY_GOLD) is
// the ring between that edge and BOLT_COLOR's yellow; BOLT_HIGHLIGHT_COLOR
// is the white-hot core both the color gradient's center and the glow
// pass's core vein use.
const BOLT_DEEP_COLOR = CAR_BODY_COLOR
const BOLT_MID_COLOR = SPRAY_GOLD
const BOLT_HIGHLIGHT_COLOR = SPRAY_HIGHLIGHT
// A real photographed flame job's gradient runs dark-to-bright over several
// stops, not a flat color or a 2-stop blend — by direct feedback against a
// reference photo. FLAME_DEEP_COLOR is that missing dark stop: the same red
// the taillights already use (#ef4444, literal a few dozen lines down in
// this file) rather than a new value, reused here as the shadowed base each
// hot tongue eases up from before reaching orange, then yellow, then white.
const FLAME_DEEP_COLOR = '#ef4444'
const FLAME_BASE_COLOR = SPRAY_ORANGE
// A flame-specific warm amber/gold rather than reusing SPRAY_YELLOW — that
// constant is a very bright, saturated hazard-sign yellow, and even pushed
// to a late gradient stop (see stampFlameTongue) it was still bright enough
// to visually dominate over the orange, the opposite of a reference flame
// job where orange is the dominant color and yellow is a narrow highlight
// near the tip, not a second wide band of its own.
const FLAME_MID_COLOR = '#ffa726'
// A flame-specific warm hot-white rather than reusing SPRAY_HIGHLIGHT — that
// constant is a pale CYAN-tinted white (#eafcff, used elsewhere for the
// bolt's core and the buildings' graffiti), and against a reference flame
// photo that cool cast was tinting every tip (both hot and cool tongues
// converge to this same tip color, see FLAME_TONGUES) away from a real
// fire's warm white-hot toward something closer to arc-welder blue-white.
const FLAME_TIP_COLOR = '#fff3d1'
// A couple of tongues in every flame job run cool instead of hot — sky
// blue fading to cyan — echoing the mixed hot/cool licks real flame-job
// reference photos have, and reusing SPRAY_SKY/SPRAY_CYAN (the world's own
// signature neon tones) rather than adding a new blue. Their own dark stop
// reuses the body's own deep indigo (CAR_BODY_COLOR) — already dark and
// already blue-family, so it doubles as a moody "shadowed" cool base
// without introducing yet another one-off value.
const FLAME_COOL_DEEP_COLOR = CAR_BODY_COLOR
const FLAME_COOL_BASE_COLOR = SPRAY_SKY
const FLAME_COOL_TIP_COLOR = SPRAY_CYAN
// The body's own deep indigo, reused as the flame's outline — a white
// outline on top of orange/yellow fire has almost no contrast, but the
// near-black-in-effect body color reads as a crisp, deliberate cap outline
// (the same role a real flame job's black pinstripe outline plays) while
// still being an existing value rather than a new one.
const FLAME_OUTLINE_COLOR = CAR_BODY_COLOR

// Where the two flame decals mount, one per flank. Both use the identical
// texture (see LiveryArtDecal.tsx's drawFlameJobColor/drawFlameJobGlow)
// drawn leaning toward +X as it rises — the right flank's rotation.y=+90
// maps that lean to world -Z
// (toward the tail) on its own, which is the "swept back" look we want, but
// the left flank's rotation.y=-90 would map the same unflipped lean to
// world +Z (toward the nose) instead — backward from the right side. `flip`
// on the left instance corrects that so both flanks sweep the same
// physical direction (front, big, tapering toward the tail).
const FLAME_PLACEMENTS = [
  { x: 0.515, rotY: Math.PI / 2, flip: false },
  { x: -0.515, rotY: -Math.PI / 2, flip: true },
] as const

// A second flame decal per wheel arch, flush-mounted on each fender flare's
// own OUTWARD-facing side (not its top face — that's TOP_BOLT_PLACEMENTS'
// job below) — by direct request, echoing the reference photo where the
// flames visibly climb up and wrap over the wheel arch rather than stopping
// at the chassis's own thin flank strip. Sized taller than the fender box's
// own real height (front is only 0.08, rear 0.1) the same way
// TOP_BOLT_PLACEMENTS already mounts a 0.4-tall bolt on that same 0.08-tall
// fender top without being bounded to it — flush-mount here means "anchored
// at the panel's position," not "cropped to the panel's own footprint."
// Height spans from just below the chassis flame's own top (0.27) up past
// the wheel's own top edge (WHEEL_LOCAL_Y + WHEEL_RADIUS = 0.46), so the two
// decals read as one continuous sweep climbing the wheel arch instead of a
// gap between them. Same rotY/flip convention as FLAME_PLACEMENTS (same
// kind of outward-facing side panel).
const FENDER_FLAME_PLACEMENTS = [
  { x: 0.5, y: 0.3, z: 0.55, width: 0.5, height: 0.4, rotY: Math.PI / 2, flip: false }, // front-right
  { x: -0.5, y: 0.3, z: 0.55, width: 0.5, height: 0.4, rotY: -Math.PI / 2, flip: true }, // front-left
  { x: 0.5, y: 0.32, z: -0.85, width: 0.36, height: 0.34, rotY: Math.PI / 2, flip: false }, // rear-right
  { x: -0.5, y: 0.32, z: -0.85, width: 0.36, height: 0.34, rotY: -Math.PI / 2, flip: true }, // rear-left
] as const

// Small bolt accents on top of all four fender flares plus the rear deck —
// by direct feedback the car "seems bland from top side": the flame licks
// face outward off the flanks, so they're nearly edge-on and barely visible
// from the elevated chase-cam/top-down angles that's most of how this car
// is actually seen, and the hood bolt was the only thing on any
// upward-facing surface. These fill that in without needing a flip (a
// symmetric zigzag has no "which way does it lean" question the way the
// flame does) — rotation is a flat -PI/2 (face up) for the four fender caps
// since none of those panels are tilted, and the rear-deck one reuses the
// same "-PI/2 + the panel's own tilt" flush-mount as the hood bolt.
const TOP_BOLT_PLACEMENTS = [
  { x: 0.42, y: 0.345, z: 0.55, rotation: [-Math.PI / 2, 0, 0] as [number, number, number], width: 0.13, height: 0.4 }, // front-right fender
  { x: -0.42, y: 0.345, z: 0.55, rotation: [-Math.PI / 2, 0, 0] as [number, number, number], width: 0.13, height: 0.4 }, // front-left fender
  { x: 0.42, y: 0.375, z: -0.85, rotation: [-Math.PI / 2, 0, 0] as [number, number, number], width: 0.13, height: 0.25 }, // rear-right fender
  { x: -0.42, y: 0.375, z: -0.85, rotation: [-Math.PI / 2, 0, 0] as [number, number, number], width: 0.13, height: 0.25 }, // rear-left fender
] as const

const PUFF_COUNT = 3
const PUFF_RISE = 0.55
const PUFF_CYCLE = 0.7
const REAR_WHEEL_X = 0.56
const REAR_WHEEL_Z = -0.66

// Wheel geometry, shared between the wheel meshes below and the ride-height
// math right above the car group's own position.set (CAR_RIDE_HEIGHT).
// WHEEL_LOCAL_Y is each wheel's center height in the car group's own local
// space; WHEEL_RADIUS is the tire's radius. The wheel's bottom edge — the
// actual contact patch — sits at WHEEL_LOCAL_Y - WHEEL_RADIUS in that local
// space, so it's this pair (not just the group's world Y) that determines
// whether the tires actually touch the ground plane at y=0.
const WHEEL_LOCAL_Y = 0.22
const WHEEL_RADIUS = 0.24
const WHEEL_WIDTH = 0.18
const RIM_RADIUS = 0.15
const SPOKE_COUNT = 5
const RIM_COLOR = '#8b93ad'
const SPOKE_COLOR = '#c7ccdd'

// The car group's fixed ride height. Previously a leftover 0.32 from an
// earlier pass of this redesign that no longer matched the wheels' own
// local geometry — it left the wheel's contact patch (WHEEL_LOCAL_Y -
// WHEEL_RADIUS below the group origin) floating ~0.3 units above the y=0
// ground plane, invisible from the default chase cam's angle but obvious
// once the camera dips low enough to see under the car. This is the exact
// offset that puts the tires' bottom edge back on y=0.
const CAR_RIDE_HEIGHT = WHEEL_RADIUS - WHEEL_LOCAL_Y

const wheelPositions: [number, number][] = [
  [0.56, 0.66],
  [-0.56, 0.66],
  [0.56, -0.66],
  [-0.56, -0.66],
]

// A plain cylinder reads as dragging rather than rolling once the car is
// actually sitting on the ground and moving — nothing on it changes as it
// spins. A lighter rim plus radiating spokes (both a metalness/roughness
// step up from the tire itself, so they read as a distinct part even when
// stationary) gives the eye something asymmetric to track frame to frame,
// which is what actually sells "rotating" instead of "sliding".
function Wheel({ spinRef }: { spinRef: (el: THREE.Group | null) => void }) {
  return (
    <group ref={spinRef}>
      <mesh castShadow>
        <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 14]} />
        <meshStandardMaterial color="#12141c" flatShading />
      </mesh>
      <mesh castShadow>
        <cylinderGeometry args={[RIM_RADIUS, RIM_RADIUS, WHEEL_WIDTH + 0.01, 14]} />
        <meshStandardMaterial color={RIM_COLOR} metalness={0.6} roughness={0.35} />
      </mesh>
      {Array.from({ length: SPOKE_COUNT }).map((_, i) => (
        <group key={i} rotation={[0, (i / SPOKE_COUNT) * Math.PI * 2, 0]}>
          <mesh position={[RIM_RADIUS * 0.55, 0, 0]} castShadow>
            <boxGeometry args={[RIM_RADIUS * 1.1, WHEEL_WIDTH + 0.005, 0.035]} />
            <meshStandardMaterial color={SPOKE_COLOR} metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// Puffs at each rear wheel, only actually animating while carState.drifting
// is true — reusing the same reused-pool idea as the chimney smoke rather
// than spawning real particles for something this small.
function DriftSmoke({ side }: { side: 1 | -1 }) {
  const puffRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    for (let i = 0; i < PUFF_COUNT; i++) {
      const mesh = puffRefs.current[i]
      if (!mesh) continue
      const material = mesh.material as MeshStandardMaterial
      if (!carState.drifting) {
        material.opacity = 0
        continue
      }
      const phase = ((clock.elapsedTime + (i * PUFF_CYCLE) / PUFF_COUNT) % PUFF_CYCLE) / PUFF_CYCLE
      mesh.position.y = 0.05 + phase * PUFF_RISE
      mesh.position.x = side * (0.1 + phase * 0.25)
      mesh.scale.setScalar(0.08 + phase * 0.22)
      material.opacity = phase < 0.2 ? (phase / 0.2) * 0.4 : (1 - phase) * 0.45
    }
  })

  return (
    <group position={[side * REAR_WHEEL_X, 0.05, REAR_WHEEL_Z]}>
      {Array.from({ length: PUFF_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[1, 6, 6]} />
          <meshStandardMaterial color="#aab0c8" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

const _joyCamDir = new THREE.Vector3()
let _joyActivePrev = false

export function Car() {
  const { camera } = useThree()
  const group = useRef<THREE.Group>(null)
  const wheelSpinRefs = useRef<(THREE.Group | null)[]>([])
  const [, getKeys] = useKeyboardControls<Controls>()
  const controlsEnabled = useGameStore((s) => s.controlsEnabled)

  useFrame((_, rawDelta) => {
    if (!group.current) return
    const delta = Math.min(rawDelta, 1 / 30)
    const keys = getKeys()
    const kbThrottle = keys.forward ? 1 : keys.back ? -1 : 0
    const apThrottle = autopilotInput.forward ? 1 : autopilotInput.back ? -1 : 0
    const kbSteer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0)
    const apSteer = (autopilotInput.left ? 1 : 0) - (autopilotInput.right ? 1 : 0)
    const hasTouch = touchInput.active && Math.hypot(touchInput.throttle, touchInput.steer) > 0.08
    const driftKey = keys.drift || touchInput.drift

    if (!controlsEnabled) {
      carState.lockChaseYaw = false
      carState.speed = THREE.MathUtils.damp(carState.speed, 0, FRICTION, delta)
      carState.drifting = false
      _joyActivePrev = false
    } else if (hasTouch && kbThrottle === 0 && kbSteer === 0 && apThrottle === 0 && apSteer === 0) {
      // Intuitive 360° screen-relative arcade drive for touch joystick:
      // push top-right -> car smoothly faces & glides straight top-right (zero donuts/spinning!).
      if (!_joyActivePrev) {
        camera.getWorldDirection(_joyCamDir)
        if (Math.hypot(_joyCamDir.x, _joyCamDir.z) > 1e-4) {
          carState.moveRefYaw = Math.atan2(_joyCamDir.x, _joyCamDir.z)
        }
        _joyActivePrev = true
      }
      const rawF = touchInput.throttle
      const rawR = -touchInput.steer
      const mag = Math.min(1, Math.hypot(rawF, rawR))
      const nf = rawF / Math.max(1e-4, Math.hypot(rawF, rawR))
      const nr = rawR / Math.max(1e-4, Math.hypot(rawF, rawR))

      const refYaw = carState.moveRefYaw
      const camFwdX = Math.sin(refYaw)
      const camFwdZ = Math.cos(refYaw)
      const camRightX = -Math.cos(refYaw)
      const camRightZ = Math.sin(refYaw)
      const wishX = camFwdX * nf + camRightX * nr
      const wishZ = camFwdZ * nf + camRightZ * nr

      const desiredYaw = Math.atan2(wishX, wishZ)
      let diff = desiredYaw - carState.yaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      const turnRate = 7.2
      carState.yaw += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * delta)

      const cosDiff = Math.cos(diff)
      const align = cosDiff > 0 ? 0.55 + 0.45 * cosDiff : Math.max(0.18, 0.55 * (1 + cosDiff))
      const targetSpeed = JOYSTICK_MAX_SPEED * mag * align
      carState.speed =
        carState.speed < targetSpeed
          ? Math.min(targetSpeed, carState.speed + ACCEL * delta)
          : Math.max(targetSpeed, carState.speed - BRAKE * delta)

      carState.drifting = false
      carState.lockChaseYaw = Math.abs(rawR) > 0.14 || rawF < 0.25
    } else {
      _joyActivePrev = false
      carState.lockChaseYaw = false
      const throttle = THREE.MathUtils.clamp(kbThrottle + apThrottle, -1, 1)
      const steer = THREE.MathUtils.clamp(kbSteer + apSteer, -1, 1)

      if (throttle > 0.02 || throttle < -0.02) {
        const targetSpeed = throttle >= 0 ? MAX_SPEED * throttle : -MAX_REVERSE_SPEED * -throttle
        carState.speed =
          carState.speed < targetSpeed
            ? Math.min(targetSpeed, carState.speed + ACCEL * delta)
            : Math.max(targetSpeed, carState.speed - BRAKE * delta)
      } else {
        carState.speed = THREE.MathUtils.damp(carState.speed, 0, FRICTION, delta)
      }

      const steering = Math.abs(steer) > 0.15
      carState.drifting = driftKey && steering && Math.abs(carState.speed) > DRIFT_MIN_SPEED

      if (Math.abs(carState.speed) > 0.05) {
        const speedFactor = THREE.MathUtils.clamp(Math.abs(carState.speed) / MAX_SPEED, 0, 1)
        let turnRate = BASE_TURN_RATE * (1 - speedFactor * TURN_FALLOFF)
        if (carState.drifting) turnRate *= DRIFT_TURN_BOOST
        carState.yaw += steer * turnRate * delta * Math.sign(carState.speed)
      }

      if (carState.drifting) carState.speed *= DRIFT_SPEED_SCRUB
    }

    forwardVec.set(Math.sin(carState.yaw), 0, Math.cos(carState.yaw))
    carState.position.addScaledVector(forwardVec, carState.speed * delta)

    // Gentle push-back at the island edge instead of a hard wall.
    const distFromCenter = Math.hypot(carState.position.x, carState.position.z)
    if (distFromCenter > ISLAND_RADIUS) {
      centerVec.set(-carState.position.x, 0, -carState.position.z).normalize()
      const overshoot = distFromCenter - ISLAND_RADIUS
      carState.position.addScaledVector(centerVec, overshoot * 3 * delta)
      carState.speed *= 0.98
    }

    // Solid (not soft) collision with buildings — without this the car can
    // drive straight into the mesh, leaving the camera pressed against a
    // flat wall with no context for what it's even looking at. The Garage
    // is excluded here: this generic circle treats the whole building as
    // solid out to collisionRadius, which is correct for the other 5 (the
    // car should never get closer than that to their centers) but wrong
    // for the Garage now that it's a hollow, walk-in-able box — the car is
    // SUPPOSED to get well inside collisionRadius of its center once it's
    // parked or driving around inside. applyGarageWallCollision() below
    // already does the Garage's own (interior-aware) collision instead.
    for (const building of buildings) {
      if (building.id === 'garage') continue
      const dx = carState.position.x - building.position[0]
      const dz = carState.position.z - building.position[2]
      const dist = Math.hypot(dx, dz)
      if (dist > 0.0001 && dist < building.collisionRadius) {
        const push = building.collisionRadius - dist
        carState.position.x += (dx / dist) * push
        carState.position.z += (dz / dist) * push
        carState.speed *= 0.8
      }
    }

    // Keeps the car inside the Garage's three solid walls, and additionally
    // blocks the shutter opening while it's still closed/lifting — see
    // garageShutter.ts for why this is a spatial clamp rather than a
    // controlsEnabled gate.
    applyGarageWallCollision()

    group.current.position.set(carState.position.x, CAR_RIDE_HEIGHT, carState.position.z)
    group.current.rotation.y = carState.yaw

    // Rolling, not sliding: each wheel group's local Y axis is its own axle
    // (see the [0, 0, Math.PI/2] "lay flat" rotation on the wheel below,
    // which only reorients that axle into the car's X direction — the spin
    // itself stays a plain rotation about the wheel's own unrotated Y).
    // Angle covered = arc length / radius, so a full WHEEL_RADIUS
    // circumference rotates exactly one turn per that much ground distance,
    // keeping the spin rate visually tied to actual speed rather than an
    // arbitrary constant.
    const wheelSpin = (carState.speed * delta) / WHEEL_RADIUS
    for (const wheel of wheelSpinRefs.current) {
      if (wheel) wheel.rotation.y -= wheelSpin
    }
  })

  return (
    <group ref={group}>
      {/* Travels with the car rather than sitting fixed at the origin, so
          whichever building the player is actually driving toward gets a
          bit of fill light even out at the far edge of the island, past
          the reach of the fixed accent lights back near the plaza.
          Deliberately NOT positioned close overhead (was y=2.4) — three.js
          has no way to exclude one specific object from one specific
          light's effect while every other light still reaches it (light
          visibility is filtered once per frame against the camera, not
          per-object), so the only lever against "this light's own
          reflection shows up on the car's glossy clearcoat" without
          touching that material's roughness is the light itself: pushed
          well above the car (y=7) so the car directly underneath — much
          closer to the light than any building is — takes the brunt of the
          reflection hit, not the fill purpose. Intensity kept modest (was 9
          at the old close position, briefly tried 15 to fully compensate
          for the height change, but that read as its own too-bright source
          again) rather than fully offsetting the height increase — nearby
          buildings end up a little dimmer than before, a real trade-off,
          but the point of this light was always a subtle assist, not a
          spotlight. */}
      <pointLight position={[0, 7, 0]} intensity={8} color="#eafcff" distance={16} decay={2} />
      <DriftSmoke side={1} />
      <DriftSmoke side={-1} />

      {/* Chassis — the mid-body slab every other panel steps down/up from.
          Centered slightly toward the rear (z=-0.04) since the nose tapers
          forward past it while the tail deck sits flush behind it. Every
          panel below is scaled ~0.875x lengthwise from the first pass of
          this redesign — that pass's silhouette read right but ran the
          car's overall length past the original stacked-box car's 2.2,
          which is what the garage doorway clearance (garageShutter.ts's
          CAR_CLEARANCE) was sized against. This keeps the same taper/step
          shape, just compressed back inside that original footprint. */}
      <RoundedBox castShadow args={[1, 0.26, 1.31]} radius={0.06} smoothness={2} position={[0, 0.14, -0.04]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Hood — a single tilted panel (not a stack of flat steps) running
          from the chassis's front-top edge down to the nose cap, so the
          slope itself reads as one continuous ramp from any angle instead
          of a staircase. Narrowed (was 0.82) per direct reference to GT3-
          style race cars — a visibly narrow central hood flanked by the
          fender flares below reads much closer to that reference than a
          hood that spans almost the full chassis width did. Also where the
          one graffiti accent decal sits. RoundedBox (not boxGeometry) plus
          CAR_BODY_MATERIAL's flatShading:false, here and on every other
          body panel below, is what actually softens the car's edges —
          tilting flat panels into ramps got the gross silhouette right but
          every panel was still a hard-faceted box underneath. */}
      <RoundedBox castShadow args={[0.62, 0.1, 0.46]} radius={0.035} smoothness={2} position={[0, 0.134, 0.78]} rotation={[0.42, 0, 0]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Nose cap — small, low, and narrower still, housing the headlights
          and capping the ramp's front edge. */}
      <RoundedBox castShadow args={[0.46, 0.09, 0.1]} radius={0.03} smoothness={2} position={[0, 0.075, 1.03]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Front fender flares — flank the narrow hood at the chassis's full
          width, sitting a touch above the chassis's own top surface. This
          is the "raised humps either side of a lower central hood" read
          the reference photos have and the plain flat-topped chassis
          didn't; the hood's own narrowing above is what makes room for
          them to actually show. */}
      {[0.42, -0.42].map((x) => (
        <RoundedBox key={x} castShadow args={[0.16, 0.08, 0.55]} radius={0.03} smoothness={2} position={[x, 0.3, 0.55]}>
          <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
        </RoundedBox>
      ))}

      {/* Tail deck — taller and full-width, tapering the opposite way from
          the nose so the silhouette reads front-vs-back on its own, without
          relying on the lights alone. */}
      <RoundedBox castShadow args={[0.94, 0.24, 0.44]} radius={0.06} smoothness={2} position={[0, 0.15, -0.83]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Rear fender flares — the tail deck's own haunches, bulging out
          past its already-full-width sides (per the reference cars' wide
          rear stance) while staying inside the wheels' own outer edge so
          the car's total footprint doesn't grow. */}
      {[0.42, -0.42].map((x) => (
        <RoundedBox key={x} castShadow args={[0.16, 0.1, 0.35]} radius={0.035} smoothness={2} position={[x, 0.32, -0.85]}>
          <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
        </RoundedBox>
      ))}

      {/* Tail bumper — flat and full-width, deliberately blockier than the
          nose bumper (see Tail deck above) rather than a matching taper. */}
      <RoundedBox castShadow args={[1, 0.1, 0.12]} radius={0.035} smoothness={2} position={[0, 0.06, -1.02]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Cabin/greenhouse — shortened and pulled forward (z=-0.05) from the
          first pass of this redesign, which ran it all the way back to the
          tail deck and left the car reading as a flat-roofed box from
          behind (see the fastback taper below, which now fills that space
          instead). Slightly lower and narrower than the first pass too, per
          the reference cars' low, tight-greenhouse cabin sitting between
          much wider fenders. Its 0.52 roof height is still well under the
          old design's roof-arrow apex (0.80). Rounded and smooth-shaded like
          the body panels, even though its own material/color differ. */}
      <RoundedBox castShadow args={[0.72, 0.24, 0.5]} radius={0.05} smoothness={2} position={[0, 0.4, -0.05]}>
        <meshStandardMaterial color="#101726" flatShading={false} metalness={0.4} roughness={0.4} />
      </RoundedBox>

      {/* Windshield, raked back from the cabin's front edge down toward the
          hood — glassier than the body (higher metalness, lower roughness) */}
      <mesh position={[0, 0.35, 0.17]} rotation={[-0.55, 0, 0]}>
        <boxGeometry args={[0.68, 0.22, 0.05]} />
        <meshStandardMaterial color="#0a1a2b" flatShading metalness={0.8} roughness={0.1} />
      </mesh>

      {/* Rear deck — the same single-tilted-panel treatment as the hood,
          mirrored: one continuous ramp from the cabin's back-top edge down
          to the tail deck, instead of the flat stacked "rear deck box + a
          separate raked window" pairing the previous pass used (which still
          read as two flat steps, not a slope). This is what actually shows
          up as a sloped "fastback" roofline from a chase/rear view, where
          the front hood ramp alone doesn't. */}
      <RoundedBox castShadow args={[0.7, 0.1, 0.46]} radius={0.035} smoothness={2} position={[0, 0.353, -0.438]} rotation={[-0.56, 0, 0]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Spoiler — by direct reference to GT3-style race cars, a real wing:
          two tall struts lifting a wide blade well clear of the tail deck's
          own 0.27 roofline and above the 0.52 cabin roof, not a lip resting
          on the tail. Still kept well inside the tail bumper's own rear
          edge (z=-1.08, so no footprint growth) and well under the original
          stacked-box car's 0.80 height. */}
      {[0.32, -0.32].map((x) => (
        <RoundedBox key={x} castShadow args={[0.05, 0.28, 0.05]} radius={0.02} smoothness={2} position={[x, 0.41, -0.95]}>
          <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
        </RoundedBox>
      ))}
      <RoundedBox castShadow args={[0.85, 0.05, 0.15]} radius={0.02} smoothness={2} position={[0, 0.57, -0.95]}>
        <meshPhysicalMaterial {...CAR_BODY_MATERIAL} />
      </RoundedBox>

      {/* Hood bolt — a bold lightning-bolt graphic flush-mounted on the
          sloped hood, replacing the old straight spine stripe there. Same
          "lie flat against a tilted panel" mounting as the very first pass
          at hood art: rotation.x = -PI/2 + the hood ramp's own 0.42 tilt
          (converts the plane's default up-facing orientation into one
          flush against that tilted surface), position at the ramp's own
          top-surface midpoint with a small standoff. */}
      <LiveryArtDecal
        kind="bolt"
        deep={BOLT_DEEP_COLOR}
        primary={BOLT_COLOR}
        secondary={BOLT_MID_COLOR}
        highlight={BOLT_HIGHLIGHT_COLOR}
        outline={BOLT_OUTLINE_COLOR}
        position={[0, 0.19, 0.79]}
        rotation={[-Math.PI / 2 + 0.42, 0, 0]}
        width={0.52}
        height={0.44}
      />

      {/* Rear-deck bolt — the same flush-mount trick applied to the rear
          ramp's own -0.56 tilt, filling in what used to be bare paint back
          there once the straight spine was removed, and giving the car
          something on a rear-upward-facing surface too (visible from a
          chase-cam angle looking down at the tail). */}
      <LiveryArtDecal
        kind="bolt"
        deep={BOLT_DEEP_COLOR}
        primary={BOLT_COLOR}
        secondary={BOLT_MID_COLOR}
        highlight={BOLT_HIGHLIGHT_COLOR}
        outline={BOLT_OUTLINE_COLOR}
        position={[0, 0.41, -0.465]}
        rotation={[-Math.PI / 2 - 0.56, 0, 0]}
        width={0.6}
        height={0.36}
      />

      {/* Flame job — one per flank, a dense multi-tongue sweep (see
          LiveryArtDecal.tsx's drawFlameJobColor/drawFlameJobGlow). Bounded
          exactly to the chassis flank's own real panel (y in [0.01, 0.27],
          so height=0.26/center=0.14, zero overflow) rather than running
          past its top edge into open air the way an earlier pass did — by
          direct feedback, referencing the vector-art car photo, that the
          flames should read as painted onto the actual body surface and
          cut off cleanly at its real edges, not float above the car's own
          silhouette no matter how "big" they get. Width is held to 0.8
          (centered at z=0) to stay inside the gap between the wheels (front
          wheel starts at z=0.42, rear at z=-0.42) — the flame decal and a
          wheel occupy overlapping X depth (both sit around x=0.47-0.65), so
          letting it run into either wheel's own z-range would have the
          wheel mesh cutting through it; this keeps a real ~0.02 margin on
          each side rather than the mathematical max. Within those hard
          bounds, "big" comes from FLAME_TONGUES holding near-full size
          across the first several tongues instead of tapering immediately.
          See FLAME_PLACEMENTS for why the left side needs `flip` and the
          right doesn't. */}
      {FLAME_PLACEMENTS.map((f) => (
        <LiveryArtDecal
          key={f.x}
          kind="flame"
          deep={FLAME_DEEP_COLOR}
          primary={FLAME_BASE_COLOR}
          secondary={FLAME_MID_COLOR}
          highlight={FLAME_TIP_COLOR}
          coolDeep={FLAME_COOL_DEEP_COLOR}
          coolPrimary={FLAME_COOL_BASE_COLOR}
          coolTip={FLAME_COOL_TIP_COLOR}
          outline={FLAME_OUTLINE_COLOR}
          position={[f.x, 0.14, 0]}
          rotation={[0, f.rotY, 0]}
          width={0.8}
          height={0.26}
          flip={f.flip}
        />
      ))}

      {/* Fender-arch flame — see FENDER_FLAME_PLACEMENTS' own comment: the
          same flame job continuing up over each wheel arch, so the sweep
          reads as one continuous climb from the chassis flank up past the
          wheel's own top edge instead of stopping at a thin strip between
          the wheels. */}
      {FENDER_FLAME_PLACEMENTS.map((f) => (
        <LiveryArtDecal
          key={`fender-${f.x}-${f.z}`}
          kind="flame"
          deep={FLAME_DEEP_COLOR}
          primary={FLAME_BASE_COLOR}
          secondary={FLAME_MID_COLOR}
          highlight={FLAME_TIP_COLOR}
          coolDeep={FLAME_COOL_DEEP_COLOR}
          coolPrimary={FLAME_COOL_BASE_COLOR}
          coolTip={FLAME_COOL_TIP_COLOR}
          outline={FLAME_OUTLINE_COLOR}
          position={[f.x, f.y, f.z]}
          rotation={[0, f.rotY, 0]}
          width={f.width}
          height={f.height}
          flip={f.flip}
        />
      ))}

      {/* Top bolt accents — see TOP_BOLT_PLACEMENTS' own comment: fills in
          the fender-flare tops and the rear deck, the upward-facing
          surfaces a purely side-facing flame can't reach, so the car reads
          as more than "bare roof, bare deck, one bolt" from an elevated or
          top-down view. */}
      {TOP_BOLT_PLACEMENTS.map((b) => (
        <LiveryArtDecal
          key={`${b.x}-${b.z}`}
          kind="bolt"
          primary={BOLT_COLOR}
          outline={BOLT_OUTLINE_COLOR}
          position={[b.x, b.y, b.z]}
          rotation={b.rotation}
          width={b.width}
          height={b.height}
        />
      ))}

      {/* Wheels — the spin itself lives on the inner group (see Wheel and
          the wheelSpin update above); this outer group only positions each
          wheel and lays its axle flat along the car's X axis. */}
      {wheelPositions.map(([x, z], i) => (
        <group key={`${x}-${z}`} position={[x, WHEEL_LOCAL_Y, z]} rotation={[0, 0, Math.PI / 2]}>
          <Wheel
            spinRef={(el) => {
              wheelSpinRefs.current[i] = el
            }}
          />
        </group>
      ))}

      {/* Headlights — pale/white, set into the narrower nose cap and angled
          outward (rotated on Y) for the swept, sweeping-back light-cluster
          look the reference cars have rather than flat-on rectangles. One
          of two independent front/back cues (with the tail lights below)
          now that the body itself is asymmetric — the old roof-mounted
          triangle arrow that used to carry this alone has been removed. */}
      <mesh position={[0.16, 0.09, 1.065]} rotation={[0, 0.3, 0]}>
        <boxGeometry args={[0.12, 0.09, 0.04]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.16, 0.09, 1.065]} rotation={[0, -0.3, 0]}>
        <boxGeometry args={[0.12, 0.09, 0.04]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2} />
      </mesh>

      {/* Taillights — red, not this scene's usual cool blue/purple palette,
          on purpose: a convention every driver already has memorized, so it
          works from any angle — chase, orbit, or top-down — without relying
          on shape or viewing direction alone. Wider and bigger than the
          headlights, set into the full-width tail bumper, so the tail also
          reads as blockier by its lights, not just its silhouette. */}
      <mesh position={[0.34, 0.14, -1.06]}>
        <boxGeometry args={[0.18, 0.11, 0.04]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.34, 0.14, -1.06]}>
        <boxGeometry args={[0.18, 0.11, 0.04]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}
