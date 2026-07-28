import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Mesh, MeshStandardMaterial } from 'three'
import { Controls } from '../input/controls'
import { touchInput } from '../input/touchState'
import { carState } from './carState'
import { autopilotInput } from './autopilot'
import { useGameStore } from '../store/useGameStore'
import { buildings } from './buildings/buildingLayout'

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
const JOYSTICK_MAX_SPEED = 15
const JOYSTICK_THROTTLE_SCALE = JOYSTICK_MAX_SPEED / MAX_SPEED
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
// old ~9.5 radius layout. Kept under ~20 rather than scaled a full 1.6x
// itself (13*1.6=20.8) — see buildingLayout.ts's comment on why 1.6x
// spacing already spends most of the safe margin between the drivable
// edge and DistantSkyline.tsx's fog-safety budget; pushing this any
// further starts eating into that.
export const ISLAND_RADIUS = 19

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

const PUFF_COUNT = 3
const PUFF_RISE = 0.55
const PUFF_CYCLE = 0.7
const REAR_WHEEL_X = 0.56
const REAR_WHEEL_Z = -0.75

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

export function Car() {
  const group = useRef<THREE.Group>(null)
  const [, getKeys] = useKeyboardControls<Controls>()
  const controlsEnabled = useGameStore((s) => s.controlsEnabled)

  useFrame((_, rawDelta) => {
    if (!group.current) return
    const delta = Math.min(rawDelta, 1 / 30)
    const keys = getKeys()
    // Keyboard and autopilot are inherently boolean (a key is either down or
    // not), so they contribute a full ±1 same as before — only touch is
    // genuinely analog (see touchState.ts), scaled by how far the joystick
    // nub is actually dragged. Summing rather than picking one source is
    // harmless since realistically only one is ever active at a time; the
    // clamp just guards the (never expected) case of two at once.
    const kbThrottle = keys.forward ? 1 : keys.back ? -1 : 0
    const apThrottle = autopilotInput.forward ? 1 : autopilotInput.back ? -1 : 0
    const throttle = THREE.MathUtils.clamp(
      kbThrottle + touchInput.throttle * JOYSTICK_THROTTLE_SCALE + apThrottle,
      -1,
      1,
    )

    const kbSteer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0)
    const apSteer = (autopilotInput.left ? 1 : 0) - (autopilotInput.right ? 1 : 0)
    const steer = THREE.MathUtils.clamp(kbSteer + touchInput.steer + apSteer, -1, 1)

    const driftKey = keys.drift || touchInput.drift

    if (!controlsEnabled) {
      carState.speed = THREE.MathUtils.damp(carState.speed, 0, FRICTION, delta)
      carState.drifting = false
    } else {
      if (throttle > 0.02 || throttle < -0.02) {
        // Analog target: partial throttle plateaus at a proportionally
        // lower top speed, not just a slower climb to the same MAX_SPEED —
        // otherwise a gentle touch drag held long enough would still creep
        // all the way up to full speed, defeating the point of analog
        // control. Comparing against the target (rather than always
        // adding ACCEL and clamping) avoids an instant snap-down on the
        // frame the target drops below the current speed — e.g. easing off
        // a full-throttle drag to a light one decelerates at BRAKE's rate
        // like a real lift-off, not a teleport.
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
        // The nose direction (yaw) has to swing opposite ways for forward
        // vs. reverse to make the car's actual on-screen PATH curve the
        // same direction for the same key. Position updates by
        // forward*speed — when speed is negative, the car moves opposite
        // to where its nose points, so without this flip, holding "left"
        // while reversing sends the car curving right on screen (nose
        // swings left, car travels backward = away from where it's
        // pointing = drifts right). Confirmed by re-deriving both cases
        // against the chase camera's actual screen-space orientation.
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
    // flat wall with no context for what it's even looking at.
    for (const building of buildings) {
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

    group.current.position.set(carState.position.x, 0.32, carState.position.z)
    group.current.rotation.y = carState.yaw
  })

  return (
    <group ref={group}>
      {/* Travels with the car rather than sitting fixed at the origin, so
          whichever building the player is actually driving toward gets a
          bit of fill light even out at the far edge of the island, past
          the reach of the fixed accent lights back near the plaza. */}
      <pointLight position={[0, 2.4, 0]} intensity={9} color="#eafcff" distance={13} decay={2} />
      <DriftSmoke side={1} />
      <DriftSmoke side={-1} />

      {/* Chassis — glossy toy-model paint rather than flat matte, picking
          up the same baked environment sheen the ground uses so the car
          reads as a lit object in the world instead of a colored box. */}
      <mesh castShadow position={[0, 0.14, 0]}>
        <boxGeometry args={[1, 0.28, 2.2]} />
        <meshStandardMaterial color="#3b82f6" flatShading metalness={0.6} roughness={0.25} />
      </mesh>

      {/* Cabin */}
      <mesh castShadow position={[0, 0.41, -0.15]}>
        <boxGeometry args={[0.78, 0.26, 1.1]} />
        <meshStandardMaterial color="#22d3c8" flatShading metalness={0.6} roughness={0.25} />
      </mesh>

      {/* Roof arrow — a supplement to the red/white lights below (see
          Taillights), specifically for straight-down top-down framing:
          from directly above, both light pairs sit at nearly the same
          screen position and don't read as clearly as they do from a
          level chase/orbit angle. A 3-sided cone lying on its side, apex
          toward +z, silhouettes as an unambiguous triangle from above —
          though from directly behind/ahead (looking straight down its own
          axis, e.g. the default chase view) it foreshortens to a blob,
          which is exactly why this isn't the only cue. */}
      <mesh position={[0, 0.64, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.16, 0.42, 3]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={1.6} flatShading />
      </mesh>

      {/* Windshield, raked back so the cabin doesn't read as a flat box —
          glassier than the body (higher metalness, lower roughness) */}
      <mesh position={[0, 0.36, 0.42]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.72, 0.24, 0.05]} />
        <meshStandardMaterial color="#0a1a2b" flatShading metalness={0.8} roughness={0.1} />
      </mesh>

      {/* Wheels */}
      {[
        [0.56, 0.75],
        [-0.56, 0.75],
        [0.56, -0.75],
        [-0.56, -0.75],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.22, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.18, 10]} />
          <meshStandardMaterial color="#12141c" flatShading />
        </mesh>
      ))}

      {/* Headlights */}
      <mesh position={[0.32, 0.16, 1.11]}>
        <boxGeometry args={[0.16, 0.1, 0.04]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.32, 0.16, 1.11]}>
        <boxGeometry args={[0.16, 0.1, 0.04]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2} />
      </mesh>

      {/* Taillights — red, not this scene's usual cool blue/purple palette,
          on purpose: the roof arrow only reads as directional from above,
          and headlights-vs-taillights in matched pale colors (white vs. the
          old #8b7cf6 lavender) didn't read as "front vs. back" at a glance
          from the default chase view, where you're looking straight down
          the car's own axis at whichever end faces you. Red rear lights are
          a convention every driver already has memorized, so it works from
          any angle — chase, orbit, or top-down — without relying on shape
          or viewing direction at all. */}
      <mesh position={[0.32, 0.16, -1.11]}>
        <boxGeometry args={[0.16, 0.1, 0.04]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.32, 0.16, -1.11]}>
        <boxGeometry args={[0.16, 0.1, 0.04]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}
