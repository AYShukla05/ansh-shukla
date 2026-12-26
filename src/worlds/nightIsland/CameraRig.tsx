import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carState } from './carState'
import { MAX_SPEED } from './Car'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'
import { cameraModeState, initCameraModeControls, resetCameraMode, setDefaultPitch } from './cameraMode'
import { useGameStore } from '../../store/useGameStore'
import { buildings } from './buildings/buildingLayout'
import { clampCameraOutOfGarage } from './buildings/garageShutter'

// Scaled down with the ~0.63x world resize (buildings went from ~15 to
// ~9.5 units out) — left at the old distances, the camera sat proportionally
// too far back for the smaller world, making nearby buildings loom
// oversized in frame instead of framing at roughly the same relative scale
// as before.
const CAM_HEIGHT = 2.5
const CAM_DISTANCE = 5
const LOOK_LEAD = 1.3
// How high above the car the camera aims, not just how far ahead. The
// fixed downward pitch this produces doesn't flatten out as the player
// zooms out (the ratio of camera height to distance stays roughly
// constant), so it was the actual reason tall buildings' tops stayed out
// of frame at any normal driving distance — not their absolute height.
// Raising this shallows that pitch, trading a bit of "looking down at the
// road" for headroom to see what's above eye level.
const LOOK_HEIGHT = 1.8
const POS_DAMP = 3.5
const LOOK_DAMP = 6

// Car.tsx keeps the CAR at least building.collisionRadius from a
// building's center — it doesn't keep the CAMERA clear too. The chase
// camera trails the car along whatever direction it's currently facing,
// so if the car sits right at that collision boundary and then turns
// (away from the building it's pressed against, mid-drift, whatever),
// the camera can swing around to the building's other side and end up
// inside or pressed against its mesh — a wall filling the whole frame
// with no depth cues, since there's nothing stopping the CAMERA itself
// from crossing into the same geometry. Extra clearance beyond the car's
// own collision radius so the camera doesn't linger right at the wall's
// surface even once it's technically clear of the mesh.
const CAMERA_BUILDING_CLEARANCE = 1.4

// A classic cheap "sense of speed" trick — widen the field of view as the
// car accelerates, narrow it back at low speed. Kept small (a 50->60 fov
// swing) so it reads as urgency rather than a fisheye distortion. Both
// this and MAX_SPEED (Car.tsx) went up together — speedFactor below is
// already normalized against MAX_SPEED, so the swing stays the same shape
// regardless of the car's new top speed; FOV_BOOST only nudged up (was 8)
// so the paired, faster car still reads as a paired, slightly wider push.
const BASE_FOV = 50
const FOV_BOOST = 10
const FOV_DAMP = 4

// Cinematic open: start pulled back and elevated above the plaza, then
// sweep down into the normal chase position over this many seconds.
// Controls stay disabled for the same window so the car can't be driven
// out from under a camera that's still mid-sweep toward it — but any
// drive key press cuts the intro short immediately (see the keydown
// listener below), so a returning visitor is never actually stuck
// waiting the full duration.
const INTRO_DURATION = 1.8
const INTRO_START_POS = new THREE.Vector3(3, 15, 10)
const INTRO_START_LOOK = new THREE.Vector3(0, 1, -1)
const DRIVE_KEY_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

// Player-controlled camera modes layered on top of the default chase cam
// above (CAM_HEIGHT/CAM_DISTANCE/etc. are untouched by any of this — these
// are new, separate framings, not retunes of the default).
//
// Orbit sits at the same distance as the default chase cam, just at a
// player-chosen yaw/pitch instead of always-behind-the-car.
const ORBIT_LOOK_HEIGHT = 0.6

// Top-down height/FOV, chosen against Sky.tsx's fog (args are camera-
// DISTANCE based, near 17 / far 29 — untouched, per the constraint against
// retuning fog falloff). A naive "pull straight up" height of 30-40 would
// put the car itself past the fog's far distance, rendering the whole view
// as solid fog color. 18 keeps the car just past the fog's near edge (only
// barely hazy directly underneath) while a wide FOV still opens the view
// out to roughly the island's radius (~19) by the frame edges — those
// edges pick up real fog same as anything else does at that distance from
// the default camera, which reads as consistent rather than broken.
const TOPDOWN_HEIGHT = 18
const TOPDOWN_FOV = 80
// A small backward offset (rather than sitting exactly overhead) keeps
// lookAt's direction well clear of straight-down, which is a singular
// orientation for THREE's default camera-up convention and would otherwise
// make the view's "roll" unstable/twitchy while driving under it.
const TOPDOWN_TILT = 0.06
const TOPDOWN_LOOK_HEIGHT = 1

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

const forwardVec = new THREE.Vector3()
const desiredPos = new THREE.Vector3()
const lookTarget = new THREE.Vector3()

export function CameraRig() {
  const { camera, gl } = useThree()
  const currentLookAt = useRef(new THREE.Vector3())
  const initialized = useRef(false)
  const introActive = useRef(true)
  const introElapsed = useRef(0)
  const skipIntro = useRef(false)
  const setControlsEnabled = useGameStore((s) => s.setControlsEnabled)

  useEffect(() => initCameraZoomControls(), [])

  // Camera mode is per-mount state, not persisted anywhere — CameraRig
  // itself fully unmounts/remounts on world exit/re-entry (see
  // WorldManager), so this reset just guards against the module-level
  // cameraModeState object having been left in orbit/top-down from a
  // previous visit within the same page session.
  useEffect(() => {
    setDefaultPitch(Math.atan2(CAM_HEIGHT, CAM_DISTANCE))
    resetCameraMode()
    return initCameraModeControls(gl.domElement)
  }, [gl])

  useEffect(() => {
    setControlsEnabled(false)
    function handleKeyDown(e: KeyboardEvent) {
      if (introActive.current && DRIVE_KEY_CODES.has(e.code)) {
        skipIntro.current = true
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setControlsEnabled])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30)
    if (!carState.lockChaseYaw) {
      let diff = carState.yaw - carState.chaseYaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      carState.chaseYaw += diff * Math.min(1, delta * 3.8)
    }
    forwardVec.set(Math.sin(carState.chaseYaw), 0, Math.cos(carState.chaseYaw))

    const perspectiveCamera = camera as THREE.PerspectiveCamera
    const speedFactor = THREE.MathUtils.clamp(Math.abs(carState.speed) / MAX_SPEED, 0, 1)
    const targetFov = BASE_FOV + speedFactor * FOV_BOOST
    // Top-down widens the FOV instead — a fixed close-up FOV would only
    // show a tight patch of ground from that height, defeating the point
    // of the view. Overrides the speed-based target above rather than
    // changing it, so leaving top-down picks the speed-based FOV back up
    // exactly where default/orbit already left it.
    perspectiveCamera.fov = THREE.MathUtils.damp(
      perspectiveCamera.fov,
      cameraModeState.mode === 'topdown' ? TOPDOWN_FOV : targetFov,
      FOV_DAMP,
      delta,
    )
    perspectiveCamera.updateProjectionMatrix()

    desiredPos
      .copy(carState.position)
      .addScaledVector(forwardVec, -CAM_DISTANCE * cameraZoomState.factor)
      .add(new THREE.Vector3(0, CAM_HEIGHT * cameraZoomState.factor, 0))

    // Same radial push-out Car.tsx uses to keep the car itself out of a
    // building, applied to the camera's own (x, z) instead — see
    // CAMERA_BUILDING_CLEARANCE above for why the car's own collision
    // isn't enough on its own. The Garage is excluded from this generic
    // circle (it's a hollow, walk-in-able box now, not solid out to
    // collisionRadius, so the camera is supposed to be able to follow the
    // car around well inside that radius once it's actually inside) but
    // gets its own box-shaped clearance below instead of no protection at
    // all — see clampCameraOutOfGarage's own comment for why skipping it
    // outright let the camera clip through the box's outer walls while
    // just driving past outside.
    for (const building of buildings) {
      if (building.id === 'garage') {
        clampCameraOutOfGarage(desiredPos)
        continue
      }
      const dx = desiredPos.x - building.position[0]
      const dz = desiredPos.z - building.position[2]
      const dist = Math.hypot(dx, dz)
      const clearance = building.collisionRadius + CAMERA_BUILDING_CLEARANCE
      if (dist > 0.0001 && dist < clearance) {
        const push = clearance - dist
        desiredPos.x += (dx / dist) * push
        desiredPos.z += (dz / dist) * push
      }
    }

    lookTarget
      .copy(carState.position)
      .addScaledVector(forwardVec, LOOK_LEAD)
      .add(new THREE.Vector3(0, LOOK_HEIGHT, 0))

    if (introActive.current) {
      // Held at the intro's static starting pose (not ticking introElapsed)
      // until the store's own appReady flag flips — that flag now waits on
      // every building's graffiti decal finishing its bake, not just the
      // first WebGL frame (see ReadySignal.tsx/decalLoadTracker.ts). Without
      // this, the sweep's clock ran the instant this component mounted, the
      // same moment LoadingScreen appeared — so by the time decals finished
      // loading and LoadingScreen actually lifted, the sweep had already
      // played out (fully, on a slow machine) behind it, and the reveal
      // showed the chase cam already parked in its resting position instead
      // of the intended cinematic sweep down to it.
      if (!useGameStore.getState().appReady) {
        camera.position.copy(INTRO_START_POS)
        currentLookAt.current.copy(INTRO_START_LOOK)
        camera.lookAt(currentLookAt.current)
        return
      }

      // Clamped delta, not rawDelta — the first frame after WebGL/shader
      // init can easily report a huge rawDelta (real browsers stall on
      // this too, not just this sandbox), which would otherwise let a
      // single slow frame jump the intro straight to its end instead of
      // sweeping visibly over multiple frames.
      introElapsed.current += delta
      const t = Math.min(introElapsed.current / INTRO_DURATION, 1)
      const done = t >= 1 || skipIntro.current
      const eased = done ? 1 : easeInOutCubic(t)

      camera.position.lerpVectors(INTRO_START_POS, desiredPos, eased)
      currentLookAt.current.lerpVectors(INTRO_START_LOOK, lookTarget, eased)
      camera.lookAt(currentLookAt.current)

      if (done) {
        introActive.current = false
        initialized.current = true
        setControlsEnabled(true)
      }
      return
    }

    // Everything above this point (desiredPos/lookTarget, including the
    // building-clearance push-out) is the default chase cam's own
    // geometry, computed unconditionally — orbit/top-down override it here
    // rather than replacing it, so default mode itself is byte-for-byte
    // the same code path it always was.
    if (cameraModeState.mode === 'orbit') {
      const distance = CAM_DISTANCE * cameraZoomState.factor
      const horizontal = distance * Math.cos(cameraModeState.orbitPitch)
      const height = distance * Math.sin(cameraModeState.orbitPitch)
      desiredPos.set(
        carState.position.x - Math.sin(cameraModeState.orbitYaw) * horizontal,
        height,
        carState.position.z - Math.cos(cameraModeState.orbitYaw) * horizontal,
      )
      lookTarget.set(carState.position.x, ORBIT_LOOK_HEIGHT, carState.position.z)
    } else if (cameraModeState.mode === 'topdown') {
      desiredPos.set(
        carState.position.x,
        TOPDOWN_HEIGHT,
        carState.position.z + TOPDOWN_HEIGHT * TOPDOWN_TILT,
      )
      lookTarget.set(carState.position.x, TOPDOWN_LOOK_HEIGHT, carState.position.z)
    }

    if (!initialized.current) {
      camera.position.copy(desiredPos)
      currentLookAt.current.copy(lookTarget)
      initialized.current = true
    } else if (cameraModeState.snapPending) {
      // An explicit mode change (reset, top-down toggle) should feel
      // instant, not eased over the default cam's damping window — the
      // ordinary per-frame follow below stays fully damped either way.
      camera.position.copy(desiredPos)
      currentLookAt.current.copy(lookTarget)
      cameraModeState.snapPending = false
    } else {
      camera.position.lerp(desiredPos, 1 - Math.exp(-POS_DAMP * delta))
      currentLookAt.current.lerp(lookTarget, 1 - Math.exp(-LOOK_DAMP * delta))
    }

    camera.lookAt(currentLookAt.current)
  })

  return null
}
