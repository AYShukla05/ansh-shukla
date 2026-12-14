import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { characterState } from './characterState'
import { getTerrainHeight } from './terrainHeight'
import { getStructureColliders } from './structureColliders'
import { cameraModeState, setDefaultPitch, initCameraModeControls } from './cameraMode'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'

const CAM_HEIGHT = 6.2
const CAM_DISTANCE = 10.5
const LOOK_LEAD = 4
const LOOK_HEIGHT = 3
const DAMPING = 4.4
const CAMERA_CLEARANCE = 1.6

// "Bird's-eye": a high, steeply-angled aerial that rides BEHIND the
// character's heading like a far-back chase cam — not a straight-down plan
// view (that read as a tiny indistinct blob, and the whole-island overview
// already exists as the 2D Minimap, ui/Minimap.tsx). Sitting ~55° below the
// horizontal (atan2(HEIGHT, DIST)) keeps building sides, the path ahead and
// a slice of horizon all in frame, and — unlike a near-vertical shot — is
// nowhere near the straight-down singularity of THREE's camera-up
// convention, so the view's roll stays rock-steady while walking. DIST and
// HEIGHT scale together with the zoom factor so a zoom is a clean dolly
// along the view axis with the angle preserved.
const BIRDSEYE_DIST = 42
const BIRDSEYE_HEIGHT = 60
const BIRDSEYE_LOOK_LEAD = 14
const BIRDSEYE_LOOK_HEIGHT = 2
// Gentler than the chase cam's follow — the pivot radius here is large, so
// the chase damping would make a quick character turn swing the camera in a
// wide lurch.
const BIRDSEYE_DAMPING = 3

const desired = new Vector3()
const lookTarget = new Vector3()
const forward = new Vector3()

function applyCollisionDefense(pos: Vector3): void {
  const groundClearance = getTerrainHeight(pos.x, pos.z) + 1.4
  if (pos.y < groundClearance) pos.y = groundClearance

  for (const collider of getStructureColliders()) {
    const dx = pos.x - collider.x
    const dz = pos.z - collider.z
    const dist = Math.hypot(dx, dz)
    const minDist = collider.radius + CAMERA_CLEARANCE
    if (dist < minDist && dist > 0.001) {
      const push = minDist / dist
      pos.x = collider.x + dx * push
      pos.z = collider.z + dz * push
    }
  }
}

/** Third-person chase camera (primary), plus a collision-aware drag-to-orbit
 * mode and a character-following top-down mode (cameraMode.ts) — the same
 * three-mode scheme as nightIsland's CameraRig. Grounds and pushes itself
 * out of every registered structure footprint each frame. The character
 * itself (Character.tsx) walks in world space regardless of which of these
 * is active, so switching camera mode never affects movement. */
export function CameraRig() {
  const { camera, gl } = useThree()
  const initialized = useRef(false)

  useEffect(() => initCameraZoomControls(), [])

  useEffect(() => {
    setDefaultPitch(Math.atan2(CAM_HEIGHT, CAM_DISTANCE))
    return initCameraModeControls(gl.domElement)
  }, [gl])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    forward.set(Math.sin(characterState.yaw), 0, Math.cos(characterState.yaw))

    if (cameraModeState.mode === 'topdown') {
      const f = cameraZoomState.factor
      desired.set(
        characterState.position.x - forward.x * BIRDSEYE_DIST * f,
        characterState.position.y + BIRDSEYE_HEIGHT * f,
        characterState.position.z - forward.z * BIRDSEYE_DIST * f,
      )
      lookTarget.set(
        characterState.position.x + forward.x * BIRDSEYE_LOOK_LEAD,
        characterState.position.y + BIRDSEYE_LOOK_HEIGHT,
        characterState.position.z + forward.z * BIRDSEYE_LOOK_LEAD,
      )
    } else if (cameraModeState.mode === 'orbit') {
      const distance = CAM_DISTANCE * cameraZoomState.factor
      const horizontal = distance * Math.cos(cameraModeState.orbitPitch)
      const height = distance * Math.sin(cameraModeState.orbitPitch)
      desired.set(
        characterState.position.x - Math.sin(cameraModeState.orbitYaw) * horizontal,
        characterState.position.y + height,
        characterState.position.z - Math.cos(cameraModeState.orbitYaw) * horizontal,
      )
      applyCollisionDefense(desired)
      lookTarget.set(characterState.position.x, characterState.position.y + LOOK_HEIGHT, characterState.position.z)
    } else {
      desired.set(
        characterState.position.x - forward.x * CAM_DISTANCE * cameraZoomState.factor,
        characterState.position.y + CAM_HEIGHT * cameraZoomState.factor,
        characterState.position.z - forward.z * CAM_DISTANCE * cameraZoomState.factor,
      )
      applyCollisionDefense(desired)
      lookTarget.set(
        characterState.position.x + forward.x * LOOK_LEAD,
        characterState.position.y + LOOK_HEIGHT,
        characterState.position.z + forward.z * LOOK_LEAD,
      )
    }

    if (!initialized.current) {
      camera.position.copy(desired)
      initialized.current = true
    } else if (cameraModeState.snapPending) {
      // An explicit mode change (reset, top-down toggle) should feel
      // instant, not eased over the chase cam's damping window — the
      // ordinary per-frame follow below stays fully damped either way.
      camera.position.copy(desired)
      cameraModeState.snapPending = false
    } else {
      const damping = cameraModeState.mode === 'topdown' ? BIRDSEYE_DAMPING : DAMPING
      const alpha = 1 - Math.exp(-damping * dt)
      camera.position.lerp(desired, alpha)
    }
    camera.lookAt(lookTarget)
  })

  return null
}
