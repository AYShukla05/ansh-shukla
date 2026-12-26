import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { useGameStore } from '../../store/useGameStore'
import {
  BIRDSEYE_CENTER_X,
  BIRDSEYE_CENTER_Z,
  BIRDSEYE_MAX_DIST,
  BIRDSEYE_MAX_PITCH,
  BIRDSEYE_MIN_DIST,
  BIRDSEYE_MIN_PITCH,
  cameraModeState,
  cancelArrivalIntro,
} from './cameraMode'
import { elephantState } from './elephantState'
import { toyTrainState } from './GrandIndiaWonders'
import { useRoyalStore } from './royalStore'
import { SCENIC_VISTAS } from './scenicVistas'
import { CAMERA_OBSTACLES } from './structureColliders'
import { getTerrainHeight } from './terrainHeight'
import { royalTourWalkState } from './tour'

const tmpDesired = new Vector3()
const tmpLook = new Vector3()

export function CameraRig() {
  const { camera, gl } = useThree()
  const smoothedLook = useRef(new Vector3(0, 3.2, 50))
  const draggingRef = useRef(false)
  const activePointerIdRef = useRef<number | null>(null)
  const lastXRef = useRef(0)
  const lastYRef = useRef(0)
  const reelClockRef = useRef(0)
  const reelIdxRef = useRef(-1)
  const prevFollowTrainRef = useRef(false)
  const safeDistFactorRef = useRef(1.0)

  useEffect(() => {
    const dom = gl.domElement
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      if (activePointerIdRef.current !== null) return
      activePointerIdRef.current = e.pointerId
      draggingRef.current = true
      cameraModeState.userDragging = true
      cameraModeState.recenterPending = false
      lastXRef.current = e.clientX
      lastYRef.current = e.clientY
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || e.pointerId !== activePointerIdRef.current) return
      const dx = e.clientX - lastXRef.current
      const dy = e.clientY - lastYRef.current
      lastXRef.current = e.clientX
      lastYRef.current = e.clientY
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        cancelArrivalIntro()
        const st = useRoyalStore.getState()
        if (st.reelActive) st.setReelActive(false)
        if (st.followTrain) st.setFollowTrain(false)
      }
      if (cameraModeState.mode === 'birdseye') {
        cameraModeState.birdYaw -= dx * 0.0052
        cameraModeState.birdPitch = Math.max(
          BIRDSEYE_MIN_PITCH,
          Math.min(BIRDSEYE_MAX_PITCH, cameraModeState.birdPitch + dy * 0.0045),
        )
        return
      }
      cameraModeState.orbitYaw -= dx * 0.0055
      cameraModeState.moveRefYaw = cameraModeState.orbitYaw
      cameraModeState.orbitPitch = Math.max(
        0.12,
        Math.min(0.82, cameraModeState.orbitPitch + dy * 0.0045),
      )
    }
    const onPointerUp = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return
      draggingRef.current = false
      activePointerIdRef.current = null
      cameraModeState.userDragging = false
    }
    const onWheel = (e: WheelEvent) => {
      if (useGameStore.getState().openSectionId) return
      if (cameraModeState.mode === 'birdseye') {
        cameraModeState.birdDistance = Math.max(
          BIRDSEYE_MIN_DIST,
          Math.min(BIRDSEYE_MAX_DIST, cameraModeState.birdDistance + e.deltaY * 0.14),
        )
        return
      }
      cameraModeState.orbitDistance = Math.max(
        10,
        Math.min(48, cameraModeState.orbitDistance + e.deltaY * 0.018),
      )
    }
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
      cameraModeState.userDragging = false
    }
  }, [gl])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const store = useRoyalStore.getState()

    // 1. Live Himalayan Toy Train chase camera
    if (store.followTrain) {
      const tx = toyTrainState.position.x
      const ty = toyTrainState.position.y
      const tz = toyTrainState.position.z
      const tyaw = toyTrainState.yaw
      const leadDir = Math.sin(tyaw) >= 0 ? 1 : -1
      tmpDesired.set(
        tx + leadDir * 14,
        ty + 6.5,
        tz + 26,
      )
      tmpLook.set(tx + leadDir * 4, ty + 1.4, tz)
      if (!prevFollowTrainRef.current) {
        camera.position.copy(tmpDesired)
        smoothedLook.current.copy(tmpLook)
        prevFollowTrainRef.current = true
      } else {
        camera.position.lerp(tmpDesired, Math.min(1, dt * 4.5))
        smoothedLook.current.lerp(tmpLook, Math.min(1, dt * 5.2))
      }
      camera.lookAt(smoothedLook.current)
      return
    }
    prevFollowTrainRef.current = false

    // 2. Passive Cinema Reel smoothly orbiting curated Scenic Vistas
    if (store.reelActive) {
      reelClockRef.current += dt
      const slot = Math.floor(reelClockRef.current / 6.5) % SCENIC_VISTAS.length
      const v = SCENIC_VISTAS[slot]
      if (slot !== reelIdxRef.current) {
        reelIdxRef.current = slot
        store.setActiveVista(v)
      }
      const subT = (reelClockRef.current % 6.5) / 6.5
      const panYaw = v.facingYaw + (subT - 0.5) * 0.42
      const dist = v.orbitDistance + 4
      const baseY = Math.max(0, getTerrainHeight(v.elephantX, v.elephantZ))
      tmpDesired.set(
        v.elephantX - Math.sin(panYaw) * Math.cos(v.orbitPitch) * dist,
        Math.max(baseY + 4.5, baseY + 3.2 + Math.sin(v.orbitPitch) * dist + 2.2),
        v.elephantZ - Math.cos(panYaw) * Math.cos(v.orbitPitch) * dist,
      )
      tmpLook.set(
        v.elephantX + Math.sin(v.facingYaw) * 14,
        baseY + 4.2,
        v.elephantZ + Math.cos(v.facingYaw) * 14,
      )
      camera.position.lerp(tmpDesired, Math.min(1, dt * 1.4))
      smoothedLook.current.lerp(tmpLook, Math.min(1, dt * 1.8))
      camera.lookAt(smoothedLook.current)
      return
    }
    reelIdxRef.current = -1

    // 3. 5-second elevated sweeping arrival reveal framing Himalayas, Toy Train viaduct, and monuments
    if (cameraModeState.introActive) {
      const elapsed = (performance.now() - cameraModeState.introStartedAt) / 1000
      if (elapsed >= 5.0) {
        cameraModeState.introActive = false
      } else {
        const t = elapsed / 5.0
        const ease = 1 - Math.pow(1 - t, 3)
        const arc = Math.sin((1 - ease) * Math.PI * 0.58)
        tmpDesired.set(
          arc * 28,
          21.5 - ease * 12.6,
          elephantState.position.z + 28 - ease * 8,
        )
        tmpLook.set(
          -arc * 10,
          7.2 - ease * 2.8,
          -62 + ease * 104,
        )
        camera.position.lerp(tmpDesired, Math.min(1, dt * 3.8))
        smoothedLook.current.lerp(tmpLook, Math.min(1, dt * 3.8))
        camera.lookAt(smoothedLook.current)
        return
      }
    }

    // 4. Elevated Bird's-Eye View framing the full India subcontinent (orbitable & zoomable)
    if (cameraModeState.mode === 'birdseye') {
      const bDist = cameraModeState.birdDistance
      const bPitch = cameraModeState.birdPitch
      const bYaw = cameraModeState.birdYaw
      const bx = BIRDSEYE_CENTER_X - Math.sin(bYaw) * Math.cos(bPitch) * bDist
      const bz = BIRDSEYE_CENTER_Z - Math.cos(bYaw) * Math.cos(bPitch) * bDist
      const by = Math.max(46, Math.sin(bPitch) * bDist + 10)
      tmpDesired.set(bx, by, bz)
      tmpLook.set(BIRDSEYE_CENTER_X, 2.0, BIRDSEYE_CENTER_Z)
      if (cameraModeState.snapPending) {
        camera.position.copy(tmpDesired)
        smoothedLook.current.copy(tmpLook)
        cameraModeState.snapPending = false
      } else {
        camera.position.lerp(tmpDesired, Math.min(1, dt * 4.2))
        smoothedLook.current.lerp(tmpLook, Math.min(1, dt * 4.8))
      }
      camera.lookAt(smoothedLook.current)
      return
    }

    // Smoothly swing follow camera behind the elephant during laptop keyboard steering/driving,
    // click-to-walk, guided tours, or explicit Follow toggle. On mobile touch joystick drags,
    // keep orbitYaw steady so holding a diagonal glides cleanly with zero circular spinning.
    const isKeyboardFollowActive =
      cameraModeState.manualMoveActive &&
      cameraModeState.lastInputSource === 'keyboard' &&
      (cameraModeState.manualForwardInput > 0.05 || Math.abs(cameraModeState.manualTurnInput) > 0.05)

    const autoAlignCamera =
      cameraModeState.mode === 'follow' &&
      !draggingRef.current &&
      (isKeyboardFollowActive ||
        (!cameraModeState.manualMoveActive &&
          (elephantState.hasWalkTarget || royalTourWalkState.active || cameraModeState.recenterPending)))

    if (autoAlignCamera) {
      let diff = elephantState.yaw - cameraModeState.orbitYaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      const followRate = isKeyboardFollowActive ? 3.2 : 2.6
      cameraModeState.orbitYaw += diff * Math.min(1, dt * followRate)
      if (Math.abs(diff) < 0.015 && cameraModeState.recenterPending) {
        cameraModeState.orbitYaw = elephantState.yaw
        cameraModeState.recenterPending = false
      }
      cameraModeState.moveRefYaw = cameraModeState.orbitYaw
    }

    const isGliding = store.rideMode === 'peacock'
    const isCamel = store.rideMode === 'camel'
    const dist = cameraModeState.orbitDistance + (isGliding ? 3 : 0)
    const pitch = cameraModeState.orbitPitch
    const speedRatio = Math.min(1, Math.abs(elephantState.speed) / 16)
    const camelSideOffset = isCamel && cameraModeState.mode === 'follow' && !draggingRef.current ? 0.24 : 0
    const effectiveYaw = cameraModeState.orbitYaw + camelSideOffset
    const backX = -Math.sin(effectiveYaw) * Math.cos(pitch) * dist
    const backZ = -Math.cos(effectiveYaw) * Math.cos(pitch) * dist
    const strideSway =
      store.rideMode === 'elephant' ? Math.sin(performance.now() * 0.0055) * 0.14 * speedRatio : 0
    const upY = 2.6 + Math.sin(pitch) * dist + strideSway

    const targetX = elephantState.position.x
    const targetY = elephantState.position.y + (isGliding ? 2.2 : 3.4)
    const targetZ = elephantState.position.z
    const desiredCamX = targetX + backX
    const desiredCamY = Math.max(getTerrainHeight(targetX + backX, targetZ + backZ) + 2.6, elephantState.position.y + upY)
    const desiredCamZ = targetZ + backZ

    // Spring-arm ray-march occlusion check: pull camera gracefully forward whenever a temple,
    // pillar, or mountain ridge crosses between character and camera.
    let bestFactor = 1.0
    const samples = 10
    for (let s = 1; s <= samples; s++) {
      const f = s / samples
      const px = targetX + (desiredCamX - targetX) * f
      const py = targetY + (desiredCamY - targetY) * f
      const pz = targetZ + (desiredCamZ - targetZ) * f

      // Avoid terrain intersection along the camera sightline
      const groundAtP = getTerrainHeight(px, pz) + 1.8
      if (py < groundAtP && f < bestFactor) {
        bestFactor = Math.max(0.28, f - 0.08)
        break
      }

      // Avoid every major monument cylinder / spire volume
      for (const obs of CAMERA_OBSTACLES) {
        if (py > obs.h + 1.4) continue
        const dx = px - obs.x
        const dz = pz - obs.z
        if (dx * dx + dz * dz < (obs.r + 1.4) * (obs.r + 1.4)) {
          // Only trigger if the character itself isn't already standing right inside the margin
          const cdx = targetX - obs.x
          const cdz = targetZ - obs.z
          if (cdx * cdx + cdz * cdz > (obs.r * 0.85) * (obs.r * 0.85)) {
            bestFactor = Math.min(bestFactor, Math.max(0.26, f - 0.1))
          }
          break
        }
      }
      if (bestFactor < 1.0) break
    }

    const pullRate = bestFactor < safeDistFactorRef.current ? 10.5 : 3.2
    safeDistFactorRef.current += (bestFactor - safeDistFactorRef.current) * Math.min(1, dt * pullRate)
    const sf = safeDistFactorRef.current

    const finalCamX = targetX + (desiredCamX - targetX) * sf
    const finalCamZ = targetZ + (desiredCamZ - targetZ) * sf
    const liftForClose = (1 - sf) * 2.4
    const finalCamY = Math.max(
      getTerrainHeight(finalCamX, finalCamZ) + 2.3,
      targetY + (desiredCamY - targetY) * sf + liftForClose,
    )

    tmpDesired.set(finalCamX, finalCamY, finalCamZ)
    // Look gently ahead along the camera viewing axis (plus a subtle nudge toward the ride's
    // nose) so walking toward the camera never causes an abrupt downward pitch dip.
    tmpLook.set(
      elephantState.position.x + Math.sin(effectiveYaw) * 4.4 + Math.sin(elephantState.yaw) * 1.1,
      elephantState.position.y + (isGliding ? 1.8 : 4.2),
      elephantState.position.z + Math.cos(effectiveYaw) * 4.4 + Math.cos(elephantState.yaw) * 1.1,
    )

    if (cameraModeState.snapPending) {
      camera.position.copy(tmpDesired)
      smoothedLook.current.copy(tmpLook)
      safeDistFactorRef.current = bestFactor
      cameraModeState.moveRefYaw = cameraModeState.orbitYaw
      cameraModeState.recenterPending = false
      cameraModeState.snapPending = false
    } else {
      camera.position.lerp(tmpDesired, Math.min(1, dt * 6.2))
      smoothedLook.current.lerp(tmpLook, Math.min(1, dt * 7.2))
    }
    camera.lookAt(smoothedLook.current)
  })

  return null
}
