import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import { Vector3, type Group } from 'three'
import { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { useGameStore } from '../../store/useGameStore'
import { ISLAND_HALF_X, ISLAND_HALF_Z, SUMMIT_POINT } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { getIceFactor, getSummitChuteMask, isOnIce, SUMMIT_CHUTE_POINTS } from './iceZones'
import { getStructureColliders } from './structureColliders'
import { isPenguinAtSummit, penguinState, penguinStats, triggerPenguinHop, clearWalkTarget, walkTargetState, type PenguinSurface } from './penguinState'
import { iceTourGlideState, iceTourSlideState, stopIceTour } from './tour'
import { cameraModeState, cancelArrivalIntro } from './cameraMode'
import { PenguinModel } from './PenguinModel'
import { useIceShowcaseStore } from './iceShowcaseState'
import { playSnowLandSound, playSummitFanfare } from './polarAudio'

const WALK_MAX_SPEED = 26
const SLIDE_MAX_SPEED = 42
const WALK_ACCEL = 78
const WALK_FRICTION = 68
const SLIDE_ACCEL = 54
const SLIDE_DRAG = 14
const CAMERA_TURN_SMOOTH = 9.4
const SLIDE_TURN_SMOOTH = 6.8
const CHARACTER_RADIUS = 1.45
const OCEAN_FLOOR_Y = -0.35
const OCEAN_SURFACE_Y = -0.32

const _camDir = new Vector3()

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2)
  if (diff < 0) diff += Math.PI * 2
  return diff - Math.PI
}

const GRAVITY = 26

export function PenguinCharacter() {
  const { camera } = useThree()
  const groupRef = useRef<Group>(null)
  const [, getKeys] = useKeyboardControls<Controls>()
  const prevGroundYRef = useRef<number>(penguinState.position.y)
  const descentRef = useRef<{ active: boolean; peakSpeed: number }>({ active: false, peakSpeed: 0 })

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const controlsEnabled = useGameStore.getState().controlsEnabled
    const showcaseState = useIceShowcaseStore.getState()
    const auroraRush = showcaseState.auroraRush
    const rushScale = auroraRush ? 1.2 : 1.0
    const keys = getKeys()

    let rawFwd = 0
    let rawRight = 0
    let slideKey = false

    if (controlsEnabled) {
      if (keys.forward) rawFwd += 1
      if (keys.back) rawFwd -= 1
      rawFwd = clamp(rawFwd + touchInput.throttle, -1, 1)

      if (keys.right) rawRight += 1
      if (keys.left) rawRight -= 1
      // touchInput.steer is left-positive (+left / -right)
      rawRight = clamp(rawRight - touchInput.steer, -1, 1)

      slideKey = Boolean(keys.drift || touchInput.drift)

      const hasManualInput = Math.hypot(rawFwd, rawRight) > 0.08
      if (hasManualInput || slideKey) {
        cancelArrivalIntro()
        clearWalkTarget()
        if (showcaseState.tourActive) {
          stopIceTour(false)
        }
      }
    }

    if (walkTargetState.active && showcaseState.tourActive) {
      stopIceTour(false)
    }

    // Smooth Guided Tour aurora flight between Aurora Isle showcase stops
    if (controlsEnabled && iceTourGlideState.active) {
      cameraModeState.manualMoveActive = false
      cameraModeState.lockChaseYaw = false
      const rawT = Math.min(
        1,
        (performance.now() - iceTourGlideState.startedAt) / (iceTourGlideState.duration * 1000),
      )
      const u = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2
      const gx = iceTourGlideState.sx + (iceTourGlideState.tx - iceTourGlideState.sx) * u
      const gz = iceTourGlideState.sz + (iceTourGlideState.tz - iceTourGlideState.sz) * u
      const baseY = iceTourGlideState.sy + (iceTourGlideState.ty - iceTourGlideState.sy) * u
      const floorY = getTerrainHeight(gx, gz)
      const arcY = Math.sin(Math.PI * rawT) * iceTourGlideState.arcHeight
      const gy = Math.max(floorY + 0.55, baseY + arcY)

      const flightYaw = Math.atan2(
        iceTourGlideState.tx - iceTourGlideState.sx,
        iceTourGlideState.tz - iceTourGlideState.sz,
      )
      let yaw = flightYaw
      if (rawT > 0.78) {
        const k = (rawT - 0.78) / 0.22
        const smoothK = k * k * (3 - 2 * k)
        yaw = flightYaw + shortestAngleDiff(flightYaw, iceTourGlideState.targetYaw) * smoothK
      }

      penguinState.position.set(gx, gy, gz)
      penguinState.yaw = yaw
      penguinState.speed = 30
      penguinState.vx = 0
      penguinState.vz = 0
      penguinState.vy = 0
      penguinState.airborne = false
      penguinState.slideAmount = 0.85
      penguinState.swimAmount = 0
      penguinState.surface = 'snow'

      if (rawT >= 1) {
        iceTourGlideState.active = false
        penguinState.position.set(iceTourGlideState.tx, iceTourGlideState.ty, iceTourGlideState.tz)
        penguinState.yaw = iceTourGlideState.targetYaw
        penguinState.speed = 0
        penguinState.slideAmount = 0
        penguinState.landingImpulse = 0.45
      }

      if (groupRef.current) {
        groupRef.current.position.copy(penguinState.position)
        groupRef.current.rotation.y = penguinState.yaw
      }
      return
    }

    // Track screen-relative desired world direction (manual input) OR autopilot target vector
    const hasManualInput = controlsEnabled && Math.hypot(rawFwd, rawRight) > 0.08
    let wishX = 0
    let wishZ = 0
    let wishMag = 0
    let autoSlideThrottle = 0

    // Guided Tour Glacier Chute downhill belly-slide autopilot
    if (controlsEnabled && iceTourSlideState.active) {
      cameraModeState.manualMoveActive = false
      cameraModeState.lockChaseYaw = false
      const wp = SUMMIT_CHUTE_POINTS[iceTourSlideState.waypointIndex]
      if (!wp || penguinState.position.y < 3.0) {
        iceTourSlideState.active = false
      } else {
        const dx = wp[0] - penguinState.position.x
        const dz = wp[1] - penguinState.position.z
        if (Math.hypot(dx, dz) < 11) {
          iceTourSlideState.waypointIndex += 1
        }
        const activeWp = SUMMIT_CHUTE_POINTS[iceTourSlideState.waypointIndex]
        if (!activeWp) {
          iceTourSlideState.active = false
        } else {
          const wdx = activeWp[0] - penguinState.position.x
          const wdz = activeWp[1] - penguinState.position.z
          const len = Math.hypot(wdx, wdz) || 1
          wishX = wdx / len
          wishZ = wdz / len
          wishMag = 1
          autoSlideThrottle = 1
          slideKey = true
        }
      }
    } else if (controlsEnabled && walkTargetState.active) {
      // Click-to-walk autopilot toward clicked ground/ice destination
      cameraModeState.manualMoveActive = false
      cameraModeState.lockChaseYaw = false
      const dx = walkTargetState.x - penguinState.position.x
      const dz = walkTargetState.z - penguinState.position.z
      const dist = Math.hypot(dx, dz)
      if (dist < 2.6 || performance.now() - walkTargetState.startedAt > 14000) {
        clearWalkTarget()
      } else {
        wishX = dx / dist
        wishZ = dz / dist
        wishMag = dist > 14 ? 1 : 0.82
      }
    } else if (hasManualInput) {
      // Screen-relative 360° navigation: lock moveRefYaw when manual move starts (refreshing
      // when idle or when the user drags the camera) so top-right glides straight diagonally!
      if (!cameraModeState.manualMoveActive || cameraModeState.userDragging) {
        camera.getWorldDirection(_camDir)
        if (Math.hypot(_camDir.x, _camDir.z) > 1e-4) {
          cameraModeState.moveRefYaw = Math.atan2(_camDir.x, _camDir.z)
        }
      }
      cameraModeState.manualMoveActive = true
      cameraModeState.lockChaseYaw =
        cameraModeState.mode === 'chase' && (Math.abs(rawRight) > 0.14 || rawFwd < 0.25)

      const refYaw = cameraModeState.moveRefYaw
      const camFwdX = Math.sin(refYaw)
      const camFwdZ = Math.cos(refYaw)
      const camRightX = -Math.cos(refYaw)
      const camRightZ = Math.sin(refYaw)

      const rawMag = Math.hypot(rawFwd, rawRight)
      const nf = rawFwd / rawMag
      const nr = rawRight / rawMag
      wishX = camFwdX * nf + camRightX * nr
      wishZ = camFwdZ * nf + camRightZ * nr
      const wLen = Math.hypot(wishX, wishZ) || 1
      wishX /= wLen
      wishZ /= wLen
      wishMag = Math.min(1, rawMag)
    } else {
      cameraModeState.manualMoveActive = false
      cameraModeState.lockChaseYaw = false
    }

    if (penguinState.emoteTimer > 0) {
      penguinState.emoteTimer = Math.max(0, penguinState.emoteTimer - dt)
    }

    const { x: px, z: pz } = penguinState.position
    const iceFactor = getIceFactor(px, pz)
    const glacierChuteMask = getSummitChuteMask(px, pz)
    const onGlacierChute = glacierChuteMask > 0.35
    const onIceSheet = isOnIce(px, pz)
    const terrainYNow = getTerrainHeight(px, pz)
    const inOceanNow = terrainYNow < OCEAN_FLOOR_Y

    const wantsSlide =
      !inOceanNow &&
      (onIceSheet || (slideKey && (wishMag > 0.05 || autoSlideThrottle > 0 || penguinState.speed > 4)))

    if (wishMag > 0.05) {
      const targetYaw = Math.atan2(wishX, wishZ)
      const diff = shortestAngleDiff(penguinState.yaw, targetYaw)
      const smooth = wantsSlide ? SLIDE_TURN_SMOOTH : CAMERA_TURN_SMOOTH
      penguinState.yaw += diff * Math.min(1, dt * smooth)
    }

    const hx = Math.sin(penguinState.yaw)
    const hz = Math.cos(penguinState.yaw)

    if (penguinState.airborne) {
      // Preserve glide momentum mid-air with gentle directional nudge
      const speedMag = Math.hypot(penguinState.vx, penguinState.vz)
      const airTurn = Math.min(1, dt * 2.2)
      if (speedMag > 0.2 && wishMag > 0.05) {
        penguinState.vx += (wishX * speedMag - penguinState.vx) * airTurn
        penguinState.vz += (wishZ * speedMag - penguinState.vz) * airTurn
      }
      penguinState.speed = Math.hypot(penguinState.vx, penguinState.vz)
    } else if (wantsSlide) {
      // Momentum-driven belly slide steered smoothly along the screen-relative wish vector
      const targetMax = (onGlacierChute ? 54 : onIceSheet ? SLIDE_MAX_SPEED : SLIDE_MAX_SPEED * 0.85) * rushScale
      if (wishMag > 0.05) {
        const thrust = wishMag * SLIDE_ACCEL * rushScale * dt
        penguinState.vx += wishX * thrust
        penguinState.vz += wishZ * thrust
      } else {
        // Gentle ice drag lets you coast smoothly across the lagoon
        const curSpeed = Math.hypot(penguinState.vx, penguinState.vz)
        const drag = Math.min(curSpeed, (onIceSheet ? SLIDE_DRAG * 0.6 : SLIDE_DRAG * 1.4) * dt)
        if (curSpeed > 0.001) {
          penguinState.vx -= (penguinState.vx / curSpeed) * drag
          penguinState.vz -= (penguinState.vz / curSpeed) * drag
        }
      }

      // Subtle downhill gravity assist when belly-sliding on snowy slopes
      const sampleStep = 1.4
      const gx = getTerrainHeight(px + sampleStep, pz) - getTerrainHeight(px - sampleStep, pz)
      const gz = getTerrainHeight(px, pz + sampleStep) - getTerrainHeight(px, pz - sampleStep)
      penguinState.vx -= gx * 12 * dt
      penguinState.vz -= gz * 12 * dt

      // Carve velocity gradually toward wish direction (or nose heading when coasting)
      const speedMag = Math.hypot(penguinState.vx, penguinState.vz)
      const alignX = wishMag > 0.05 ? wishX : hx
      const alignZ = wishMag > 0.05 ? wishZ : hz
      const steerAlign = Math.min(1, dt * (onIceSheet ? 3.2 : 4.8))
      if (speedMag > 0.2) {
        penguinState.vx += (alignX * speedMag - penguinState.vx) * steerAlign
        penguinState.vz += (alignZ * speedMag - penguinState.vz) * steerAlign
      }

      const nextSpd = Math.hypot(penguinState.vx, penguinState.vz)
      if (nextSpd > targetMax) {
        const scale = targetMax / nextSpd
        penguinState.vx *= scale
        penguinState.vz *= scale
      }
      penguinState.speed = Math.hypot(penguinState.vx, penguinState.vz)
    } else {
      // Crisp upright 360° snow waddle (or ocean paddle) directly toward wish vector
      const maxSpd = (inOceanNow ? WALK_MAX_SPEED * 0.78 : WALK_MAX_SPEED) * rushScale
      const targetVx = wishX * wishMag * maxSpd
      const targetVz = wishZ * wishMag * maxSpd
      const rate = (wishMag > 0.05 ? WALK_ACCEL : WALK_FRICTION) * rushScale
      const dvx = targetVx - penguinState.vx
      const dvz = targetVz - penguinState.vz
      const dvLen = Math.hypot(dvx, dvz)
      const maxDv = rate * dt
      if (dvLen > maxDv && dvLen > 1e-5) {
        penguinState.vx += (dvx / dvLen) * maxDv
        penguinState.vz += (dvz / dvLen) * maxDv
      } else {
        penguinState.vx = targetVx
        penguinState.vz = targetVz
      }
      const spd = Math.hypot(penguinState.vx, penguinState.vz)
      if (spd < 0.02 && wishMag === 0) {
        penguinState.vx = 0
        penguinState.vz = 0
        penguinState.speed = 0
      } else {
        penguinState.speed = spd
      }
    }

    const prevY = penguinState.position.y
    const slopeVy = dt > 0.001 ? clamp((terrainYNow - prevGroundYRef.current) / dt, -10, 10) : 0
    prevGroundYRef.current = terrainYNow

    const prevX = penguinState.position.x
    const prevZ = penguinState.position.z
    penguinState.position.x += penguinState.vx * dt
    penguinState.position.z += penguinState.vz * dt
    penguinStats.distanceMeters += Math.hypot(penguinState.position.x - prevX, penguinState.position.z - prevZ)

    // Keep within outer polar sea ring so player stays inside rendered horizon
    const boundScale = Math.hypot(
      penguinState.position.x / (ISLAND_HALF_X + 65),
      penguinState.position.z / (ISLAND_HALF_Z + 65),
    )
    if (boundScale > 1) {
      penguinState.position.x /= boundScale
      penguinState.position.z /= boundScale
    }

    // Push smoothly out of landmark structure footprints
    for (const col of getStructureColliders()) {
      const dx = penguinState.position.x - col.x
      const dz = penguinState.position.z - col.z
      const dist = Math.hypot(dx, dz)
      const minDist = col.radius + CHARACTER_RADIUS
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist
        const nz = dz / dist
        penguinState.position.x = col.x + nx * minDist
        penguinState.position.z = col.z + nz * minDist
        // Remove inward velocity component along collision normal
        const vn = penguinState.vx * nx + penguinState.vz * nz
        if (vn < 0) {
          penguinState.vx -= vn * nx
          penguinState.vz -= vn * nz
        }
      }
    }

    const finalX = penguinState.position.x
    const finalZ = penguinState.position.z
    const terrainY = getTerrainHeight(finalX, finalZ)

    let targetSlide = wantsSlide && penguinState.speed > 1.2 ? 1 : 0
    let targetSwim = 0
    let surface: PenguinSurface = iceFactor > 0.45 ? 'ice' : 'snow'

    if (penguinState.airborne) {
      penguinState.vy -= GRAVITY * dt
      penguinState.position.y += penguinState.vy * dt
      const landingFloor = terrainY < OCEAN_FLOOR_Y ? OCEAN_SURFACE_Y : terrainY
      if (penguinState.position.y <= landingFloor) {
        const impact = Math.abs(penguinState.vy)
        if (impact > 4.2) {
          const impulse = Math.min(1, impact / 14)
          penguinState.landingImpulse = impulse
          playSnowLandSound(impulse)
        }
        penguinState.position.y = landingFloor
        penguinState.vy = 0
        penguinState.airborne = false
      } else {
        targetSlide = 1
      }
    } else if (terrainY < OCEAN_FLOOR_Y) {
      penguinState.position.y = OCEAN_SURFACE_Y
      penguinState.vy = 0
      targetSwim = 1
      targetSlide = 0
      surface = 'ocean'
    } else {
      // Launch briefly into airtime when belly-sliding fast over a steep crest (stay grounded in banked glacier chute)
      const drop = prevY - terrainY
      if (!onGlacierChute && wantsSlide && penguinState.speed > 15 && drop > Math.max(0.18, dt * 4.8)) {
        penguinState.airborne = true
        penguinState.vy = clamp(slopeVy * 0.55 + 2.8, 0.8, 6.8)
        penguinState.position.y = prevY + penguinState.vy * dt
        targetSlide = 1
      } else {
        penguinState.position.y = terrainY
        penguinState.vy = 0
      }
    }

    if (terrainY < OCEAN_FLOOR_Y && !penguinState.airborne) {
      surface = 'ocean'
      targetSwim = 1
      targetSlide = 0
    }

    penguinState.slideAmount += (targetSlide - penguinState.slideAmount) * Math.min(1, dt * 8)
    penguinState.swimAmount += (targetSwim - penguinState.swimAmount) * Math.min(1, dt * 6)
    penguinState.surface = surface
    if (isPenguinAtSummit() && Math.hypot(finalX - SUMMIT_POINT[0], finalZ - SUMMIT_POINT[1]) < 12) {
      penguinStats.summitReached = true
      const showcase = useIceShowcaseStore.getState()
      if (!showcase.summitReached) {
        showcase.triggerSummitDiscovery()
        penguinState.emoteTimer = 1.25
        playSummitFanfare()
      }
    }

    // Track high-altitude Glacier Express Descent runs down to the Frozen Lagoon
    const finalChute = getSummitChuteMask(finalX, finalZ) > 0.3
    const curKmh = Math.round(penguinState.speed * 2.2)
    if (finalChute && penguinState.speed > 26) {
      useIceShowcaseStore.getState().recordGlacierSpeed(curKmh)
    }
    if (penguinState.position.y > 42 && (finalChute || wantsSlide || penguinState.speed > 10)) {
      descentRef.current.active = true
      descentRef.current.peakSpeed = Math.max(descentRef.current.peakSpeed, penguinState.speed)
    } else if (descentRef.current.active) {
      descentRef.current.peakSpeed = Math.max(descentRef.current.peakSpeed, penguinState.speed)
      if (penguinState.position.y < 6.5) {
        if (descentRef.current.peakSpeed > 22) {
          const kmh = Math.round(descentRef.current.peakSpeed * 2.2)
          const store = useIceShowcaseStore.getState()
          store.recordGlacierSpeed(kmh)
          store.setDescentToast(`Glacier Descent Complete · Peak ${kmh} km/h`)
        }
        descentRef.current.active = false
        descentRef.current.peakSpeed = 0
      } else if (!finalChute && !wantsSlide && penguinState.speed < 6) {
        descentRef.current.active = false
        descentRef.current.peakSpeed = 0
      }
    }

    if (groupRef.current) {
      groupRef.current.position.copy(penguinState.position)
      groupRef.current.rotation.y = penguinState.yaw
    }
  })

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        if (!useGameStore.getState().controlsEnabled) return
        e.stopPropagation()
        triggerPenguinHop()
      }}
    >
      <PenguinModel />
    </group>
  )
}
