import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { isPenguinAtSummit, penguinState } from './penguinState'
import { getTerrainHeight } from './terrainHeight'
import { getStructureColliders } from './structureColliders'
import { cameraModeState, setDefaultPitch, initCameraModeControls } from './cameraMode'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'
import { districts } from './districtLayout'
import { LAGOON_CENTER, MOUNTAIN_CENTER, SPAWN_POINT, SUMMIT_POINT } from './islandConfig'
import { useGameStore } from '../../store/useGameStore'

const CAM_HEIGHT = 5.4
const CAM_DISTANCE = 12.2
const LOOK_LEAD = 5.8
const LOOK_HEIGHT = 3.5
const DAMPING = 4.6
const CAMERA_CLEARANCE = 1.6

const SUMMIT_CAM_HEIGHT = 6.8
const SUMMIT_CAM_DISTANCE = 16.4
const SUMMIT_LOOK_LEAD = 15.0
const SUMMIT_LOOK_HEIGHT = 2.4

const BIRDSEYE_DIST = 44
const BIRDSEYE_HEIGHT = 62
const BIRDSEYE_LOOK_LEAD = 14
const BIRDSEYE_LOOK_HEIGHT = 2
const BIRDSEYE_DAMPING = 3

const SHOWCASE_DAMPING = 2.8
const INTRO_DURATION = 2.2

const INTRO_START_POS = new Vector3(
  SPAWN_POINT[0] + 22,
  getTerrainHeight(SPAWN_POINT[0], SPAWN_POINT[1]) + 21,
  SPAWN_POINT[1] - 20,
)
const INTRO_START_LOOK = new Vector3(42, 18, 44)

const desired = new Vector3()
const lookTarget = new Vector3()
const currentLook = new Vector3()
const forward = new Vector3()
const introPos = new Vector3()
const introLook = new Vector3()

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

export function CameraRig() {
  const { camera, gl } = useThree()
  const initialized = useRef(false)

  useEffect(() => initCameraZoomControls(), [])

  useEffect(() => {
    setDefaultPitch(Math.atan2(CAM_HEIGHT, CAM_DISTANCE))
    return initCameraModeControls(gl.domElement)
  }, [gl])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const openSectionId = useGameStore.getState().openSectionId
    const activeLandmark = openSectionId ? districts.find((d) => d.id === openSectionId) : undefined
    const onSummit = isPenguinAtSummit()

    if (activeLandmark) {
      cameraModeState.introActive = false
      // Cinematic landmark showcase: frame the active structure from the lagoon-facing arc
      // looking gently upward across the monument toward the Aurora Australis horizon.
      const [lx, lz] = activeLandmark.position
      const ly = getTerrainHeight(lx, lz)
      const toLagoonX = LAGOON_CENTER[0] - lx
      const toLagoonZ = LAGOON_CENTER[1] - lz
      const baseAngle = Math.atan2(toLagoonX, toLagoonZ)
      const sway = Math.sin(clock.elapsedTime * 0.2) * 0.18
      const angle = baseAngle + sway
      const dist = Math.max(20, activeLandmark.triggerRadius * 1.45)

      desired.set(
        lx + Math.sin(angle) * dist,
        ly + 9.2,
        lz + Math.cos(angle) * dist,
      )
      applyCollisionDefense(desired)
      lookTarget.set(lx, ly + 4.8, lz)
    } else {
      forward.set(Math.sin(penguinState.yaw), 0, Math.cos(penguinState.yaw))

      if (cameraModeState.mode === 'topdown') {
        const f = cameraZoomState.factor
        desired.set(
          penguinState.position.x - forward.x * BIRDSEYE_DIST * f,
          penguinState.position.y + BIRDSEYE_HEIGHT * f,
          penguinState.position.z - forward.z * BIRDSEYE_DIST * f,
        )
        lookTarget.set(
          penguinState.position.x + forward.x * BIRDSEYE_LOOK_LEAD,
          penguinState.position.y + BIRDSEYE_LOOK_HEIGHT,
          penguinState.position.z + forward.z * BIRDSEYE_LOOK_LEAD,
        )
      } else if (cameraModeState.mode === 'aurora') {
        // Low-angle celestial framing: tilts upward across the penguin toward the Alps & Aurora sky
        const sway = Math.sin(clock.elapsedTime * 0.18) * 0.16
        const angle = penguinState.yaw + Math.PI + sway
        const dist = 9.5 * cameraZoomState.factor
        desired.set(
          penguinState.position.x + Math.sin(angle) * dist,
          penguinState.position.y + 1.85,
          penguinState.position.z + Math.cos(angle) * dist,
        )
        applyCollisionDefense(desired)
        lookTarget.set(-20, 42, 160)
      } else if (cameraModeState.mode === 'orbit') {
        const baseDist = onSummit ? SUMMIT_CAM_DISTANCE : CAM_DISTANCE
        const distance = baseDist * cameraZoomState.factor
        const horizontal = distance * Math.cos(cameraModeState.orbitPitch)
        const height = distance * Math.sin(cameraModeState.orbitPitch)
        desired.set(
          penguinState.position.x - Math.sin(cameraModeState.orbitYaw) * horizontal,
          penguinState.position.y + height + (onSummit ? 1.8 : 0),
          penguinState.position.z - Math.cos(cameraModeState.orbitYaw) * horizontal,
        )
        cameraModeState.chaseYaw = cameraModeState.orbitYaw
        applyCollisionDefense(desired)
        if (onSummit) {
          // 360° sweeping horizon look from the Summit Terrace across island & distant ocean
          lookTarget.set(
            penguinState.position.x + Math.sin(cameraModeState.orbitYaw) * SUMMIT_LOOK_LEAD,
            penguinState.position.y + SUMMIT_LOOK_HEIGHT,
            penguinState.position.z + Math.cos(cameraModeState.orbitYaw) * SUMMIT_LOOK_LEAD,
          )
        } else {
          lookTarget.set(penguinState.position.x, penguinState.position.y + LOOK_HEIGHT, penguinState.position.z)
        }
      } else {
        // Keep chaseYaw rock-steady during diagonal/lateral/reverse manual movement so
        // holding top-right glides in a straight diagonal line with zero spinning.
        if (!cameraModeState.lockChaseYaw) {
          let diff = penguinState.yaw - cameraModeState.chaseYaw
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          const alignRate = cameraModeState.manualMoveActive ? 1.6 : 2.6
          cameraModeState.chaseYaw += diff * Math.min(1, dt * alignRate)
        }
        const chaseFwdX = Math.sin(cameraModeState.chaseYaw)
        const chaseFwdZ = Math.cos(cameraModeState.chaseYaw)
        const climbingSlope =
          !onSummit &&
          penguinState.position.y > 12 &&
          Math.hypot(penguinState.position.x - MOUNTAIN_CENTER[0], penguinState.position.z - MOUNTAIN_CENTER[1]) < 95
        const climbBlend = climbingSlope ? Math.min(1, (penguinState.position.y - 12) / 28) : 0
        const dist = (onSummit ? SUMMIT_CAM_DISTANCE : CAM_DISTANCE + climbBlend * 1.4) * cameraZoomState.factor
        const h = (onSummit ? SUMMIT_CAM_HEIGHT : CAM_HEIGHT + climbBlend * 1.8) * cameraZoomState.factor
        const lead = onSummit ? SUMMIT_LOOK_LEAD : LOOK_LEAD + climbBlend * 4.5
        const lh = onSummit ? SUMMIT_LOOK_HEIGHT : LOOK_HEIGHT + climbBlend * 5.2
        desired.set(
          penguinState.position.x - chaseFwdX * dist,
          penguinState.position.y + h,
          penguinState.position.z - chaseFwdZ * dist,
        )
        applyCollisionDefense(desired)
        if (climbingSlope) {
          const sx = SUMMIT_POINT[0] - penguinState.position.x
          const sz = SUMMIT_POINT[1] - penguinState.position.z
          const sd = Math.hypot(sx, sz) || 1
          const upX = penguinState.position.x + (chaseFwdX * 0.65 + (sx / sd) * 0.35) * lead
          const upZ = penguinState.position.z + (chaseFwdZ * 0.65 + (sz / sd) * 0.35) * lead
          lookTarget.set(upX, penguinState.position.y + lh, upZ)
        } else {
          lookTarget.set(
            penguinState.position.x + chaseFwdX * lead,
            penguinState.position.y + lh,
            penguinState.position.z + chaseFwdZ * lead,
          )
        }
      }
    }

    if (cameraModeState.introActive && !activeLandmark) {
      const p = Math.min(1, cameraModeState.introProgress + dt / INTRO_DURATION)
      cameraModeState.introProgress = p
      const ease = p * p * (3 - 2 * p)

      introPos.copy(INTRO_START_POS).lerp(desired, ease)
      introLook.copy(INTRO_START_LOOK).lerp(lookTarget, ease)

      if (!initialized.current) {
        camera.position.copy(introPos)
        currentLook.copy(introLook)
        initialized.current = true
      } else {
        camera.position.copy(introPos)
        currentLook.copy(introLook)
      }

      if (p >= 1) {
        cameraModeState.introActive = false
      }
    } else if (!initialized.current) {
      camera.position.copy(desired)
      currentLook.copy(lookTarget)
      initialized.current = true
    } else if (cameraModeState.snapPending && !activeLandmark) {
      camera.position.copy(desired)
      currentLook.copy(lookTarget)
      cameraModeState.snapPending = false
    } else {
      const damping = activeLandmark
        ? SHOWCASE_DAMPING
        : cameraModeState.mode === 'topdown' || cameraModeState.mode === 'aurora'
          ? BIRDSEYE_DAMPING
          : DAMPING
      const alpha = 1 - Math.exp(-damping * dt)
      camera.position.lerp(desired, alpha)
      currentLook.lerp(lookTarget, alpha)
    }
    camera.lookAt(currentLook)
  })

  return null
}
