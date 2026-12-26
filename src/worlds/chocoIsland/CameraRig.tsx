import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three'
import { characterState } from './characterState'
import { getTerrainHeight } from './terrainHeight'
import {
  getMountainTrailHeightAt,
  MID_BALCONIES,
  SLIDE_LANDING,
  SUMMIT_OVERLOOK,
  SUMMIT_SLIDE_CURVE,
} from './mountainTrailLayout'
import { getSolidCircles, getStructureColliders } from './structureColliders'
import {
  cameraIntroState,
  cameraModeState,
  cancelCameraIntro,
  setDefaultPitch,
  initCameraModeControls,
} from './cameraMode'
import { cameraZoomState, initCameraZoomControls } from './cameraZoom'
import { MOUNTAIN_BASE_RADIUS, MOUNTAIN_CENTER, SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore } from './chocoStore'
import {
  clearPostcardCamera,
  getTelescopeEyePosition,
  glideState,
  postcardCameraState,
  slideState,
  TELESCOPE_TARGETS,
} from './navigation'

const CAM_HEIGHT = 6.2
const CAM_DISTANCE = 10.5
const LOOK_LEAD = 4
const LOOK_HEIGHT = 3
const PIVOT_HEIGHT = 2.2
const DAMPING = 7.4
const CHASE_YAW_RATE = 5.4
const CAMERA_CLEARANCE = 1.6

const BIRDSEYE_RADIUS = 325
const BIRDSEYE_LOOK_LEAD = 24
const BIRDSEYE_LOOK_HEIGHT = 44
const BIRDSEYE_DAMPING = 4.2

const FIRST_PERSON_EYE_Y = 1.85
const INTRO_DURATION = 4.2

const MIN_ARM_RATIO = 0.24
const ARM_PULL_IN_RATE = 18
const ARM_PUSH_OUT_RATE = 5.0

const pivot = new Vector3()
const desired = new Vector3()
const desiredOffset = new Vector3()
const lookTarget = new Vector3()
const forward = new Vector3()
const introPos = new Vector3()
const introLook = new Vector3()
const slideBackPt = new Vector3()
const slideTan = new Vector3()
const slideSamplePt = new Vector3()
const slideLookPt = new Vector3()

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2)
  if (diff < 0) diff += Math.PI * 2
  return diff - Math.PI
}

/** Returns the earliest normalized entry parameter t in [0, 1] where the 2D
 *  segment (ax, az) -> (bx, bz) enters circle (cx, cz, r), or 1 if disjoint.
 *  Skips circles that already contain the segment origin (the character). */
function segmentCircleEnterT(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  r: number,
): number {
  const dx = bx - ax
  const dz = bz - az
  const fx = ax - cx
  const fz = az - cz
  const rSq = r * r
  const c = fx * fx + fz * fz - rSq
  if (c <= 0) return 1
  const a = dx * dx + dz * dz
  if (a < 1e-6) return 1
  const b = 2 * (fx * dx + fz * dz)
  if (b >= 0) return 1
  const disc = b * b - 4 * a * c
  if (disc <= 0) return 1
  const t = (-b - Math.sqrt(disc)) / (2 * a)
  return t >= 0 && t < 1 ? t : 1
}

function minGroundAt(x: number, z: number, pad = 1.45): number {
  const trailY = getMountainTrailHeightAt(x, z) ?? -Infinity
  return Math.max(getTerrainHeight(x, z), trailY) + pad
}

/** Computes spring-arm pull-in ratio in [MIN_ARM_RATIO, 1] plus an optional
 *  gentle lift so terrain slopes, boardwalks, buildings, and thick trees never
 *  slip between the camera and the character. */
function computeSpringArm(p: Vector3, target: Vector3): { ratio: number; liftY: number } {
  let ratio = 1
  let liftY = 0
  const dx = target.x - p.x
  const dy = target.y - p.y
  const dz = target.z - p.z
  const segLen = Math.hypot(dx, dz)

  // 1. Line-of-sight terrain & mountain boardwalk clearance
  const samples = 8
  for (let i = 1; i <= samples; i++) {
    const u = i / samples
    const sx = p.x + dx * u
    const sy = p.y + dy * u
    const sz = p.z + dz * u
    const floorY = minGroundAt(sx, sz, 1.35)
    if (sy < floorY) {
      const deficit = floorY - sy
      if (deficit > 3.6 && u < 0.85) {
        // Steep cliff or mountain wall directly behind the character — pull in front of it
        ratio = Math.min(ratio, Math.max(MIN_ARM_RATIO, u - 0.1))
      } else {
        liftY = Math.max(liftY, deficit / Math.max(0.35, u))
      }
    }
  }

  // 2. Solid landmarks & major structure footprints
  if (segLen > 0.5) {
    const pad = 0.75
    const structures = getStructureColliders()
    for (let i = 0; i < structures.length; i++) {
      const col = structures[i]
      if (!col.solid) continue
      const r = col.solidRadius + pad
      const t = segmentCircleEnterT(p.x, p.z, target.x, target.z, col.x, col.z, r)
      if (t < ratio) {
        ratio = Math.max(MIN_ARM_RATIO, t - 0.08)
      }
    }

    // 3. Cottages, castle towers, train cars, mountain dome/side-peaks, and thick trees
    const solids = getSolidCircles()
    for (let i = 0; i < solids.length; i++) {
      const col = solids[i]
      if (col.radius < 1.15) continue
      const r = col.radius + 0.55
      // Quick bounding reject before quadratic check
      const minX = Math.min(p.x, target.x) - r
      const maxX = Math.max(p.x, target.x) + r
      if (col.x < minX || col.x > maxX) continue
      const minZ = Math.min(p.z, target.z) - r
      const maxZ = Math.max(p.z, target.z) + r
      if (col.z < minZ || col.z > maxZ) continue
      const t = segmentCircleEnterT(p.x, p.z, target.x, target.z, col.x, col.z, r)
      if (t < ratio) {
        ratio = Math.max(MIN_ARM_RATIO, t - 0.08)
      }
    }
  }

  return { ratio, liftY: Math.min(6.5, liftY) }
}

function applyEndpointFloorDefense(pos: Vector3): void {
  const floorY = minGroundAt(pos.x, pos.z, 1.4)
  if (pos.y < floorY) pos.y = floorY

  const structures = getStructureColliders()
  for (let i = 0; i < structures.length; i++) {
    const collider = structures[i]
    const dx = pos.x - collider.x
    const dz = pos.z - collider.z
    const dist = Math.hypot(dx, dz)
    const minDist = (collider.solid ? collider.solidRadius : collider.radius * 0.65) + CAMERA_CLEARANCE
    if (dist < minDist && dist > 0.001) {
      const penetration = minDist - dist
      pos.y += Math.min(3.5, penetration * (collider.solid ? 0.35 : 0.2))
    }
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Four-mode camera rig with a scenic arrival flyover, anti-occlusion spring-arm,
 *  curve-locked Rainbow Slide cam, and zero-lag 3/4 Express Sugar-Glide cam. */
export function CameraRig() {
  const { camera, gl } = useThree()
  const initialized = useRef(false)
  const smoothLookRef = useRef(new Vector3(0, 10, 0))
  const smoothOffsetRef = useRef(new Vector3())
  const armRatioRef = useRef(1)
  const wasSlidingRef = useRef(false)
  const wasGlidingRef = useRef(false)
  const lastDragVersionRef = useRef(cameraModeState.dragVersion)
  const vistaRef = useRef({ summit: 0, balcony: 0 })

  const slideCurveLen = useMemo(() => SUMMIT_SLIDE_CURVE.getLength(), [])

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

  useEffect(() => initCameraZoomControls(() => cameraModeState.mode === 'topdown'), [])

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
    const choco = useChocoStore.getState()

    // Release framed postcard vista immediately when the user drags the camera
    if (cameraModeState.dragVersion !== lastDragVersionRef.current) {
      lastDragVersionRef.current = cameraModeState.dragVersion
      if (postcardCameraState.active) clearPostcardCamera()
    }

    const updateFov = (targetFov: number, rate = 5.2) => {
      if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.03) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-rate * dt))
        if (Math.abs(camera.fov - targetFov) <= 0.03) camera.fov = targetFov
        camera.updateProjectionMatrix()
      }
    }

    if (!choco.sliding) wasSlidingRef.current = false
    if (!choco.gliding) wasGlidingRef.current = false

    // Lookout telescope viewfinder with unobstructed curated vantage points
    if (choco.telescopeActive) {
      const target = TELESCOPE_TARGETS[choco.telescopeIndex % TELESCOPE_TARGETS.length]
      const [ex, ey, ez] = target.camPos ?? getTelescopeEyePosition()
      desired.set(ex, ey, ez)
      lookTarget.set(target.lookAt[0], target.lookAt[1], target.lookAt[2])
      const alpha = 1 - Math.exp(-6.8 * dt)
      camera.position.lerp(desired, alpha)
      const minTerrY = getTerrainHeight(camera.position.x, camera.position.z) + 12
      if (camera.position.y < minTerrY) camera.position.y = minTerrY
      const mtnDist = Math.hypot(camera.position.x - MOUNTAIN_CENTER[0], camera.position.z - MOUNTAIN_CENTER[1])
      if (mtnDist < 30 && camera.position.y < 138) camera.position.y = 138
      smoothLookRef.current.lerp(lookTarget, alpha)
      camera.lookAt(smoothLookRef.current)
      updateFov(target.fov, 5.5)
      initialized.current = true
      return
    }

    // Framed postcard vista (from Summit Photo Spot or Telescope Snap Postcard)
    if (choco.postcardMode && postcardCameraState.active) {
      desired.set(postcardCameraState.camX, postcardCameraState.camY, postcardCameraState.camZ)
      lookTarget.set(postcardCameraState.lookX, postcardCameraState.lookY, postcardCameraState.lookZ)
      const alpha = 1 - Math.exp(-5.0 * dt)
      camera.position.lerp(desired, alpha)
      smoothLookRef.current.lerp(lookTarget, alpha)
      camera.lookAt(smoothLookRef.current)
      updateFov(choco.postcardFov, 6.0)
      initialized.current = true
      return
    }

    // Curve-locked follow cam riding cleanly ABOVE the Rainbow Frosting Slide trough
    if (choco.sliding) {
      const t = slideState.curveT
      const followArc = 10.6
      const backFrac = followArc / slideCurveLen
      SUMMIT_SLIDE_CURVE.getTangentAt(t, slideTan).normalize()
      if (t >= backFrac) {
        SUMMIT_SLIDE_CURVE.getPointAt(t - backFrac, slideBackPt)
      } else {
        SUMMIT_SLIDE_CURVE.getPointAt(0, slideBackPt)
        const launchTan = SUMMIT_SLIDE_CURVE.getTangentAt(0).normalize()
        const rem = followArc - t * slideCurveLen
        slideBackPt.addScaledVector(launchTan, -rem)
      }

      const steepBoost = Math.max(0, -slideTan.y) * 2.8
      desired.set(
        slideBackPt.x,
        Math.max(
          slideBackPt.y + 5.8 + steepBoost,
          characterState.position.y + 9.2,
          getTerrainHeight(slideBackPt.x, slideBackPt.z) + 5.5,
        ),
        slideBackPt.z,
      )
      desiredOffset.subVectors(desired, characterState.position)

      if (!wasSlidingRef.current) {
        wasSlidingRef.current = true
        smoothOffsetRef.current.subVectors(camera.position, characterState.position)
        if (smoothOffsetRef.current.y < desiredOffset.y) {
          smoothOffsetRef.current.y = desiredOffset.y
        }
        if (smoothOffsetRef.current.length() > 18) {
          smoothOffsetRef.current.copy(desiredOffset)
        }
      } else {
        smoothOffsetRef.current.lerp(desiredOffset, 1 - Math.exp(-10.5 * dt))
      }

      camera.position.copy(characterState.position).add(smoothOffsetRef.current)

      // Hard post-damp anti-underside guard along the trailing slide span
      const scanStart = Math.max(0, t - 0.16)
      for (let i = 0; i <= 8; i++) {
        const st = scanStart + ((t - scanStart) * i) / 8
        SUMMIT_SLIDE_CURVE.getPointAt(st, slideSamplePt)
        const hd = Math.hypot(camera.position.x - slideSamplePt.x, camera.position.z - slideSamplePt.z)
        if (hd < 6.5) {
          const weight = 1 - hd / 6.5
          const minSlideY = slideSamplePt.y + 2.8 + weight * 3.0
          if (camera.position.y < minSlideY) camera.position.y = minSlideY
        }
      }
      const minTerrY = getTerrainHeight(camera.position.x, camera.position.z) + 4.5
      if (camera.position.y < minTerrY) camera.position.y = minTerrY
      smoothOffsetRef.current.subVectors(camera.position, characterState.position)

      if (t <= 0.88) {
        SUMMIT_SLIDE_CURVE.getPointAt(t + 0.12, slideLookPt)
        lookTarget.set(slideLookPt.x, slideLookPt.y + 0.7, slideLookPt.z)
      } else {
        const endTan = SUMMIT_SLIDE_CURVE.getTangentAt(1).normalize()
        lookTarget.set(SLIDE_LANDING.x + endTan.x * 16, SLIDE_LANDING.y + 1.8, SLIDE_LANDING.z + endTan.z * 16)
      }
      cameraModeState.chaseYaw = characterState.yaw
      smoothLookRef.current.lerp(lookTarget, 1 - Math.exp(-10.0 * dt))
      camera.lookAt(smoothLookRef.current)
      updateFov(63, 4.5)
      initialized.current = true
      return
    }

    // Zero-lag 3/4 hero chase camera framing the mascot riding the cotton-candy cloud
    if (choco.gliding) {
      const flightYaw = glideState.active
        ? Math.atan2(glideState.tx - glideState.sx, glideState.tz - glideState.sz)
        : characterState.yaw
      const fx = Math.sin(flightYaw)
      const fz = Math.cos(flightYaw)
      const rx = fz
      const rz = -fx
      const t = glideState.active ? glideState.t : 0
      const settle = t > 0.76 ? (t - 0.76) / 0.24 : 0
      const smoothSettle = settle * settle * (3 - 2 * settle)
      const behind = 10.6 + smoothSettle * 0.6
      const side = 4.0 * (1 - smoothSettle)
      const above = 4.2 + smoothSettle * 1.4

      desiredOffset.set(-fx * behind + rx * side, above, -fz * behind + rz * side)

      if (!wasGlidingRef.current) {
        wasGlidingRef.current = true
        smoothOffsetRef.current.subVectors(camera.position, characterState.position)
        if (smoothOffsetRef.current.length() > 16) {
          smoothOffsetRef.current.setLength(16)
        }
        smoothLookRef.current.set(
          characterState.position.x + fx * 3.5,
          characterState.position.y + 0.5,
          characterState.position.z + fz * 3.5,
        )
      } else {
        smoothOffsetRef.current.lerp(desiredOffset, 1 - Math.exp(-6.8 * dt))
      }

      camera.position.copy(characterState.position).add(smoothOffsetRef.current)
      camera.position.y = Math.max(camera.position.y, getTerrainHeight(camera.position.x, camera.position.z) + 4.2)
      const mtnDist = Math.hypot(camera.position.x - MOUNTAIN_CENTER[0], camera.position.z - MOUNTAIN_CENTER[1])
      if (mtnDist < 32) camera.position.y = Math.max(camera.position.y, 140)
      smoothOffsetRef.current.subVectors(camera.position, characterState.position)

      lookTarget.set(
        characterState.position.x + fx * 3.8,
        characterState.position.y + 0.45 - (1 - smoothSettle) * 0.25,
        characterState.position.z + fz * 3.8,
      )
      if (glideState.active && settle > 0) {
        const pull = smoothSettle * 0.22
        lookTarget.x += (glideState.tx - lookTarget.x) * pull
        lookTarget.y += (glideState.ty + 2.8 - lookTarget.y) * pull
        lookTarget.z += (glideState.tz - lookTarget.z) * pull
      }
      cameraModeState.chaseYaw = characterState.yaw
      smoothLookRef.current.copy(lookTarget)
      camera.lookAt(smoothLookRef.current)
      updateFov(58, 5.2)
      initialized.current = true
      return
    }

    const px = characterState.position.x
    const py = characterState.position.y
    const pz = characterState.position.z
    const isChase = cameraModeState.mode === 'chase' && !choco.postcardMode
    const inSummit = isChase && py > 88 && Math.hypot(px - SUMMIT_OVERLOOK.x, pz - SUMMIT_OVERLOOK.z) < 24
    const inBalcony =
      isChase &&
      !inSummit &&
      MID_BALCONIES.some((b) => Math.abs(py - b.y) < 4 && Math.hypot(px - b.x, pz - b.z) < b.radius + 1.4)
    const vAlpha = 1 - Math.exp(-2.8 * dt)
    vistaRef.current.summit += ((inSummit ? 1 : 0) - vistaRef.current.summit) * vAlpha
    vistaRef.current.balcony += ((inBalcony ? 1 : 0) - vistaRef.current.balcony) * vAlpha
    const sf = vistaRef.current.summit
    const bf = vistaRef.current.balcony

    updateFov(choco.postcardMode ? choco.postcardFov : 55 + sf * 9 + bf * 5, isChase ? 3.8 : 5.4)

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
      smoothLookRef.current.copy(introLook)
      smoothOffsetRef.current.subVectors(introPos, characterState.position)
      initialized.current = true
      if (rawT >= 1) {
        cameraIntroState.active = false
        cameraIntroState.completed = true
        cameraModeState.snapPending = false
      }
      return
    }

    if (cameraModeState.mode === 'firstperson') {
      const lookYaw = cameraModeState.orbitYaw
      const lookPitch = cameraModeState.orbitPitch
      const cosP = Math.cos(lookPitch)
      desired.set(
        px + Math.sin(lookYaw) * 0.28,
        py + FIRST_PERSON_EYE_Y,
        pz + Math.cos(lookYaw) * 0.28,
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
      const radius = BIRDSEYE_RADIUS * cameraZoomState.birdFactor
      const pitch = cameraModeState.birdPitch
      const horiz = radius * Math.cos(pitch)
      const vert = radius * Math.sin(pitch)
      const bx = Math.sin(cameraModeState.birdYaw)
      const bz = Math.cos(cameraModeState.birdYaw)
      lookTarget.set(
        px + bx * BIRDSEYE_LOOK_LEAD,
        py + BIRDSEYE_LOOK_HEIGHT,
        pz + bz * BIRDSEYE_LOOK_LEAD,
      )
      desired.set(
        lookTarget.x - bx * horiz,
        lookTarget.y + vert,
        lookTarget.z - bz * horiz,
      )
      desired.y = Math.max(desired.y, getTerrainHeight(desired.x, desired.z) + 28)
      const mtnDist = Math.hypot(desired.x - MOUNTAIN_CENTER[0], desired.z - MOUNTAIN_CENTER[1])
      if (mtnDist < MOUNTAIN_BASE_RADIUS * 0.62) {
        desired.y = Math.max(desired.y, 168)
      }
      if (!initialized.current || cameraModeState.snapPending) {
        camera.position.copy(desired)
        cameraModeState.snapPending = false
        initialized.current = true
      } else {
        camera.position.lerp(desired, 1 - Math.exp(-BIRDSEYE_DAMPING * dt))
      }
      smoothOffsetRef.current.subVectors(camera.position, characterState.position)
      smoothLookRef.current.copy(lookTarget)
      camera.lookAt(lookTarget)
      return
    }

    // Orbit or Chase third-person camera with anti-occlusion spring-arm
    pivot.set(px, py + PIVOT_HEIGHT, pz)
    let rawDist = CAM_DISTANCE * cameraZoomState.factor

    if (cameraModeState.mode === 'orbit') {
      const horizontal = rawDist * Math.cos(cameraModeState.orbitPitch)
      const height = rawDist * Math.sin(cameraModeState.orbitPitch)
      desired.set(
        px - Math.sin(cameraModeState.orbitYaw) * horizontal,
        py + height,
        pz - Math.cos(cameraModeState.orbitYaw) * horizontal,
      )
      cameraModeState.chaseYaw = cameraModeState.orbitYaw
      lookTarget.set(px, py + LOOK_HEIGHT, pz)
    } else {
      // Hold chase yaw steady while backing out or holding diagonal/lateral inputs
      if (!characterState.backingUp && !characterState.lockChaseYaw) {
        const diff = shortestAngleDiff(cameraModeState.chaseYaw, characterState.yaw)
        const rate = characterState.speed > 1.5 ? CHASE_YAW_RATE * 0.45 : CHASE_YAW_RATE * 0.25
        cameraModeState.chaseYaw += diff * (1 - Math.exp(-rate * dt))
      }
      forward.set(Math.sin(cameraModeState.chaseYaw), 0, Math.cos(cameraModeState.chaseYaw))
      const chaseDist = (CAM_DISTANCE + sf * 3.1 + bf * 1.4) * cameraZoomState.factor
      const chaseHeight = (CAM_HEIGHT - sf * 0.4 - bf * 0.15) * cameraZoomState.factor
      const lookLead = LOOK_LEAD + sf * 28 + bf * 20
      const lookHeight = LOOK_HEIGHT - sf * 9.8 + bf * 1.6
      rawDist = chaseDist
      desired.set(
        px - forward.x * chaseDist,
        py + chaseHeight,
        pz - forward.z * chaseDist,
      )
      lookTarget.set(
        px + forward.x * lookLead,
        py + lookHeight,
        pz + forward.z * lookLead,
      )
    }

    const { ratio: targetRatio, liftY } = computeSpringArm(pivot, desired)
    const armRate = targetRatio < armRatioRef.current ? ARM_PULL_IN_RATE : ARM_PUSH_OUT_RATE
    armRatioRef.current += (targetRatio - armRatioRef.current) * (1 - Math.exp(-armRate * dt))
    const effRatio = Math.max(MIN_ARM_RATIO, Math.min(1, armRatioRef.current))
    const minPullLift = (1 - effRatio) * Math.min(2.2, rawDist * 0.16)

    desiredOffset.subVectors(desired, pivot).multiplyScalar(effRatio)
    desiredOffset.y += liftY + minPullLift
    desired.copy(pivot).add(desiredOffset)
    applyEndpointFloorDefense(desired)

    if (!initialized.current || cameraModeState.snapPending) {
      camera.position.copy(desired)
      smoothOffsetRef.current.subVectors(desired, pivot)
      cameraModeState.snapPending = false
      initialized.current = true
    } else {
      // Smooth the relative offset around the pivot so sprinting forward never falls behind obstacles
      desiredOffset.subVectors(desired, pivot)
      const offRate = targetRatio < 0.92 ? Math.max(DAMPING, 13.5) : DAMPING
      smoothOffsetRef.current.lerp(desiredOffset, 1 - Math.exp(-offRate * dt))
      camera.position.copy(pivot).add(smoothOffsetRef.current)
      // Post-lerp line-of-sight guard when swinging quickly around a corner
      const post = computeSpringArm(pivot, camera.position)
      if (post.ratio < 0.98) {
        smoothOffsetRef.current.multiplyScalar(post.ratio)
        camera.position.copy(pivot).add(smoothOffsetRef.current)
      }
      applyEndpointFloorDefense(camera.position)
      smoothOffsetRef.current.subVectors(camera.position, pivot)
    }

    smoothLookRef.current.copy(lookTarget)
    camera.lookAt(lookTarget)
  })

  return null
}
