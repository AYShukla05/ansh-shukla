import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, Vector3 } from 'three'
import { characterState } from './characterState'
import { getTerrainHeight } from './terrainHeight'
import { getStructureColliders } from './structureColliders'
import {
  cameraIntroState,
  cameraModeState,
  cancelCameraIntro,
  setDefaultPitch,
  initCameraModeControls,
} from './cameraMode'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { useGameStore } from '../../store/useGameStore'

const CAM_HEIGHT = 6.2
const CAM_DISTANCE = 10.5
const LOOK_LEAD = 4
const LOOK_HEIGHT = 3
const DAMPING = 4.4
const CAMERA_CLEARANCE = 1.6

const BIRDSEYE_DIST = 42
const BIRDSEYE_HEIGHT = 60
const BIRDSEYE_LOOK_LEAD = 10
const BIRDSEYE_LOOK_HEIGHT = 2
const BIRDSEYE_DAMPING = 3.2

const FIRST_PERSON_EYE_Y = 1.85
const INTRO_DURATION = 4.2

const desired = new Vector3()
const lookTarget = new Vector3()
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
      const penetration = minDist - dist
      // Blend gentle upward lift with cushioned radial clearance so walls glide instead of snap
      pos.y += Math.min(4.5, penetration * 0.45)
      const push = (dist + penetration * 0.7) / dist
      pos.x = collider.x + dx * push
      pos.z = collider.z + dz * push
    }
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Four-mode camera rig with a scenic arrival flyover from Cake Mountain past
 *  the arriving Ansh Express train & Welcome Arch when the world opens. */
export function CameraRig() {
  const { camera, gl } = useThree()
  const initialized = useRef(false)

  const introCurves = useMemo(() => {
    const spawnGroundY = getTerrainHeight(SPAWN_POINT[0], SPAWN_POINT[1])
    const fx = Math.sin(SPAWN_YAW)
    const fz = Math.cos(SPAWN_YAW)
    const endPos = new Vector3(
      SPAWN_POINT[0] - fx * CAM_DISTANCE,
      spawnGroundY + CAM_HEIGHT,
      SPAWN_POINT[1] - fz * CAM_DISTANCE,
    )
    const endLook = new Vector3(
      SPAWN_POINT[0] + fx * LOOK_LEAD,
      spawnGroundY + LOOK_HEIGHT,
      SPAWN_POINT[1] + fz * LOOK_LEAD,
    )

    const posCurve = new CatmullRomCurve3(
      [
        new Vector3(-106, 84, 148),
        new Vector3(44, 42, 36),
        new Vector3(172, 13, -48),
        new Vector3(198, 9.5, -24),
        endPos,
      ],
      false,
      'catmullrom',
      0.45,
    )

    const lookCurve = new CatmullRomCurve3(
      [
        new Vector3(-30, 32, 44),
        new Vector3(118, 13, -18),
        new Vector3(180, 5.5, -26),
        new Vector3(166, 8.2, -16),
        endLook,
      ],
      false,
      'catmullrom',
      0.45,
    )

    return { posCurve, lookCurve }
  }, [])

  useEffect(() => initCameraZoomControls(), [])

  useEffect(() => {
    setDefaultPitch(Math.atan2(CAM_HEIGHT, CAM_DISTANCE))
    return initCameraModeControls(gl.domElement)
  }, [gl])

  useEffect(() => {
    const abortOnInput = () => {
      if (cameraIntroState.active) cancelCameraIntro()
    }
    const dom = gl.domElement
    dom.addEventListener('pointerdown', abortOnInput)
    window.addEventListener('keydown', abortOnInput)
    window.addEventListener('wheel', abortOnInput, { passive: true })
    return () => {
      dom.removeEventListener('pointerdown', abortOnInput)
      window.removeEventListener('keydown', abortOnInput)
      window.removeEventListener('wheel', abortOnInput)
    }
  }, [gl])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    // Cinematic train-arrival flyover across Cake Mountain -> central valley -> Arrival Station
    if (cameraIntroState.active && !cameraIntroState.completed) {
      if (useGameStore.getState().appReady) {
        cameraIntroState.elapsed += dt
      }
      const rawT = Math.min(1, cameraIntroState.elapsed / INTRO_DURATION)
      const easedT = easeInOutCubic(rawT)
      introCurves.posCurve.getPointAt(easedT, introPos)
      introCurves.lookCurve.getPointAt(easedT, introLook)
      camera.position.copy(introPos)
      camera.lookAt(introLook)
      initialized.current = true
      if (rawT >= 1) {
        cameraIntroState.active = false
        cameraIntroState.completed = true
        cameraModeState.snapPending = false
      }
      return
    }

    forward.set(Math.sin(characterState.yaw), 0, Math.cos(characterState.yaw))

    if (cameraModeState.mode === 'firstperson') {
      const lookYaw = cameraModeState.orbitYaw
      const lookPitch = cameraModeState.orbitPitch
      const cosP = Math.cos(lookPitch)
      desired.set(
        characterState.position.x + Math.sin(lookYaw) * 0.28,
        characterState.position.y + FIRST_PERSON_EYE_Y,
        characterState.position.z + Math.cos(lookYaw) * 0.28,
      )
      lookTarget.set(
        desired.x + Math.sin(lookYaw) * cosP * 14,
        desired.y + Math.sin(lookPitch) * 14,
        desired.z + Math.cos(lookYaw) * cosP * 14,
      )
      camera.position.copy(desired)
      cameraModeState.snapPending = false
      camera.lookAt(lookTarget)
      return
    }

    if (cameraModeState.mode === 'topdown') {
      const f = cameraZoomState.factor
      const bx = Math.sin(cameraModeState.birdYaw)
      const bz = Math.cos(cameraModeState.birdYaw)
      desired.set(
        characterState.position.x - bx * BIRDSEYE_DIST * f,
        characterState.position.y + BIRDSEYE_HEIGHT * f,
        characterState.position.z - bz * BIRDSEYE_DIST * f,
      )
      lookTarget.set(
        characterState.position.x + bx * BIRDSEYE_LOOK_LEAD,
        characterState.position.y + BIRDSEYE_LOOK_HEIGHT,
        characterState.position.z + bz * BIRDSEYE_LOOK_LEAD,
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
      lookTarget.set(
        characterState.position.x,
        characterState.position.y + LOOK_HEIGHT,
        characterState.position.z,
      )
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
