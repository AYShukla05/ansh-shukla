import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { cancelArrivalIntro, shortestAngleDiff, travelerState } from './travelerState'
import { useOrigamiStore } from './origamiStore'
import { useGameStore } from '../../store/useGameStore'
import { getTerrainHeight } from './terrainHeight'
import { glideRingRuntime } from './glideRings'

const tmpTargetPos = new Vector3()
const tmpDesiredCam = new Vector3()

export function CameraRig() {
  const { camera, gl } = useThree()
  const lookAtRef = useRef(new Vector3(0, 8, -20))
  const draggingRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const el = gl.domElement
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return
      draggingRef.current = true
      travelerState.userDragging = true
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return
      if (!useGameStore.getState().controlsEnabled) return
      const dx = e.clientX - lastPointerRef.current.x
      const dy = e.clientY - lastPointerRef.current.y
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
      if (Math.abs(dx) + Math.abs(dy) > 1) cancelArrivalIntro()
      travelerState.orbitYawOffset -= dx * 0.0055
      travelerState.cameraPitch = MathUtils.clamp(
        travelerState.cameraPitch + dy * 0.004,
        0.1,
        1.1,
      )
    }
    const onPointerUp = () => {
      draggingRef.current = false
      travelerState.userDragging = false
    }
    const onWheel = (e: WheelEvent) => {
      if (!useGameStore.getState().controlsEnabled) return
      travelerState.cameraDistance = MathUtils.clamp(
        travelerState.cameraDistance + e.deltaY * 0.015,
        11,
        56,
      )
    }

    el.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    el.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const store = useOrigamiStore.getState()
    const mode = store.cameraMode

    if (camera instanceof PerspectiveCamera) {
      const targetFov =
        mode === 'overview'
          ? 48
          : 50 +
            (travelerState.glideHeld ? 5.0 : 0) +
            (store.speedBoostActive ? 1.5 : 0) +
            glideRingRuntime.pulseEnergy * 4.5
      const nextFov = MathUtils.damp(camera.fov, Math.min(58, targetFov), 4.5, dt)
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov
        camera.updateProjectionMatrix()
      }
    }

    // Brief sweeping postcard intro diagonal across the lagoon -> pagoda -> waterfall!
    if (travelerState.arrivalIntroActive && mode === 'follow') {
      travelerState.arrivalIntroT = Math.min(1, travelerState.arrivalIntroT + dt * 0.48)
      const ease = 1 - Math.pow(1 - travelerState.arrivalIntroT, 3)
      const idealYaw = travelerState.yaw + Math.PI
      const endX = travelerState.x + Math.sin(idealYaw) * travelerState.cameraDistance * Math.cos(travelerState.cameraPitch)
      const endY = travelerState.y + Math.sin(travelerState.cameraPitch) * travelerState.cameraDistance + 2.8
      const endZ = travelerState.z + Math.cos(idealYaw) * travelerState.cameraDistance * Math.cos(travelerState.cameraPitch)

      camera.position.set(
        MathUtils.lerp(-58, endX, ease),
        MathUtils.lerp(24, endY, ease),
        MathUtils.lerp(66, endZ, ease),
      )
      lookAtRef.current.set(
        MathUtils.lerp(4, travelerState.x + Math.sin(travelerState.yaw) * 6, ease),
        MathUtils.lerp(11, travelerState.y + 3.2, ease),
        MathUtils.lerp(-22, travelerState.z + Math.cos(travelerState.yaw) * 6, ease),
      )
      camera.lookAt(lookAtRef.current)
      if (travelerState.arrivalIntroT >= 1) {
        travelerState.arrivalIntroActive = false
        travelerState.cameraYaw = idealYaw
      }
      return
    } else if (travelerState.arrivalIntroActive && mode !== 'follow') {
      travelerState.arrivalIntroActive = false
    }

    if (mode === 'overview') {
      const t = clock.elapsedTime * 0.1
      tmpDesiredCam.set(Math.sin(t) * 98, 62, Math.cos(t) * 98 + 4)
      tmpTargetPos.set(4, 6, -6)
      camera.position.lerp(tmpDesiredCam, 1 - Math.exp(-3.4 * dt))
      lookAtRef.current.lerp(tmpTargetPos, 1 - Math.exp(-4.2 * dt))
      camera.lookAt(lookAtRef.current)
      return
    }

    if (mode === 'orbit' && !draggingRef.current) {
      travelerState.orbitYawOffset += dt * 0.22
    }

    // Keep cameraYaw rock-steady during diagonal/lateral/reverse movement so holding top-right
    // glides straight diagonally with zero circular spinning.
    const desiredCamYaw = travelerState.yaw + Math.PI + travelerState.orbitYawOffset
    if (travelerState.snapCameraPending) {
      travelerState.cameraYaw = desiredCamYaw
    } else if (travelerState.userDragging) {
      travelerState.cameraYaw += shortestAngleDiff(travelerState.cameraYaw, desiredCamYaw) * (1 - Math.exp(-8.0 * dt))
    } else if (!travelerState.lockChaseYaw) {
      const alignRate = travelerState.manualMoveActive ? 1.8 : 4.2
      travelerState.cameraYaw += shortestAngleDiff(travelerState.cameraYaw, desiredCamYaw) * (1 - Math.exp(-alignRate * dt))
    }

    const dist = travelerState.cameraDistance
    const pitch = travelerState.cameraPitch + (travelerState.glideHeld ? -0.04 : 0)
    const yaw = travelerState.cameraYaw

    const offsetH = Math.cos(pitch) * dist
    const offsetY = Math.sin(pitch) * dist + 2.8

    const camX = travelerState.x + Math.sin(yaw) * offsetH
    const camZ = travelerState.z + Math.cos(yaw) * offsetH
    const terrainFloor = getTerrainHeight(camX, camZ) + 2.4
    const camY = Math.max(travelerState.y + offsetY, terrainFloor)

    tmpDesiredCam.set(camX, camY, camZ)
    // Look gently ahead along camera direction when locking diagonals, else character heading
    const lookYaw = travelerState.lockChaseYaw ? yaw + Math.PI : travelerState.yaw
    tmpTargetPos.set(
      travelerState.x + Math.sin(lookYaw) * 4.5,
      travelerState.y + 3.1,
      travelerState.z + Math.cos(lookYaw) * 4.5,
    )

    if (travelerState.snapCameraPending) {
      travelerState.snapCameraPending = false
      camera.position.copy(tmpDesiredCam)
      lookAtRef.current.copy(tmpTargetPos)
    } else {
      camera.position.lerp(tmpDesiredCam, 1 - Math.exp(-7.0 * dt))
      lookAtRef.current.lerp(tmpTargetPos, 1 - Math.exp(-9.0 * dt))
    }
    const postFloor = getTerrainHeight(camera.position.x, camera.position.z) + 2.0
    if (camera.position.y < postFloor) {
      camera.position.y = MathUtils.damp(camera.position.y, postFloor, 14, dt)
    }
    camera.lookAt(lookAtRef.current)
  })

  return null
}
