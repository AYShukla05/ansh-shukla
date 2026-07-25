import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carState } from './carState'
import { MAX_SPEED } from './Car'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'
import { useGameStore } from '../store/useGameStore'
import { buildings } from './buildings/buildingLayout'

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

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

const forwardVec = new THREE.Vector3()
const desiredPos = new THREE.Vector3()
const lookTarget = new THREE.Vector3()

export function CameraRig() {
  const { camera } = useThree()
  const currentLookAt = useRef(new THREE.Vector3())
  const initialized = useRef(false)
  const introActive = useRef(true)
  const introElapsed = useRef(0)
  const skipIntro = useRef(false)
  const setControlsEnabled = useGameStore((s) => s.setControlsEnabled)

  useEffect(() => initCameraZoomControls(), [])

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
    forwardVec.set(Math.sin(carState.yaw), 0, Math.cos(carState.yaw))

    const perspectiveCamera = camera as THREE.PerspectiveCamera
    const speedFactor = THREE.MathUtils.clamp(Math.abs(carState.speed) / MAX_SPEED, 0, 1)
    const targetFov = BASE_FOV + speedFactor * FOV_BOOST
    perspectiveCamera.fov = THREE.MathUtils.damp(perspectiveCamera.fov, targetFov, FOV_DAMP, delta)
    perspectiveCamera.updateProjectionMatrix()

    desiredPos
      .copy(carState.position)
      .addScaledVector(forwardVec, -CAM_DISTANCE * cameraZoomState.factor)
      .add(new THREE.Vector3(0, CAM_HEIGHT * cameraZoomState.factor, 0))

    // Same radial push-out Car.tsx uses to keep the car itself out of a
    // building, applied to the camera's own (x, z) instead — see
    // CAMERA_BUILDING_CLEARANCE above for why the car's own collision
    // isn't enough on its own.
    for (const building of buildings) {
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

    if (!initialized.current) {
      camera.position.copy(desiredPos)
      currentLookAt.current.copy(lookTarget)
      initialized.current = true
    } else {
      camera.position.lerp(desiredPos, 1 - Math.exp(-POS_DAMP * delta))
      currentLookAt.current.lerp(lookTarget, 1 - Math.exp(-LOOK_DAMP * delta))
    }

    camera.lookAt(currentLookAt.current)
  })

  return null
}
