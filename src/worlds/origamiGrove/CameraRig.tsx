import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { cancelArrivalIntro, shortestAngleDiff, travelerState } from './travelerState'
import { useOrigamiStore } from './origamiStore'
import { useGameStore } from '../../store/useGameStore'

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
    const mode = useOrigamiStore.getState().cameraMode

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

    // Chase camera tracks directly behind character heading (+ temporary mouse look offset!)
    const desiredCamYaw = travelerState.yaw + Math.PI + travelerState.orbitYawOffset
    if (travelerState.snapCameraPending) {
      travelerState.cameraYaw = desiredCamYaw
    } else {
      travelerState.cameraYaw += shortestAngleDiff(travelerState.cameraYaw, desiredCamYaw) * (1 - Math.exp(-6.2 * dt))
    }

    const dist = travelerState.cameraDistance
    const pitch = travelerState.cameraPitch
    const yaw = travelerState.cameraYaw

    const offsetH = Math.cos(pitch) * dist
    const offsetY = Math.sin(pitch) * dist + 2.8

    tmpDesiredCam.set(
      travelerState.x + Math.sin(yaw) * offsetH,
      travelerState.y + offsetY,
      travelerState.z + Math.cos(yaw) * offsetH,
    )
    // Look ahead slightly in the exact direction the character points!
    tmpTargetPos.set(
      travelerState.x + Math.sin(travelerState.yaw) * 5.2,
      travelerState.y + 3.1,
      travelerState.z + Math.cos(travelerState.yaw) * 5.2,
    )

    if (travelerState.snapCameraPending) {
      travelerState.snapCameraPending = false
      camera.position.copy(tmpDesiredCam)
      lookAtRef.current.copy(tmpTargetPos)
    } else {
      camera.position.lerp(tmpDesiredCam, 1 - Math.exp(-7.0 * dt))
      lookAtRef.current.lerp(tmpTargetPos, 1 - Math.exp(-9.0 * dt))
    }
    camera.lookAt(lookAtRef.current)
  })

  return null
}
