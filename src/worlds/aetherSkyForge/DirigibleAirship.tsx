import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, Color, LatheGeometry, NormalBlending, PerspectiveCamera, Vector2, Vector3, type Group, type Mesh, type SpriteMaterial } from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { touchInput } from '../../input/touchState'
import { useGameStore } from '../../store/useGameStore'
import { airshipState, clearAirshipTarget, flightInput } from './airshipState'
import {
  cancelSkyArrivalIntro,
  getDefaultOrbitDistance,
  getDefaultOrbitPitch,
  skyCameraState,
} from './cameraMode'
import {
  AETHER_CRYSTALS,
  MAX_ALTITUDE,
  MIN_ALTITUDE,
  PORTAL_GATE_POS,
  SKY_DISTRICTS,
  SOUTH_PLAZA_DECK_Y,
  WORLD_RADIUS,
  getSkyZoneLabel,
} from './islandLayout'
import { skyPalette } from './palette'
import { getCanvasEnvelopeTexture, getGlowSpriteTexture, getSoftPuffTexture } from './proceduralTextures'
import { playCrystalChime, updateFlightWindSound, updateLandmarkAmbience } from './skyForgeAudio'
import { resolveSkyForgeCollisions } from './skyCollisions'
import { useSkyForgeStore } from './skyForgeStore'
import { tickSkyTour } from './tour'

const _forward = new Vector3()
const _desiredCam = new Vector3()
const _lookTarget = new Vector3()
const _camPosLerp = new Vector3()
const _curLook = new Vector3(0, 10, 0)
const _up = new Vector3(0, 1, 0)

function createDirigibleEnvelope(): LatheGeometry {
  const pts: Vector2[] = []
  const steps = 18
  for (let i = 0; i <= steps; i++) {
    const t = i / steps // 0 tail .. 1 nose
    const z = (t - 0.5) * 6.4
    // Full teardrop dirigible profile
    const r = Math.max(0.06, Math.sin(Math.pow(t, 0.88) * Math.PI) * 1.65)
    pts.push(new Vector2(r, z))
  }
  const geo = new LatheGeometry(pts, 20)
  geo.rotateX(Math.PI / 2)
  return geo
}

function createBroomBristles(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.08, 0.0),
    new Vector2(0.13, -0.18),
    new Vector2(0.24, -0.58),
    new Vector2(0.32, -1.08),
    new Vector2(0.29, -1.52),
    new Vector2(0.18, -1.86),
    new Vector2(0.03, -2.14),
  ]
  const geo = new LatheGeometry(pts, 18)
  geo.rotateX(Math.PI / 2)
  return geo
}

/** Smooth flared riding cloak silhouette for the broom rider */
function createRiderCloakGeometry(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.42, -0.08),
    new Vector2(0.38, 0.06),
    new Vector2(0.28, 0.34),
    new Vector2(0.22, 0.56),
    new Vector2(0.15, 0.66),
  ]
  return new LatheGeometry(pts, 16)
}

/** Softly rippled curved wide-brimmed wizard hat silhouette */
function createWizardHatBrimGeometry(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.22, 0.08),
    new Vector2(0.3, 0.03),
    new Vector2(0.44, -0.01),
    new Vector2(0.58, -0.045),
    new Vector2(0.62, -0.02),
    new Vector2(0.56, 0.015),
    new Vector2(0.32, 0.055),
    new Vector2(0.21, 0.1),
  ]
  return new LatheGeometry(pts, 20)
}

/** Tapered oak boat gondola hull for the Dirigible Airship */
function createGondolaHullGeometry(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.04, -1.95),
    new Vector2(0.48, -1.55),
    new Vector2(0.84, -0.85),
    new Vector2(0.92, 0.0),
    new Vector2(0.86, 0.9),
    new Vector2(0.52, 1.55),
    new Vector2(0.05, 2.05),
  ]
  const geo = new LatheGeometry(pts, 16)
  geo.rotateX(Math.PI / 2)
  geo.scale(1.0, 0.72, 1.0)
  return geo
}

export function DirigibleAirship() {
  const { camera, gl, size } = useThree()
  const rideMode = useSkyForgeStore((s) => s.rideMode)
  const reducedMotion = usePrefersReducedMotion()
  const prevRideModeRef = useRef<'broom' | 'airship'>(rideMode)
  const userZoomedRef = useRef(false)
  const shipRef = useRef<Group>(null)
  const propRef = useRef<Group>(null)
  const dockRingRef = useRef<Mesh>(null)
  const trailRef = useRef<Group>(null)
  const scarfRef = useRef<Group>(null)
  const broomLanternRef = useRef<Group>(null)
  const broomHaloMatRef = useRef<SpriteMaterial>(null)
  const broomRuneRingRef = useRef<Mesh>(null)
  const trailTimerRef = useRef(0)
  const barrelAngleRef = useRef(0)
  const lastBarrelPulseRef = useRef(0)
  const keysRef = useRef<Record<string, boolean>>({})
  const draggingRef = useRef(false)
  const lastPtrRef = useRef({ x: 0, y: 0 })

  const envelopeGeo = useMemo(() => createDirigibleEnvelope(), [])
  const bristlesGeo = useMemo(() => createBroomBristles(), [])
  const cloakGeo = useMemo(() => createRiderCloakGeometry(), [])
  const hatBrimGeo = useMemo(() => createWizardHatBrimGeometry(), [])
  const gondolaGeo = useMemo(() => createGondolaHullGeometry(), [])
  const canvasTex = useMemo(() => getCanvasEnvelopeTexture(), [])
  const puffTex = useMemo(() => getSoftPuffTexture(), [])
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const shipHaloRefs = useRef<(SpriteMaterial | null)[]>([])
  const lanternGlowColor = useMemo(() => new Color(skyPalette.lanternGold), [])

  useEffect(() => {
    return () => {
      envelopeGeo.dispose()
      bristlesGeo.dispose()
      cloakGeo.dispose()
      hatBrimGeo.dispose()
      gondolaGeo.dispose()
    }
  }, [envelopeGeo, bristlesGeo, cloakGeo, hatBrimGeo, gondolaGeo])

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true
      if (
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'KeyC',
          'KeyZ',
          'PageUp',
          'PageDown',
          'ShiftLeft',
          'ShiftRight',
          'ControlLeft',
          'ControlRight',
        ].includes(e.code)
      ) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) {
          e.preventDefault()
        }
        clearAirshipTarget()
        cancelSkyArrivalIntro()
        skyCameraState.vistaPos = null
        skyCameraState.vistaLookAt = null
      }
    }
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false
    }
    const onBlur = () => {
      keysRef.current = {}
    }

    const dom = gl.domElement
    const onPtrDown = (e: PointerEvent) => {
      if (e.button === 0 || e.button === 2) {
        draggingRef.current = true
        lastPtrRef.current = { x: e.clientX, y: e.clientY }
        cancelSkyArrivalIntro()
      }
    }
    const onPtrMove = (e: PointerEvent) => {
      if (!draggingRef.current) return
      const dx = e.clientX - lastPtrRef.current.x
      const dy = e.clientY - lastPtrRef.current.y
      lastPtrRef.current = { x: e.clientX, y: e.clientY }
      skyCameraState.orbitYaw -= dx * 0.0055
      skyCameraState.orbitPitch = Math.max(-0.08, Math.min(1.08, skyCameraState.orbitPitch + dy * 0.0045))
    }
    const onPtrUp = () => {
      draggingRef.current = false
    }
    const onWheel = (e: WheelEvent) => {
      userZoomedRef.current = true
      skyCameraState.orbitDistance = Math.max(11, Math.min(148, skyCameraState.orbitDistance + e.deltaY * 0.025))
    }

    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    dom.addEventListener('pointerdown', onPtrDown)
    window.addEventListener('pointermove', onPtrMove)
    window.addEventListener('pointerup', onPtrUp)
    dom.addEventListener('wheel', onWheel, { passive: true })

    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      dom.removeEventListener('pointerdown', onPtrDown)
      window.removeEventListener('pointermove', onPtrMove)
      window.removeEventListener('pointerup', onPtrUp)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const game = useGameStore.getState()
    const sf = useSkyForgeStore.getState()

    // Drive guided tour / vista reel
    tickSkyTour(dt)

    const isBroomMode = sf.rideMode === 'broom'
    if (prevRideModeRef.current !== sf.rideMode) {
      prevRideModeRef.current = sf.rideMode
      if (!userZoomedRef.current) {
        skyCameraState.orbitDistance = getDefaultOrbitDistance(sf.rideMode)
      } else {
        // Ensure toggling to airship always clears the balloon hull
        const minDist = getDefaultOrbitDistance(sf.rideMode)
        if (sf.rideMode === 'airship' && skyCameraState.orbitDistance < minDist) {
          skyCameraState.orbitDistance = minDist
        }
      }
      skyCameraState.orbitPitch = getDefaultOrbitPitch(sf.rideMode)
    }

    const boostActive =
      Boolean(keysRef.current.ShiftLeft || keysRef.current.ShiftRight || flightInput.boost) ||
      performance.now() < sf.speedBoostUntil
    const crystalBoost = sf.collectedCrystals.length >= AETHER_CRYSTALS.length ? 1.25 : 1.0
    const maxSpeed = (isBroomMode ? (boostActive ? 42.0 : 24.0) : boostActive ? 29.0 : 18.0) * crystalBoost
    const climbSpeed = isBroomMode ? (boostActive ? 24.0 : 17.5) : boostActive ? 17.0 : 11.5

    let moveForward = 0
    let moveRight = 0
    let climb = 0
    let bankInput = 0

    if (game.controlsEnabled && !game.openSectionId && !sf.portalOpen && !sf.reelActive) {
      const k = keysRef.current
      if (k.KeyW || k.ArrowUp) moveForward += 1
      if (k.KeyS || k.ArrowDown) moveForward -= 1
      if (k.KeyA || k.ArrowLeft) moveRight -= 1
      if (k.KeyD || k.ArrowRight) moveRight += 1
      if (k.Space || k.PageUp) climb += 1
      if (k.ControlLeft || k.ControlRight || k.KeyC || k.KeyZ || k.PageDown) climb -= 1
      if (flightInput.climb !== 0) climb += flightInput.climb

      // Camera-relative touch joystick integration (touchInput.steer is +left / -right)
      if (Math.abs(touchInput.throttle) > 0.04) moveForward += touchInput.throttle
      if (Math.abs(touchInput.steer) > 0.04) moveRight -= touchInput.steer
    }

    let desiredVx = 0
    let desiredVz = 0
    let desiredVy = climb * climbSpeed
    let targetYaw = airshipState.yaw
    let hasMoveTarget = false
    let turnRate = isBroomMode ? 6.5 : 4.2

    // Autopilot to clicked landmark / tour stop
    if (airshipState.target) {
      const dx = airshipState.target.x - airshipState.position.x
      const dy = airshipState.target.y - airshipState.position.y
      const dz = airshipState.target.z - airshipState.position.z
      const dist = Math.hypot(dx, dz)
      if (dist < 1.6 && Math.abs(dy) < 1.2) {
        if (airshipState.target.yaw !== undefined) {
          targetYaw = airshipState.target.yaw
          let diff = targetYaw - airshipState.yaw
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          hasMoveTarget = true
          turnRate = 3.5
          if (Math.abs(diff) < 0.08) airshipState.target = null
        } else {
          airshipState.target = null
        }
      } else {
        targetYaw = Math.atan2(dx, dz)
        hasMoveTarget = true
        const spd = Math.min(1, dist / 10) * maxSpeed
        desiredVx = (dx / dist) * spd
        desiredVz = (dz / dist) * spd
        desiredVy = Math.max(-1, Math.min(1, dy * 0.45)) * climbSpeed
      }
    } else {
      const inputMag = Math.hypot(moveForward, moveRight)
      if (inputMag > 0.04) {
        const normMag = Math.min(1, inputMag)
        const f = moveForward / inputMag
        const r = moveRight / inputMag
        const camYaw = skyCameraState.orbitYaw
        const camFwdX = Math.sin(camYaw)
        const camFwdZ = Math.cos(camYaw)
        const camRightX = -Math.cos(camYaw)
        const camRightZ = Math.sin(camYaw)
        const wishX = camFwdX * f + camRightX * r
        const wishZ = camFwdZ * f + camRightZ * r
        const wishLen = Math.hypot(wishX, wishZ) || 1
        const ux = wishX / wishLen
        const uz = wishZ / wishLen
        desiredVx = ux * normMag * maxSpeed
        desiredVz = uz * normMag * maxSpeed
        targetYaw = Math.atan2(ux, uz)
        hasMoveTarget = true
      }
    }

    if (hasMoveTarget) {
      let yawDiff = targetYaw - airshipState.yaw
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
      const prevYaw = airshipState.yaw
      airshipState.yaw += yawDiff * (1 - Math.exp(-turnRate * dt))
      airshipState.yawVelocity = (airshipState.yaw - prevYaw) / Math.max(0.001, dt)
      bankInput = Math.max(-1, Math.min(1, yawDiff * 1.4))
    } else {
      airshipState.yawVelocity *= Math.exp(-6.0 * dt)
    }

    _forward.set(Math.sin(airshipState.yaw), 0, Math.cos(airshipState.yaw))
    const damp = 1 - Math.exp(-4.2 * dt)
    airshipState.velocity.x += (desiredVx - airshipState.velocity.x) * damp
    airshipState.velocity.z += (desiredVz - airshipState.velocity.z) * damp
    airshipState.velocity.y += (desiredVy - airshipState.velocity.y) * (1 - Math.exp(-4.5 * dt))

    airshipState.position.addScaledVector(airshipState.velocity, dt)

    // Solid architectural & deck collision sliding (prevents flying through islands/towers/domes)
    resolveSkyForgeCollisions(airshipState.position, airshipState.velocity, isBroomMode ? 1.65 : 2.8)

    // Clamp altitude & soft sky boundary leash
    airshipState.position.y = Math.max(MIN_ALTITUDE, Math.min(MAX_ALTITUDE, airshipState.position.y))
    const r = Math.hypot(airshipState.position.x, airshipState.position.z)
    if (r > WORLD_RADIUS) {
      const pull = WORLD_RADIUS / r
      airshipState.position.x *= pull
      airshipState.position.z *= pull
    }

    // Barrel roll spin trigger (Q key)
    if (sf.barrelRollPulse !== lastBarrelPulseRef.current) {
      lastBarrelPulseRef.current = sf.barrelRollPulse
      barrelAngleRef.current = Math.PI * 2
    }
    if (barrelAngleRef.current > 0.01) {
      barrelAngleRef.current *= Math.exp(-5.4 * dt)
    } else {
      barrelAngleRef.current = 0
    }

    // Visual banking, expressive diving pitch, and gentle idle bobbing
    airshipState.speed = Math.hypot(airshipState.velocity.x, airshipState.velocity.z)
    const maxBank = isBroomMode ? 0.52 : 0.14
    const targetRoll = -bankInput * maxBank * (0.35 + Math.min(1, airshipState.speed / 16) * 0.65)
    const targetPitch = -climb * (isBroomMode ? 0.36 : 0.1) + Math.min(isBroomMode ? 0.14 : 0.05, airshipState.speed * 0.004)
    airshipState.roll += (targetRoll - airshipState.roll) * (1 - Math.exp(-5.8 * dt))
    airshipState.pitch += (targetPitch - airshipState.pitch) * (1 - Math.exp(-5.2 * dt))
    airshipState.propAngle += dt * (4.8 + airshipState.speed * 0.9)
    airshipState.bobPhase = clock.elapsedTime

    if (shipRef.current) {
      const bob = reducedMotion ? 0 : Math.sin(airshipState.bobPhase * 1.45) * 0.2
      shipRef.current.position.set(
        airshipState.position.x,
        airshipState.position.y + bob,
        airshipState.position.z,
      )
      shipRef.current.rotation.set(0, airshipState.yaw, 0)
      const inner = shipRef.current.children[0]
      if (inner) {
        inner.rotation.x = airshipState.pitch
        inner.rotation.z = airshipState.roll + (reducedMotion ? 0 : barrelAngleRef.current)
      }
    }
    // Dynamic cinema FOV surge when swooping fast (disabled under reduced motion)
    if (camera instanceof PerspectiveCamera) {
      const targetFov = reducedMotion
        ? 52
        : boostActive && airshipState.speed > 10
          ? 62
          : 52 + Math.min(5, airshipState.speed * 0.16)
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-4.2 * dt))
        camera.updateProjectionMatrix()
      }
    }
    updateFlightWindSound(Math.min(1, airshipState.speed / 24), boostActive)
    updateLandmarkAmbience(getSkyZoneLabel(airshipState.position.x, airshipState.position.z))
    if (propRef.current) {
      propRef.current.rotation.z = airshipState.propAngle
    }
    if (dockRingRef.current) {
      const showDock = Boolean(game.nearBuildingId)
      dockRingRef.current.visible = showDock
      if (showDock) {
        const sc = 1 + Math.sin(clock.elapsedTime * 3.4) * 0.08
        dockRingRef.current.scale.set(sc, sc, 1)
      }
    }
    if (trailRef.current) {
      trailTimerRef.current += dt * (airshipState.speed > 1.8 ? (boostActive ? 2.4 : 1.45) : 0.45)
      const isBroom = sf.rideMode === 'broom'
      trailRef.current.children.forEach((child, i) => {
        const phase = (trailTimerRef.current * (isBroom ? 1.9 : 2.2) + i * 0.125) % 1
        if (isBroom) {
          const flutter = Math.sin(clock.elapsedTime * 5.8 + i * 0.9) * (boostActive ? 0.3 : 0.16) * (0.3 + phase)
          const trailLen = boostActive ? 10.5 : 6.2
          child.position.set(flutter, 0.88 - phase * 0.18 + Math.cos(clock.elapsedTime * 3.8 + i) * 0.06, -2.75 - phase * trailLen)
          const s = (1 - phase) * ((boostActive ? 0.95 : 0.46) + Math.min(0.68, airshipState.speed * 0.04))
          child.scale.set(s, s, 1)
        } else {
          const side = i % 2 === 0 ? -1.85 : 1.85
          child.position.set(side, 0.52, -0.9 - phase * 6.5)
          const s = (1 - phase) * (0.65 + Math.min(1.2, airshipState.speed * 0.08))
          child.scale.set(s, s, 1)
        }
      })
    }
    if (scarfRef.current) {
      const spdFactor = 0.55 + Math.min(1.4, airshipState.speed * 0.11)
      scarfRef.current.children.forEach((seg, i) => {
        seg.rotation.x = 0.18 + Math.sin(clock.elapsedTime * (4.6 + spdFactor * 1.4) - i * 0.85) * (0.14 + i * 0.05) * spdFactor
        seg.rotation.y = Math.cos(clock.elapsedTime * 3.2 - i * 0.7) * (0.09 + i * 0.04) * spdFactor
      })
    }
    if (broomLanternRef.current) {
      broomLanternRef.current.rotation.x = Math.sin(clock.elapsedTime * 2.8) * 0.09 + Math.min(0.28, airshipState.speed * 0.018)
      broomLanternRef.current.rotation.z = -airshipState.roll * 0.8 + Math.cos(clock.elapsedTime * 2.1) * 0.05
    }
    if (broomRuneRingRef.current) {
      broomRuneRingRef.current.rotation.z = clock.elapsedTime * 1.8
    }
    const targetHalo = sf.mood === 'night' ? 0.78 : sf.mood === 'sunset' ? 0.5 : 0.14
    shipHaloRefs.current.forEach((m) => {
      if (m) m.opacity += (targetHalo - m.opacity) * Math.min(1, dt * 4)
    })
    if (broomHaloMatRef.current) {
      const targetBroomHalo = sf.mood === 'night' ? 0.56 : sf.mood === 'sunset' ? 0.42 : 0.18
      broomHaloMatRef.current.opacity += (targetBroomHalo - broomHaloMatRef.current.opacity) * Math.min(1, dt * 4)
    }

    // Proximity detection against the 6 landmarks
    let closestId: string | null = null
    let closestDist = Infinity
    for (const d of SKY_DISTRICTS) {
      const dist = Math.hypot(airshipState.position.x - d.position[0], airshipState.position.z - d.position[1])
      if (dist < d.triggerRadius && dist < closestDist) {
        closestDist = dist
        closestId = d.id
      }
    }
    if (closestId !== game.nearBuildingId) {
      game.setNearBuilding(closestId)
    }

    // Portal gateway proximity
    const portalDist = Math.hypot(
      airshipState.position.x - PORTAL_GATE_POS[0],
      airshipState.position.z - PORTAL_GATE_POS[2],
      airshipState.position.y - (SOUTH_PLAZA_DECK_Y + 8),
    )
    const isNearPortal = portalDist < 12.5
    if (isNearPortal !== sf.nearPortal) {
      sf.setNearPortal(isNearPortal)
    }

    // Collect floating Aether Crystals
    for (const c of AETHER_CRYSTALS) {
      if (sf.collectedCrystals.includes(c.id)) continue
      const cd = Math.hypot(
        airshipState.position.x - c.position[0],
        airshipState.position.y - c.position[1],
        airshipState.position.z - c.position[2],
      )
      if (cd < 4.5) {
        sf.collectCrystal(c.id)
        playCrystalChime()
      }
    }

    // Camera choreography (auto-widen on narrow portrait mobile viewports)
    const aspect = size.width / Math.max(1, size.height)
    const portraitScale = aspect < 0.85 ? Math.min(2.1, 1.05 / Math.max(0.42, aspect)) : 1.0
    if (skyCameraState.vistaPos && skyCameraState.vistaLookAt) {
      _desiredCam.set(...skyCameraState.vistaPos)
      _lookTarget.set(...skyCameraState.vistaLookAt)
    } else if (skyCameraState.mode === 'overview') {
      _desiredCam.set(0, 96 * Math.max(1, portraitScale * 0.78), 152 * Math.max(1, portraitScale * 0.78))
      _lookTarget.set(0, 8, -16)
    } else {
      // Follow smoothly behind the craft on laptop keyboard steering/driving so Forward always
      // aligns with where you fly; keep orbitYaw locked during mobile touch joystick drags so
      // diagonals glide razor-straight with zero circular spinning.
      if (
        !draggingRef.current &&
        !touchInput.active &&
        airshipState.speed > 2.0 &&
        (moveForward > 0.25 || Math.abs(moveRight) > 0.25)
      ) {
        let diff = airshipState.yaw - skyCameraState.orbitYaw
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        skyCameraState.orbitYaw += diff * (1 - Math.exp(-2.8 * dt))
      }

      if (skyCameraState.introActive) {
        skyCameraState.introElapsed += dt
        const p = Math.min(1, skyCameraState.introElapsed / skyCameraState.introDuration)
        const ease = 1 - Math.pow(1 - p, 3.0)
        const endDist = getDefaultOrbitDistance(sf.rideMode)
        const dist = (34.0 - ease * (34.0 - endDist)) * portraitScale
        const pitch = 0.06 + ease * (getDefaultOrbitPitch(sf.rideMode) - 0.06)
        const yawOffset = (1 - ease) * 0.34
        const y = skyCameraState.orbitYaw + yawOffset
        _desiredCam.set(
          airshipState.position.x - Math.sin(y) * Math.cos(pitch) * dist,
          airshipState.position.y + 0.8 + ease * 1.4 + Math.sin(pitch) * dist,
          airshipState.position.z - Math.cos(y) * Math.cos(pitch) * dist,
        )
        _lookTarget.set(
          airshipState.position.x + Math.sin(skyCameraState.orbitYaw) * (18.0 - ease * 4.0),
          airshipState.position.y + 4.8 - ease * 2.2,
          airshipState.position.z + Math.cos(skyCameraState.orbitYaw) * (18.0 - ease * 4.0),
        )
        if (p >= 1) skyCameraState.introActive = false
      } else {
        const d = skyCameraState.orbitDistance * portraitScale
        const p = skyCameraState.orbitPitch + (isBroomMode ? 0.04 : 0.08)
        const y = skyCameraState.orbitYaw
        const camForwardX = Math.sin(y)
        const camForwardZ = Math.cos(y)
        _desiredCam.set(
          airshipState.position.x - camForwardX * Math.cos(p) * d,
          airshipState.position.y + (isBroomMode ? 2.2 : 4.2) + Math.sin(p) * d,
          airshipState.position.z - camForwardZ * Math.cos(p) * d,
        )
        _lookTarget.set(
          airshipState.position.x + camForwardX * 14.0,
          airshipState.position.y + (isBroomMode ? 2.4 : 3.2),
          airshipState.position.z + camForwardZ * 14.0,
        )
      }
    }

    if (skyCameraState.snapPending) {
      camera.position.copy(_desiredCam)
      _curLook.copy(_lookTarget)
      skyCameraState.snapPending = false
    } else {
      const alpha = 1 - Math.exp(-5.0 * dt)
      _camPosLerp.copy(camera.position).lerp(_desiredCam, alpha)
      camera.position.copy(_camPosLerp)
      _curLook.lerp(_lookTarget, alpha)
    }
    camera.up.copy(_up)
    camera.lookAt(_curLook)
  })

  return (
    <group ref={shipRef} name="dirigible-airship">
      <group>
        {/* Enchanted Broomstick & Academy Rider (default) */}
        <group visible={rideMode === 'broom'} position={[0, 0.35, 0]} scale={1.02} name="enchanted-broom">
          {/* Tapered gnarled wooden broom handle (front +Z -> aft -Z) */}
          <mesh position={[0, 0.42, 0.85]} rotation={[Math.PI / 2 - 0.04, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.11, 2.3, 10]} />
            <meshStandardMaterial color="#5b3b24" roughness={0.78} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.48, -0.58]} rotation={[Math.PI / 2 + 0.05, 0, 0]} castShadow>
            <cylinderGeometry args={[0.105, 0.125, 1.35, 10]} />
            <meshStandardMaterial color="#4e311d" roughness={0.8} metalness={0.06} />
          </mesh>
          {/* Curved upturned prow finial tip */}
          <mesh position={[0, 0.53, 2.15]} rotation={[Math.PI / 2 - 0.24, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.078, 0.65, 8]} />
            <meshStandardMaterial color="#3f2616" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.62, 2.48]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#ecc165" metalness={0.9} roughness={0.18} />
          </mesh>

          {/* Ornate antique brass binding collars */}
          <mesh position={[0, 0.46, -1.05]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.145, 0.042, 8, 16]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.46, -1.26]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.185, 0.036, 8, 16]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.42, 0.82]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.105, 0.028, 8, 14]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.22} />
          </mesh>

          {/* Flared organic tapered twig bristle tail (zero flat octagon cap) */}
          <mesh geometry={bristlesGeo} position={[0, 0.46, -1.02]} castShadow>
            <meshStandardMaterial color="#8b6230" roughness={0.94} metalness={0.04} />
          </mesh>
          {/* 16 staggered slender birch twig fronds for a lush handcrafted broom silhouette */}
          {Array.from({ length: 16 }).map((_, idx) => {
            const ang = (idx / 16) * Math.PI * 2 + (idx % 2) * 0.12
            const ring = idx % 2 === 0 ? 0.2 : 0.14
            const len = idx % 2 === 0 ? 1.55 : 1.72
            return (
              <mesh
                key={idx}
                position={[Math.cos(ang) * ring, 0.46 + Math.sin(ang) * (ring * 0.9), -2.02 - (idx % 2) * 0.16]}
                rotation={[Math.PI / 2 - Math.sin(ang) * 0.16, Math.cos(ang) * 0.16, 0]}
              >
                <coneGeometry args={[0.058, len, 5]} />
                <meshStandardMaterial color={idx % 3 === 0 ? '#6e4a23' : idx % 3 === 1 ? '#9d7238' : '#b88948'} roughness={0.94} />
              </mesh>
            )
          })}

          {/* Arcane rotating rune ring around bristle base */}
          <mesh ref={broomRuneRingRef} position={[0, 0.46, -1.16]}>
            <torusGeometry args={[0.42, 0.018, 6, 24]} />
            <meshBasicMaterial color="#9aeaff" transparent opacity={0.65} blending={AdditiveBlending} depthWrite={false} />
          </mesh>

          {/* Hanging warm brass lantern beneath broom prow */}
          <group ref={broomLanternRef} position={[0, 0.44, 1.88]}>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.36, 5]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.38, 0]}>
              <coneGeometry args={[0.17, 0.14, 6]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, -0.54, 0]}>
              <octahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial
                color="#fff3c8"
                emissive={lanternGlowColor}
                emissiveIntensity={2.1}
                roughness={0.18}
              />
            </mesh>
            <mesh position={[0, -0.7, 0]}>
              <cylinderGeometry args={[0.12, 0.06, 0.08, 6]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.25} />
            </mesh>
            <sprite position={[0, -0.54, 0]} scale={[3.4, 3.4, 1]}>
              <spriteMaterial
                ref={broomHaloMatRef}
                map={glowTex}
                color="#ffd374"
                transparent
                opacity={0.56}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>

          {/* Stylized Academy Witch/Scholar Rider seated astride broom */}
          <group position={[0, 0.56, 0.1]} rotation={[0.14, 0, 0]}>
            {/* Boots & legs tucked either side */}
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh position={[side * 0.22, -0.16, 0.12]} rotation={[0.62, 0, side * 0.12]}>
                  <cylinderGeometry args={[0.085, 0.075, 0.44, 7]} />
                  <meshStandardMaterial color="#1e2d3b" roughness={0.78} />
                </mesh>
                <mesh position={[side * 0.24, -0.34, 0.28]} rotation={[0.2, 0, 0]}>
                  <boxGeometry args={[0.12, 0.11, 0.24]} />
                  <meshStandardMaterial color="#3c2618" roughness={0.7} />
                </mesh>
              </group>
            ))}

            {/* Deep teal-indigo hooded academy robe & smooth Lathe flared cloak */}
            <mesh geometry={cloakGeo} position={[0, -0.04, -0.04]} castShadow>
              <meshStandardMaterial color="#1e4b5f" roughness={0.7} />
            </mesh>
            {/* Rounded trailing riding cape billowing aft */}
            <mesh position={[0, 0.18, -0.46]} rotation={[-1.02, 0, 0]} scale={[1.1, 1.0, 0.42]}>
              <coneGeometry args={[0.42, 0.96, 12]} />
              <meshStandardMaterial color="#173d4e" roughness={0.76} />
            </mesh>
            {/* Gold shoulder mantle trim */}
            <mesh position={[0, 0.56, -0.02]} scale={[1.08, 0.65, 1.02]}>
              <sphereGeometry args={[0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color="#275c73" roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.51, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.27, 0.022, 6, 16]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.85} roughness={0.28} />
            </mesh>

            {/* Arms reaching forward to grip the broomstick */}
            {[-1, 1].map((side) => (
              <mesh key={`arm-${side}`} position={[side * 0.18, 0.34, 0.3]} rotation={[1.05, 0, -side * 0.22]}>
                <cylinderGeometry args={[0.068, 0.056, 0.62, 7]} />
                <meshStandardMaterial color="#1e4b5f" roughness={0.72} />
              </mesh>
            ))}

            {/* Warm amber glowing scarf + animated fluttering tails */}
            <mesh position={[0, 0.66, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.19, 0.055, 8, 14]} />
              <meshStandardMaterial color="#d4723c" roughness={0.76} />
            </mesh>
            <group ref={scarfRef} position={[0.08, 0.64, -0.14]}>
              <group>
                <mesh position={[0, -0.02, -0.26]} rotation={[0.14, 0, 0]}>
                  <boxGeometry args={[0.17, 0.045, 0.54]} />
                  <meshStandardMaterial color="#de7e42" roughness={0.78} />
                </mesh>
                <group position={[0, -0.04, -0.5]}>
                  <mesh position={[0, -0.02, -0.26]}>
                    <boxGeometry args={[0.14, 0.036, 0.52]} />
                    <meshStandardMaterial color="#ecc165" roughness={0.74} />
                  </mesh>
                  <group position={[0, -0.02, -0.5]}>
                    <mesh position={[0, -0.01, -0.22]}>
                      <boxGeometry args={[0.1, 0.03, 0.44]} />
                      <meshStandardMaterial color="#d4723c" roughness={0.78} />
                    </mesh>
                  </group>
                </group>
              </group>
            </group>

            {/* Head & warm hair */}
            <mesh position={[0, 0.88, 0.02]}>
              <sphereGeometry args={[0.21, 12, 12]} />
              <meshStandardMaterial color="#f2c4a2" roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.86, -0.08]}>
              <sphereGeometry args={[0.22, 10, 10]} />
              <meshStandardMaterial color="#3b261d" roughness={0.85} />
            </mesh>

            {/* Classic wide-brimmed pointed Academy Wizard Hat */}
            <group position={[0, 1.02, 0.01]} rotation={[-0.14, 0, 0.04]}>
              {/* Curved sculpted Lathe brim */}
              <mesh geometry={hatBrimGeo} castShadow>
                <meshStandardMaterial color="#183847" roughness={0.72} />
              </mesh>
              {/* Brass band & buckle */}
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.24, 0.27, 0.1, 14]} />
                <meshStandardMaterial color={skyPalette.brass} metalness={0.82} roughness={0.28} />
              </mesh>
              {/* Lower crown */}
              <mesh position={[0, 0.34, -0.03]} rotation={[-0.08, 0, 0]}>
                <coneGeometry args={[0.25, 0.62, 12]} />
                <meshStandardMaterial color="#183847" roughness={0.74} />
              </mesh>
              {/* Bent wizard tip pointing stylishly aft */}
              <mesh position={[0, 0.56, -0.28]} rotation={[-0.85, 0, 0.08]}>
                <coneGeometry args={[0.13, 0.5, 10]} />
                <meshStandardMaterial color="#1f495c" roughness={0.74} />
              </mesh>
              <mesh position={[0.02, 0.72, -0.49]}>
                <octahedronGeometry args={[0.055, 0]} />
                <meshStandardMaterial color="#ecc165" emissive="#ecc165" emissiveIntensity={1.2} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Dirigible Airship (toggleable alternate ride) */}
        <group visible={rideMode === 'airship'}>
          {/* Main sculpted canvas envelope */}
          <mesh geometry={envelopeGeo} position={[0, 3.05, 0]} castShadow>
            <meshStandardMaterial map={canvasTex} roughness={0.62} metalness={0.08} />
          </mesh>
          {/* Brass nosecone & aft cap */}
          <mesh position={[0, 3.05, 3.22]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.38, 0.72, 12]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 3.05, -3.15]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.3, 0.5, 10]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.22} />
          </mesh>

          {/* Sleek swept tail stabilizer fins with brass edge spars (cruciform) */}
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rz, i) => (
            <group key={i} position={[Math.sin(rz) * 0.92, 3.05 + Math.cos(rz) * 0.92, -2.35]} rotation={[0, 0, -rz]}>
              <mesh position={[0, 0.35, -0.1]} rotation={[0.24, 0, 0]}>
                <boxGeometry args={[0.09, 1.15, 1.38]} />
                <meshStandardMaterial color={i % 2 === 0 ? skyPalette.verdigris : '#335c75'} roughness={0.44} metalness={0.36} />
              </mesh>
              <mesh position={[0, 0.92, -0.24]} rotation={[0.24, 0, 0]}>
                <boxGeometry args={[0.11, 0.08, 1.46]} />
                <meshStandardMaterial color={skyPalette.brassBright} roughness={0.22} metalness={0.88} />
              </mesh>
            </group>
          ))}
          {/* Brass equatorial rib rings around the envelope */}
          {[-1.5, 0, 1.45].map((rz, idx) => (
            <mesh key={`rib-${idx}`} position={[0, 3.05, rz]}>
              <torusGeometry args={[idx === 1 ? 1.66 : 1.38, 0.045, 6, 24]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
            </mesh>
          ))}

          {/* Suspension rigging cables */}
          {[
            [-0.78, 1.2],
            [0.78, 1.2],
            [-0.78, -1.2],
            [0.78, -1.2],
          ].map(([cx, cz], i) => (
            <mesh key={i} position={[cx, 1.4, cz]}>
              <cylinderGeometry args={[0.035, 0.035, 2.0, 5]} />
              <meshStandardMaterial color={skyPalette.brassDark} metalness={0.75} roughness={0.35} />
            </mesh>
          ))}

          {/* Tapered Lathe oak boat gondola hull with brass gunwale & porthole lamps */}
          <mesh geometry={gondolaGeo} position={[0, 0.42, 0]} castShadow>
            <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.66} />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 1.98, 1]}>
            <torusGeometry args={[1.0, 0.055, 6, 24]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
          </mesh>
          {/* Brass keel fin & glowing cabin portholes */}
          <mesh position={[0, -0.24, 0]}>
            <boxGeometry args={[0.14, 0.22, 2.75]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} roughness={0.32} />
          </mesh>
          {[-0.85, 0, 0.85].map((pz, idx) =>
            [-0.88, 0.88].map((px) => (
              <mesh key={`ph-${idx}-${px}`} position={[px, 0.38, pz]} rotation={[0, px > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                <circleGeometry args={[0.14, 10]} />
                <meshStandardMaterial color="#fff3c4" emissive="#ffc44f" emissiveIntensity={1.6} />
              </mesh>
            )),
          )}
          {/* Prow bowsprit */}
          <mesh position={[0, 0.65, 2.45]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.11, 1.75, 8]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.88} roughness={0.2} />
          </mesh>

          {/* Side winglet stabilizers */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 1.45, 0.55, -0.25]} rotation={[0, 0, side * 0.18]}>
              <boxGeometry args={[1.45, 0.1, 1.15]} />
              <meshStandardMaterial color={skyPalette.canvasCream} roughness={0.65} />
            </mesh>
          ))}

          {/* Spinning 4-blade aft brass propeller with central spinner hub & shroud ring */}
          <mesh position={[0, 0.35, -1.78]}>
            <torusGeometry args={[0.92, 0.05, 8, 22]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.86} roughness={0.28} />
          </mesh>
          <group ref={propRef} position={[0, 0.35, -1.8]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.16, 0.38, 10]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh>
              <boxGeometry args={[1.66, 0.16, 0.06]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[1.66, 0.16, 0.06]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
            </mesh>
          </group>

          {/* Tiny stylized captain silhouette */}
          <group position={[0, 1.1, 0.45]}>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.2, 0.24, 0.48, 8]} />
              <meshStandardMaterial color="#2c4a6e" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.54, 0]}>
              <sphereGeometry args={[0.22, 10, 10]} />
              <meshStandardMaterial color="#f2c4a2" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.64, -0.02]}>
              <cylinderGeometry args={[0.25, 0.26, 0.14, 10]} />
              <meshStandardMaterial color={skyPalette.brassDark} roughness={0.4} metalness={0.5} />
            </mesh>
          </group>

          {/* 4 warm hanging hull lanterns + prow headlamp glow */}
          {[
            [-0.95, 0.1, 0.95],
            [0.95, 0.1, 0.95],
            [-0.95, 0.1, -0.95],
            [0.95, 0.1, -0.95],
          ].map(([lx, ly, lz], i) => (
            <group key={i} position={[lx, ly, lz]}>
              <mesh>
                <sphereGeometry args={[0.18, 8, 8]} />
                <meshStandardMaterial
                  color="#fff4cc"
                  emissive={lanternGlowColor}
                  emissiveIntensity={1.9}
                  roughness={0.2}
                />
              </mesh>
              <sprite scale={[1.8, 1.8, 1]}>
                <spriteMaterial
                  ref={(m) => {
                    shipHaloRefs.current[i] = m
                  }}
                  map={glowTex}
                  color="#ffd275"
                  transparent
                  opacity={0.18}
                  depthWrite={false}
                />
              </sprite>
            </group>
          ))}
        </group>

        {/* Golden docking beacon ring beneath craft when approaching a landmark */}
        <mesh ref={dockRingRef} position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[2.2, 2.55, 28]} />
          <meshBasicMaterial color={skyPalette.brassBright} transparent opacity={0.62} depthWrite={false} />
        </mesh>

        {/* Shimmering stardust broom trail / soft wingtip slipstream wisps */}
        <group ref={trailRef}>
          {Array.from({ length: 8 }).map((_, i) => (
            <sprite key={i}>
              <spriteMaterial
                key={rideMode}
                map={rideMode === 'broom' ? glowTex : puffTex}
                color={rideMode === 'broom' ? (i % 2 === 0 ? '#ffe08c' : '#8ceaff') : '#f5fbff'}
                transparent
                opacity={rideMode === 'broom' ? 0.54 : 0.42}
                blending={rideMode === 'broom' ? AdditiveBlending : NormalBlending}
                depthWrite={false}
              />
            </sprite>
          ))}
        </group>
      </group>
    </group>
  )
}
