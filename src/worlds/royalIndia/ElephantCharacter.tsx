import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import { Color, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import type { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { useGameStore } from '../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro } from './cameraMode'
import { ElephantModel } from './ElephantModel'
import { elephantState } from './elephantState'
import {
  CamelRideModel,
  DolphinRideModel,
  PeacockGliderModel,
  TigerRideModel,
  TukTukModel,
  YakRideModel,
} from './IndianRides'
import { PORTAL_GATE_POINT, PORTAL_TRIGGER_RADIUS } from './islandConfig'
import { clampToWorldBounds } from './peninsulaShape'
import { playFootstepSound, playPeacockCall, playWaterSplash } from './royalAudio'
import { useRoyalStore, type RideMode } from './royalStore'
import { resolveElephantCollisions, steerAroundObstacles } from './structureColliders'
import {
  getAutoRideForPosition,
  getDolphinRideHeight,
  getFlightFloorHeight,
  getSurfaceType,
  getTerrainHeight,
} from './terrainHeight'
import { royalTourWalkState } from './tour'

function normalizeAngle(a: number): number {
  let n = a
  while (n > Math.PI) n -= Math.PI * 2
  while (n < -Math.PI) n += Math.PI * 2
  return n
}

const RIDE_TUNING: Record<RideMode, { cruise: number; trot: number; turn: number; accel: number; decel: number }> = {
  elephant: { cruise: 16.0, trot: 23.0, turn: 1.52, accel: 12.0, decel: 14.0 },
  tuktuk: { cruise: 22.0, trot: 31.0, turn: 2.24, accel: 18.5, decel: 20.0 },
  peacock: { cruise: 25.0, trot: 35.0, turn: 1.98, accel: 16.5, decel: 15.0 },
  tiger: { cruise: 23.5, trot: 33.0, turn: 2.18, accel: 19.0, decel: 18.0 },
  camel: { cruise: 17.5, trot: 25.0, turn: 1.65, accel: 13.0, decel: 14.5 },
  yak: { cruise: 16.8, trot: 24.0, turn: 1.58, accel: 12.5, decel: 14.0 },
  dolphin: { cruise: 24.5, trot: 34.0, turn: 2.15, accel: 17.5, decel: 15.0 },
}

const RIDE_NOTICES: Record<RideMode, string> = {
  elephant: 'Sacred Heartland · Royal Elephant',
  tuktuk: 'Golden Coasts & Islands · Tuk-Tuk',
  peacock: 'High Peaks & Open Sea · Peacock Glide',
  tiger: 'Sal Forests & Sundarbans · Bengal Tiger',
  camel: 'Thar Desert & Kutch · Desert Camel',
  yak: 'Himalayan Range · Mountain Yak',
  dolphin: 'Coastal Seas · Spinner Dolphin',
}

const DUST_COUNT = 10
const DUST_SAND = new Color('#e8cfa0')
const DUST_SNOW = new Color('#e2e8f0')
const DUST_MARBLE = new Color('#f5efe4')
const DUST_GRASS = new Color('#94a36d')
const DUST_EMERALD = new Color('#4ade80')
const DUST_WATER = new Color('#a5f3fc')
const DUST_GOLD = new Color('#fde047')

export function ElephantCharacter() {
  const groupRef = useRef<Group>(null)
  const walkPhaseRef = useRef(0)
  const prevStepIdxRef = useRef(0)
  const speedRef = useRef(0)
  const saluteRef = useRef(0)
  const dustRefs = useRef<(Mesh | null)[]>([])
  const dustAgesRef = useRef<Float32Array>(new Float32Array(DUST_COUNT).fill(99))
  const dustSpawnTimerRef = useRef(0)
  const dustCursorRef = useRef(0)
  const autoCooldownRef = useRef(0)
  const [, getKeys] = useKeyboardControls<Controls>()
  const blessed = useRoyalStore((s) => s.royalBlessing)
  const rideMode = useRoyalStore((s) => s.rideMode)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const stateStore = useRoyalStore.getState()
    const currentRide = stateStore.rideMode
    const tune = RIDE_TUNING[currentRide]
    const controlsEnabled = useGameStore.getState().controlsEnabled && !stateStore.reelActive && !stateStore.followTrain
    const keys = controlsEnabled
      ? getKeys()
      : { forward: false, back: false, left: false, right: false, drift: false }
    const hasTouch =
      controlsEnabled && Math.hypot(touchInput.steer, touchInput.throttle) > 0.12

    const isManual =
      keys.forward || keys.back || keys.left || keys.right || hasTouch

    if (isManual) {
      elephantState.hasWalkTarget = false
      cancelArrivalIntro()
      cameraModeState.recenterPending = false
      if (stateStore.reelActive) stateStore.setReelActive(false)
      if (stateStore.followTrain) stateStore.setFollowTrain(false)
      if (royalTourWalkState.active) {
        royalTourWalkState.active = false
        royalTourWalkState.queue = []
      }
    } else {
      cameraModeState.manualMoveActive = false
      cameraModeState.lastInputSource = 'none'
      cameraModeState.manualForwardInput = 0
      cameraModeState.manualTurnInput = 0
    }

    const boostMult = stateStore.royalBlessing ? 1.15 : 1.0
    let targetSpeed = 0

    if (royalTourWalkState.active && royalTourWalkState.queue.length > 0) {
      const [wx, wz] = royalTourWalkState.queue[0]
      const dx = wx - elephantState.position.x
      const dz = wz - elephantState.position.z
      const dist = Math.hypot(dx, dz)

      if (dist < 2.2) {
        royalTourWalkState.queue.shift()
        if (royalTourWalkState.queue.length === 0) {
          royalTourWalkState.active = false
          elephantState.speed = 0
          elephantState.yaw = Math.atan2(
            royalTourWalkState.finalLookX - elephantState.position.x,
            royalTourWalkState.finalLookZ - elephantState.position.z,
          )
        }
      } else {
        const desiredYaw = Math.atan2(dx, dz)
        const diff = normalizeAngle(desiredYaw - elephantState.yaw)
        elephantState.yaw += Math.sign(diff) * Math.min(Math.abs(diff), tune.turn * 1.45 * dt)
        targetSpeed = Math.min(tune.trot * 0.9, dist * 2.2) * boostMult
      }
    } else if (isManual) {
      const isKeyboardInput =
        keys.forward || keys.back || keys.left || keys.right
      const inputSource = hasTouch && !isKeyboardInput ? 'touch' : 'keyboard'

      // On mobile touch joystick, lock moveRefYaw for the duration of the drag so holding a
      // diagonal glides in a clean straight line with zero spinning. On laptop keyboard, keep
      // moveRefYaw synced to the live follow camera (or bird's-eye view) so Up always moves
      // forward where the camera and character are facing.
      if (inputSource === 'touch') {
        if (!cameraModeState.manualMoveActive || cameraModeState.userDragging || cameraModeState.lastInputSource !== 'touch') {
          cameraModeState.moveRefYaw =
            cameraModeState.mode === 'birdseye' ? cameraModeState.birdYaw : cameraModeState.orbitYaw
        }
      } else {
        cameraModeState.moveRefYaw =
          cameraModeState.mode === 'birdseye' ? cameraModeState.birdYaw : cameraModeState.orbitYaw
      }
      cameraModeState.manualMoveActive = true
      cameraModeState.lastInputSource = inputSource

      const rawForward =
        (keys.forward ? 1 : 0) -
        (keys.back ? 1 : 0) +
        (hasTouch ? touchInput.throttle : 0)
      const rawRight =
        (keys.right ? 1 : 0) -
        (keys.left ? 1 : 0) -
        (hasTouch ? touchInput.steer : 0)

      cameraModeState.manualForwardInput = rawForward
      cameraModeState.manualTurnInput = rawRight

      const mag = Math.hypot(rawForward, rawRight)
      if (mag > 0.08) {
        const clampedMag = Math.min(1, mag)
        const normF = rawForward / mag
        const normR = rawRight / mag

        // Matches CameraRig basis (camera sits behind along -sin/cos(refYaw))
        const refYaw = cameraModeState.moveRefYaw
        const camFwdX = Math.sin(refYaw)
        const camFwdZ = Math.cos(refYaw)
        const camRightX = -Math.cos(refYaw)
        const camRightZ = Math.sin(refYaw)

        const moveX = camFwdX * normF + camRightX * normR
        const moveZ = camFwdZ * normF + camRightZ * normR

        const desiredYaw = Math.atan2(moveX, moveZ)
        const diff = normalizeAngle(desiredYaw - elephantState.yaw)

        // Responsive, playful turning across every ride so changing direction feels effortless
        const turnRate =
          inputSource === 'keyboard' && cameraModeState.mode === 'follow'
            ? Math.max(tune.turn * 2.5, 4.4)
            : Math.max(tune.turn * 3.8, 6.4)
        elephantState.yaw += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt)

        // Pivot tightly on big reversals (>90°), glide at full flow on gentle curves
        const cosDiff = Math.cos(diff)
        const alignment = cosDiff > 0 ? 0.55 + 0.45 * cosDiff : Math.max(0.12, 0.55 * (1 + cosDiff))
        const trotting = keys.drift || touchInput.drift
        targetSpeed = clampedMag * alignment * (trotting ? tune.trot : tune.cruise) * boostMult
      } else {
        targetSpeed = 0
      }
    } else if (elephantState.hasWalkTarget) {
      elephantState.walkTargetAge += dt
      const distToGoal = Math.hypot(
        elephantState.walkTarget.x - elephantState.position.x,
        elephantState.walkTarget.z - elephantState.position.z,
      )
      if (distToGoal < 2.4 || elephantState.walkTargetAge > 20) {
        elephantState.hasWalkTarget = false
        targetSpeed = 0
      } else {
        // Smart obstacle deflection skirts around pool & monument plinths when grounded
        const [sx, sz] =
          currentRide === 'peacock'
            ? [elephantState.walkTarget.x, elephantState.walkTarget.z]
            : steerAroundObstacles(
                elephantState.position.x,
                elephantState.position.z,
                elephantState.walkTarget.x,
                elephantState.walkTarget.z,
              )
        const dx = sx - elephantState.position.x
        const dz = sz - elephantState.position.z
        const desiredYaw = Math.atan2(dx, dz)
        const diff = normalizeAngle(desiredYaw - elephantState.yaw)
        elephantState.yaw += Math.sign(diff) * Math.min(Math.abs(diff), tune.turn * 1.38 * dt)
        const alignment = Math.max(0.25, Math.cos(diff))
        targetSpeed = tune.cruise * alignment * Math.min(1, distToGoal / 6) * boostMult
      }
    }

    const rate = Math.abs(targetSpeed) > Math.abs(elephantState.speed) ? tune.accel : tune.decel
    const diffSpd = targetSpeed - elephantState.speed
    elephantState.speed += Math.sign(diffSpd) * Math.min(Math.abs(diffSpd), rate * dt)

    if (Math.abs(elephantState.speed) > 0.05) {
      const nextX = elephantState.position.x + Math.sin(elephantState.yaw) * elephantState.speed * dt
      const nextZ = elephantState.position.z + Math.cos(elephantState.yaw) * elephantState.speed * dt
      if (currentRide === 'peacock' || currentRide === 'dolphin') {
        const clamped = clampToWorldBounds(nextX, nextZ)
        elephantState.position.x = clamped.x
        elephantState.position.z = clamped.z
      } else {
        const resolved = resolveElephantCollisions(nextX, nextZ)
        elephantState.position.x = resolved.x
        elephantState.position.z = resolved.z
      }
    }

    // Automatic context-aware ride transformation — zero manual toggling needed!
    autoCooldownRef.current = Math.max(0, autoCooldownRef.current - dt)
    const desiredRide = getAutoRideForPosition(elephantState.position.x, elephantState.position.z)
    if (
      desiredRide !== currentRide &&
      (desiredRide === 'peacock' || desiredRide === 'dolphin' || autoCooldownRef.current <= 0)
    ) {
      stateStore.setRideMode(desiredRide)
      stateStore.setRideZoneNotice(RIDE_NOTICES[desiredRide])
      autoCooldownRef.current = 1.15
      if (desiredRide === 'peacock') {
        playPeacockCall()
      } else if (desiredRide === 'dolphin') {
        playWaterSplash()
      }
      // Subtle celebratory golden shimmer puff on transformation
      for (let b = 0; b < 4; b++) {
        const idx = (dustCursorRef.current + b) % DUST_COUNT
        const m = dustRefs.current[idx]
        if (m) {
          const ang = (b / 4) * Math.PI * 2
          m.position.set(
            elephantState.position.x + Math.cos(ang) * 1.6,
            elephantState.position.y + 1.1,
            elephantState.position.z + Math.sin(ang) * 1.6,
          )
          ;(m.material as MeshBasicMaterial).color.copy(DUST_GOLD)
          dustAgesRef.current[idx] = 0
        }
      }
      dustCursorRef.current += 4
    }

    const groundY = getTerrainHeight(elephantState.position.x, elephantState.position.z)
    const activeRide = useRoyalStore.getState().rideMode
    const targetY =
      activeRide === 'peacock'
        ? getFlightFloorHeight(elephantState.position.x, elephantState.position.z)
        : activeRide === 'dolphin'
          ? getDolphinRideHeight(clock.elapsedTime)
          : groundY
    const climbRate =
      activeRide === 'peacock'
        ? targetY > elephantState.position.y
          ? 12.0
          : 4.5
        : activeRide === 'dolphin'
          ? 7.5
          : 10.0
    elephantState.position.y += (targetY - elephantState.position.y) * Math.min(1, dt * climbRate)
    // Hard floor guard so Peacock wings never penetrate cliffs even on fast glides
    if (activeRide === 'peacock' && elephantState.position.y < targetY - 1.2) {
      elephantState.position.y = targetY - 1.2
    }

    walkPhaseRef.current += Math.abs(elephantState.speed) * dt * 0.44
    speedRef.current = Math.abs(elephantState.speed)

    // Synchronized surface-aware footsteps for the royal elephant
    if (activeRide === 'elephant' && speedRef.current > 2.2) {
      const stepIdx = Math.floor(walkPhaseRef.current / Math.PI)
      if (stepIdx !== prevStepIdxRef.current) {
        prevStepIdxRef.current = stepIdx
        const surf = getSurfaceType(elephantState.position.x, elephantState.position.z)
        playFootstepSound(surf)
      }
    }

    // Biome-aware contact dust / sea spray / forest leaf / snow puffs trailing behind rides
    dustSpawnTimerRef.current += dt
    if (activeRide !== 'peacock' && speedRef.current > 3.6 && dustSpawnTimerRef.current > (activeRide === 'dolphin' ? 0.12 : 0.16)) {
      dustSpawnTimerRef.current = 0
      const idx = dustCursorRef.current % DUST_COUNT
      dustCursorRef.current += 1
      const m = dustRefs.current[idx]
      if (m) {
        const surf = getSurfaceType(elephantState.position.x, elephantState.position.z)
        const isNorth = elephantState.position.z < -85 || activeRide === 'yak'
        const trailY = activeRide === 'dolphin' ? -0.18 : groundY + 0.32
        m.position.set(
          elephantState.position.x - Math.sin(elephantState.yaw) * 1.4 + (Math.random() - 0.5) * 1.2,
          trailY,
          elephantState.position.z - Math.cos(elephantState.yaw) * 1.4 + (Math.random() - 0.5) * 1.2,
        )
        const mat = m.material as MeshBasicMaterial
        mat.color.copy(
          activeRide === 'dolphin'
            ? DUST_WATER
            : activeRide === 'tiger'
              ? DUST_EMERALD
              : activeRide === 'camel'
                ? DUST_SAND
                : isNorth
                  ? DUST_SNOW
                  : surf === 'sand'
                    ? DUST_SAND
                    : surf === 'marble'
                      ? DUST_MARBLE
                      : DUST_GRASS,
        )
        dustAgesRef.current[idx] = 0
      }
    }
    for (let i = 0; i < DUST_COUNT; i++) {
      const m = dustRefs.current[i]
      if (!m) continue
      const age = dustAgesRef.current[i]
      if (age < 0.75) {
        dustAgesRef.current[i] = age + dt
        const p = age / 0.75
        m.visible = true
        m.position.y += dt * 0.9
        const sc = 0.45 + p * 0.95
        m.scale.set(sc, sc * 0.65, sc)
        ;(m.material as MeshBasicMaterial).opacity = (1 - p) * 0.45
      } else {
        m.visible = false
      }
    }

    if (elephantState.saluteTimer > 0) {
      elephantState.saluteTimer = Math.max(0, elephantState.saluteTimer - dt)
    }
    saluteRef.current = elephantState.saluteTimer

    // Update portal gate proximity
    const portalDist = Math.hypot(
      elephantState.position.x - PORTAL_GATE_POINT[0],
      elephantState.position.z - PORTAL_GATE_POINT[1],
    )
    const isNearPortal = portalDist < PORTAL_TRIGGER_RADIUS
    if (stateStore.nearPortal !== isNearPortal) {
      stateStore.setNearPortal(isNearPortal)
    }

    if (groupRef.current) {
      groupRef.current.position.copy(elephantState.position)
      groupRef.current.rotation.y = elephantState.yaw
    }
  })

  return (
    <>
      <group ref={groupRef} position={[elephantState.position.x, 0, elephantState.position.z]}>
        {rideMode === 'elephant' && (
          <ElephantModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'tuktuk' && (
          <TukTukModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'peacock' && (
          <PeacockGliderModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'tiger' && (
          <TigerRideModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'camel' && (
          <CamelRideModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'yak' && (
          <YakRideModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
        {rideMode === 'dolphin' && (
          <DolphinRideModel
            walkPhaseRef={walkPhaseRef}
            speedRef={speedRef}
            saluteRef={saluteRef}
            blessed={blessed}
          />
        )}
      </group>
      {/* Pooled biome-aware dust / snow / marble / gold-shimmer puff sprites */}
      {Array.from({ length: DUST_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            dustRefs.current[i] = m
          }}
          visible={false}
        >
          <dodecahedronGeometry args={[0.42, 0]} />
          <meshBasicMaterial color="#e8cfa0" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}
