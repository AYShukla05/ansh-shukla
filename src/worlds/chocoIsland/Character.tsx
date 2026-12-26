import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import {
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  Vector3,
} from 'three'
import { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { getMountainHeight, getTerrainHeight } from './terrainHeight'
import { getRiverChannelInfo, WATERFALL_T_END } from './riverPath'
import { getBridgeHeightAt } from './bridgeLayout'
import { getHarbourDeckHeightAt } from './harbourLayout'
import {
  clampToMountainTrail,
  getMountainTrailFractionAt,
  getMountainTrailHeightAt,
  SLIDE_DURATION,
  SLIDE_LANDING,
  SUMMIT_OVERLOOK,
  SUMMIT_SLIDE_CURVE,
  SUMMIT_STATIONS,
} from './mountainTrailLayout'
import { MOUNTAIN_CENTER } from './islandConfig'
import { resolveCharacterCollisions } from './structureColliders'
import { characterState, type CharacterSurface } from './characterState'
import { cameraModeState } from './cameraMode'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore, type AvatarId, type SummitActionKind } from './chocoStore'
import { raftState } from './raftState'
import { BOUNCE_PADS, triggerBouncePad } from './sugarPropsLayout'
import {
  clearWalkTarget,
  climbProgressState,
  dustBurstState,
  enterTelescopeView,
  finishGlideNow,
  glideState,
  interactionPulseState,
  requestSummitPostcard,
  slideState,
  startRainbowSlide,
  stopRainbowSlide,
  triggerDustBurst,
  walkTargetState,
} from './navigation'
import {
  playAllStarsFanfare,
  playBounceSound,
  playChocoStepSound,
  playHopSound,
  playStarCollectSound,
} from './chocoAudio'
import { getContactShadowTexture } from './materials/proceduralTextures'
import { candy } from './materials/candyPalette'
import { ChocoSprite } from './characters/ChocoSprite'
import { BerrySprout, ChipCreature, MarshmallowBlob, PuffAnimal } from './characters/variants'
import { MascotHat } from './characters/MascotHats'

const MAX_SPEED = 30
const BOOSTED_MAX_SPEED = 36
const SPRINT_MULTIPLIER = 1.42
const ACCEL = 86
const FRICTION = 68
const TURN_RATE = 2.95
const CAMERA_TURN_SMOOTH = 11.5
const GRAVITY = 48
const JUMP_IMPULSE = 16.5
const BOUNCE_IMPULSE = 24
const WADE_DIP = 0.15
const OCEAN_FLOOR_Y = -0.35
const OCEAN_SURFACE_Y = -0.5
const PLAYER_RADIUS = 1.05
const MAX_CLIMB_SLOPE = 1.25

const _camDir = new Vector3()
const _slidePt = new Vector3()
const _slideTan = new Vector3()
const _slideTanNext = new Vector3()

const DUST_POOL_SIZE = 28
interface DustParticle {
  life: number
  maxLife: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2)
  if (diff < 0) diff += Math.PI * 2
  return diff - Math.PI
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/** Shared bouncy hop/lean/swim rig for the 4 selectable sibling candy mascots. */
function VariantMotionRig({ children }: { children: ReactNode }) {
  const rigRef = useRef<Group>(null)
  const strideRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const g = rigRef.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    const spd = Math.abs(characterState.speed)
    const norm = Math.min(1.4, spd / MAX_SPEED)
    strideRef.current += dt * (4 + norm * 12)
    const hop = characterState.airHeight > 0.08 ? 0 : Math.abs(Math.sin(strideRef.current)) * 0.24 * Math.min(1, norm)
    const swimBob = Math.sin(clock.elapsedTime * 3.8) * 0.12 * characterState.swim
    g.position.y = hop * (1 - characterState.swim * 0.7) + swimBob - characterState.swim * 0.28
    g.rotation.x = clamp(characterState.speed / MAX_SPEED, -1, 1) * 0.16
    g.rotation.z = Math.sin(strideRef.current) * 0.08 * Math.min(1, norm)
  })

  return <group ref={rigRef}>{children}</group>
}

function ActiveAvatar({ avatarId }: { avatarId: AvatarId }) {
  switch (avatarId) {
    case 'marshmallow':
      return (
        <VariantMotionRig>
          <MarshmallowBlob showcase={false} />
        </VariantMotionRig>
      )
    case 'chip':
      return (
        <VariantMotionRig>
          <ChipCreature showcase={false} />
        </VariantMotionRig>
      )
    case 'puff':
      return (
        <VariantMotionRig>
          <PuffAnimal showcase={false} />
        </VariantMotionRig>
      )
    case 'berry':
      return (
        <VariantMotionRig>
          <BerrySprout showcase={false} />
        </VariantMotionRig>
      )
    default:
      return <ChocoSprite />
  }
}

/** Kinematic walking, hop, sprint, and click-to-walk controller supporting both
 *  smooth camera-relative WASD and classic tank steering. */
export function Character() {
  const { camera } = useThree()
  const groupRef = useRef<Group>(null)
  const spriteGroupRef = useRef<Group>(null)
  const gliderRef = useRef<Group>(null)
  const ribbonLRef = useRef<Mesh>(null)
  const ribbonRRef = useRef<Mesh>(null)
  const ribbonCRef = useRef<Mesh>(null)
  const shadowRef = useRef<Mesh>(null)
  const shadowMatRef = useRef<MeshBasicMaterial>(null)
  const [, getKeys] = useKeyboardControls<Controls>()
  const avatarId = useChocoStore((s) => s.avatarId)
  const hatId = useChocoStore((s) => s.hatId)
  const shadowTex = useMemo(() => getContactShadowTexture(), [])
  const dustMeshRefs = useRef<Array<Mesh | null>>([])
  const dustPoolRef = useRef<DustParticle[]>(
    Array.from({ length: DUST_POOL_SIZE }, () => ({
      life: 0,
      maxLife: 0.5,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    })),
  )
  const dustCursorRef = useRef(0)
  const dustSpawnAccRef = useRef(0)
  const lastDustBurstRef = useRef(-10000)
  const wasAirborneRef = useRef(false)
  const slideBankRef = useRef(0)

  const shiftHeldRef = useRef(false)
  const jumpQueuedRef = useRef(false)
  const velXRef = useRef(0)
  const velZRef = useRef(0)
  const stuckAccRef = useRef(0)
  const lastDragRef = useRef(cameraModeState.dragVersion)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return
      const game = useGameStore.getState()
      const choco = useChocoStore.getState()
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        shiftHeldRef.current = true
      } else if (e.code === 'Space' && !e.repeat) {
        if (game.controlsEnabled && game.appReady && !choco.ridingRaft && !choco.sliding && !choco.gliding && !choco.telescopeActive) {
          e.preventDefault()
          jumpQueuedRef.current = true
        }
      } else if (e.code === 'KeyE' && !e.repeat) {
        if (
          game.controlsEnabled &&
          game.appReady &&
          !game.openSectionId &&
          !game.nearBuildingId &&
          !choco.sliding &&
          !choco.gliding &&
          !choco.telescopeActive &&
          !choco.postcardMode &&
          choco.nearSummitAction
        ) {
          e.preventDefault()
          if (choco.nearSummitAction === 'slide') startRainbowSlide()
          else if (choco.nearSummitAction === 'telescope') enterTelescopeView(0)
          else requestSummitPostcard()
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        shiftHeldRef.current = false
      }
    }
    const onBlur = () => {
      shiftHeldRef.current = false
      jumpQueuedRef.current = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const game = useGameStore.getState()
    const controlsEnabled = game.controlsEnabled && game.appReady
    const keys = getKeys()
    const mode = cameraModeState.mode
    const choco = useChocoStore.getState()
    const hideMascot = (choco.postcardMode && choco.postcardHideMascot) || choco.telescopeActive

    const spawnDust = (x: number, y: number, z: number, vx: number, vy: number, vz: number, maxLife = 0.52) => {
      const pool = dustPoolRef.current
      const p = pool[dustCursorRef.current % DUST_POOL_SIZE]
      dustCursorRef.current += 1
      p.life = maxLife
      p.maxLife = maxLife
      p.x = x
      p.y = y
      p.z = z
      p.vx = vx
      p.vy = vy
      p.vz = vz
    }

    const tickDust = () => {
      if (dustBurstState.landingAt !== lastDustBurstRef.current) {
        lastDustBurstRef.current = dustBurstState.landingAt
        const cnt = Math.min(12, dustBurstState.count)
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2 + Math.random() * 0.35
          const spd = 2.6 + Math.random() * 2.2
          spawnDust(
            dustBurstState.x + Math.cos(a) * 0.45,
            dustBurstState.y + 0.25,
            dustBurstState.z + Math.sin(a) * 0.45,
            Math.cos(a) * spd,
            1.6 + Math.random() * 1.4,
            Math.sin(a) * spd,
            0.58,
          )
        }
      }
      const pool = dustPoolRef.current
      for (let i = 0; i < DUST_POOL_SIZE; i++) {
        const p = pool[i]
        const mesh = dustMeshRefs.current[i]
        if (!mesh) continue
        if (p.life <= 0) {
          mesh.visible = false
          continue
        }
        p.life -= dt
        if (p.life <= 0) {
          mesh.visible = false
          continue
        }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.vx *= 1 - Math.min(1, dt * 3.8)
        p.vz *= 1 - Math.min(1, dt * 3.8)
        p.vy = Math.max(-1.2, p.vy - dt * 2.8)
        const frac = 1 - p.life / p.maxLife
        mesh.visible = true
        mesh.position.set(p.x, p.y, p.z)
        mesh.scale.setScalar((0.28 + frac * 0.48) * (choco.gliding ? 1.55 : 1))
        const mat = mesh.material as MeshStandardMaterial
        mat.opacity = (1 - frac) * (choco.gliding ? 0.78 : 0.62)
      }
    }

    // Soaring Express Sugar-Glide riding a big fluffy cotton-candy cloud
    if (choco.gliding) {
      clearWalkTarget()
      jumpQueuedRef.current = false
      characterState.backingUp = false
      velXRef.current = 0
      velZRef.current = 0
      if (!glideState.active) {
        if (gliderRef.current) gliderRef.current.visible = false
        choco.setGliding(false, null)
        tickDust()
        return
      }
      const rawT = Math.min(1, (performance.now() - glideState.startedAt) / (glideState.duration * 1000))
      glideState.t = rawT
      // Smooth quad horizontal ease + flat-topped sin^0.58 altitude envelope so it floats & glides instead of jumping
      const u = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2
      const gx = glideState.sx + (glideState.tx - glideState.sx) * u
      const gz = glideState.sz + (glideState.tz - glideState.sz) * u
      const baseY = glideState.sy + (glideState.ty - glideState.sy) * u
      const liftH = Math.max(8, glideState.peakY - baseY)
      const env = Math.pow(Math.sin(Math.PI * rawT), 0.58)
      const bob = Math.sin(rawT * Math.PI * 5.5) * 0.65 * env
      const gy = baseY + env * liftH + bob

      const flightYaw = Math.atan2(glideState.tx - glideState.sx, glideState.tz - glideState.sz)
      let yaw = flightYaw
      if (rawT > 0.78) {
        const k = (rawT - 0.78) / 0.22
        const smoothK = k * k * (3 - 2 * k)
        yaw = flightYaw + shortestAngleDiff(flightYaw, glideState.targetYaw) * smoothK
      }
      const slopeHint = rawT < 0.2 ? 1 - rawT / 0.2 : rawT > 0.8 ? -((rawT - 0.8) / 0.2) : 0
      const pitch = -slopeHint * 0.16 + Math.cos(rawT * Math.PI * 5.5) * 0.04 * env
      const roll = Math.sin(rawT * Math.PI * 3.0) * 0.16 * env

      characterState.position.set(gx, gy, gz)
      characterState.yaw = yaw
      characterState.speed = 24
      characterState.swim = 0
      characterState.airHeight = Math.max(0.5, gy - getTerrainHeight(gx, gz))
      characterState.velocityY = 0
      characterState.surface = 'ground'

      dustSpawnAccRef.current += dt
      if (dustSpawnAccRef.current >= 0.03) {
        dustSpawnAccRef.current = 0
        const bx = gx - Math.sin(flightYaw) * 2.1 + (Math.random() - 0.5) * 2.2
        const bz = gz - Math.cos(flightYaw) * 2.1 + (Math.random() - 0.5) * 2.2
        spawnDust(bx, gy + 0.15 + (Math.random() - 0.5) * 0.4, bz, (Math.random() - 0.5) * 1.4, 0.35, (Math.random() - 0.5) * 1.4, 0.62)
      }

      // Always display mascot + cloud during the 3rd-person glide camera even if triggered from first-person
      const showBody = !hideMascot
      if (groupRef.current) {
        groupRef.current.position.copy(characterState.position)
        groupRef.current.rotation.set(pitch, yaw, roll)
      }
      if (spriteGroupRef.current) {
        spriteGroupRef.current.visible = showBody
        spriteGroupRef.current.position.y = 1.05 + Math.sin(rawT * Math.PI * 6) * 0.1
        spriteGroupRef.current.rotation.set(0.08, 0, 0)
      }
      if (gliderRef.current) {
        gliderRef.current.visible = showBody
        const popIn = rawT < 0.1 ? 0.55 + (rawT / 0.1) * 0.45 : rawT > 0.92 ? Math.max(0.45, 1 - ((rawT - 0.92) / 0.08) * 0.55) : 1
        const puff = popIn * (1 + Math.sin(rawT * Math.PI * 8) * 0.045)
        gliderRef.current.scale.set(puff, popIn, puff)
      }
      const wave = Math.sin(rawT * Math.PI * 11) * 0.2
      if (ribbonLRef.current) {
        ribbonLRef.current.rotation.x = -1.42 + wave
        ribbonLRef.current.rotation.z = 0.2 - wave * 0.42
      }
      if (ribbonRRef.current) {
        ribbonRRef.current.rotation.x = -1.42 - wave
        ribbonRRef.current.rotation.z = -0.2 - wave * 0.42
      }
      if (ribbonCRef.current) {
        ribbonCRef.current.rotation.x = -1.46 + Math.cos(rawT * Math.PI * 11) * 0.18
      }
      if (shadowRef.current) shadowRef.current.visible = false

      if (rawT >= 1) {
        if (groupRef.current) groupRef.current.rotation.set(0, glideState.targetYaw, 0)
        if (spriteGroupRef.current) {
          spriteGroupRef.current.position.y = 0
          spriteGroupRef.current.rotation.set(0, 0, 0)
        }
        if (gliderRef.current) gliderRef.current.visible = false
        finishGlideNow()
      }
      tickDust()
      return
    }

    if (gliderRef.current) gliderRef.current.visible = false

    // Smooth spline descent down the Rainbow Frosting Slide from Cherry Summit
    if (choco.sliding) {
      clearWalkTarget()
      jumpQueuedRef.current = false
      slideState.t = Math.min(1, (performance.now() - slideState.startedAt) / 1000 / SLIDE_DURATION)
      // Gentle ease-in at launch, smooth exhilarating glide down, slight flare at pad
      const eased = slideState.t < 0.2
        ? (slideState.t * slideState.t) / 0.2
        : slideState.t
      const t = Math.min(1, eased * 0.85 + slideState.t * 0.15)
      slideState.curveT = t
      characterState.backingUp = false
      SUMMIT_SLIDE_CURVE.getPointAt(t, _slidePt)
      SUMMIT_SLIDE_CURVE.getTangentAt(t, _slideTan).normalize()
      SUMMIT_SLIDE_CURVE.getTangentAt(Math.min(1, t + 0.04), _slideTanNext).normalize()
      const yaw = Math.atan2(_slideTan.x, _slideTan.z)
      const nextYaw = Math.atan2(_slideTanNext.x, _slideTanNext.z)
      const targetBank = clamp(shortestAngleDiff(yaw, nextYaw) * 3.4, -0.48, 0.48)
      slideBankRef.current += (targetBank - slideBankRef.current) * Math.min(1, dt * 8)

      characterState.position.set(_slidePt.x, _slidePt.y + 0.42, _slidePt.z)
      characterState.yaw = yaw
      characterState.speed = 38
      characterState.swim = 0
      characterState.airHeight = 0
      characterState.velocityY = 0
      characterState.surface = 'bridge'

      dustSpawnAccRef.current += dt
      if (dustSpawnAccRef.current >= 0.06) {
        dustSpawnAccRef.current = 0
        spawnDust(
          _slidePt.x + (Math.random() - 0.5) * 0.7,
          _slidePt.y + 0.3,
          _slidePt.z + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 1.4,
          1.2,
          (Math.random() - 0.5) * 1.4,
          0.45,
        )
      }

      if (groupRef.current) {
        groupRef.current.position.copy(characterState.position)
        groupRef.current.rotation.set(0.18, yaw, slideBankRef.current)
      }
      if (spriteGroupRef.current) spriteGroupRef.current.visible = !hideMascot
      if (shadowRef.current) shadowRef.current.visible = false

      if (slideState.t >= 1) {
        characterState.position.set(SLIDE_LANDING.x, SLIDE_LANDING.y, SLIDE_LANDING.z)
        characterState.velocityY = 11.5
        characterState.airHeight = 0.25
        characterState.speed = 10
        velXRef.current = Math.sin(yaw) * 8
        velZRef.current = Math.cos(yaw) * 8
        cameraModeState.chaseYaw = yaw
        cameraModeState.orbitYaw = yaw
        slideBankRef.current = 0
        if (groupRef.current) groupRef.current.rotation.set(0, yaw, 0)
        stopRainbowSlide()
        playBounceSound()
        triggerDustBurst(SLIDE_LANDING.x, SLIDE_LANDING.y, SLIDE_LANDING.z, 12)
      }
      tickDust()
      return
    }

    if (choco.ridingRaft) {
      clearWalkTarget()
      jumpQueuedRef.current = false
      velXRef.current = 0
      velZRef.current = 0
      characterState.position.set(
        raftState.position.x,
        raftState.position.y + 0.56,
        raftState.position.z,
      )
      if (mode !== 'firstperson') {
        characterState.yaw = raftState.yaw
      }
      characterState.speed = 0
      characterState.velocityY = 0
      characterState.airHeight = 0
      characterState.swim = 0
      characterState.surface = 'bridge'

      const { x, z } = characterState.position
      for (const star of choco.sugarStars) {
        if (
          !choco.collectedStars.includes(star.id) &&
          Math.hypot(x - star.x, z - star.z) < 6.0 &&
          Math.abs(characterState.position.y + 1.4 - star.y) < 6.0
        ) {
          const prevCount = choco.collectedStars.length
          choco.collectStar(star.id)
          if (prevCount + 1 >= choco.totalStars) playAllStarsFanfare()
          else playStarCollectSound(prevCount)
        }
      }

      if (groupRef.current) {
        groupRef.current.position.copy(characterState.position)
        groupRef.current.rotation.set(0, characterState.yaw, 0)
      }
      if (spriteGroupRef.current) spriteGroupRef.current.visible = mode !== 'firstperson' && !hideMascot
      if (shadowRef.current) shadowRef.current.visible = false
      tickDust()
      return
    }

    let rawFwd = 0
    let rawLeft = 0
    const canMove = controlsEnabled && !choco.telescopeActive && !choco.postcardMode
    if (canMove) {
      if (keys.forward) rawFwd += 1
      if (keys.back) rawFwd -= 1
      rawFwd = clamp(rawFwd + touchInput.throttle, -1, 1)

      if (keys.left) rawLeft += 1
      if (keys.right) rawLeft -= 1
      rawLeft = clamp(rawLeft + touchInput.steer, -1, 1)
    }

    const hasManualMove = Math.abs(rawFwd) > 0.05 || Math.abs(rawLeft) > 0.05
    if (hasManualMove || !canMove) {
      clearWalkTarget()
      stuckAccRef.current = 0
    }

    // Gentle Space hop when grounded and not swimming
    if (jumpQueuedRef.current) {
      jumpQueuedRef.current = false
      if (controlsEnabled && characterState.airHeight < 0.08 && characterState.swim < 0.5) {
        characterState.velocityY = JUMP_IMPULSE
        characterState.airHeight = 0.05
        playHopSound()
      }
    }

    const baseMaxSpeed = choco.sugarRushUnlocked ? BOOSTED_MAX_SPEED : MAX_SPEED
    const sprinting = controlsEnabled && (shiftHeldRef.current || touchInput.drift) && characterState.swim < 0.6
    const activeMaxSpeed = sprinting ? baseMaxSpeed * SPRINT_MULTIPLIER : baseMaxSpeed

    const prevX = characterState.position.x
    const prevZ = characterState.position.z
    let stepX = 0
    let stepZ = 0

    const useCameraRelative = choco.moveMode === 'camera' || touchInput.active
    const autopilotActive = controlsEnabled && !hasManualMove && walkTargetState.active

    if (autopilotActive) {
      characterState.lockChaseYaw = false
      const dx = walkTargetState.x - prevX
      const dz = walkTargetState.z - prevZ
      const dist = Math.hypot(dx, dz)
      const elapsed = performance.now() - walkTargetState.startedAt
      if (dist < 1.65 || elapsed > 14000) {
        const pendingSection = walkTargetState.openSectionId
        clearWalkTarget()
        stuckAccRef.current = 0
        if (pendingSection && dist < 8) {
          useGameStore.getState().openPanel(pendingSection)
        }
        characterState.speed = 0
        velXRef.current = 0
        velZRef.current = 0
      } else {
        const targetYaw = Math.atan2(dx, dz)
        const angleDiff = shortestAngleDiff(characterState.yaw, targetYaw)
        characterState.yaw += angleDiff * Math.min(1, dt * CAMERA_TURN_SMOOTH)
        if (mode === 'firstperson') cameraModeState.orbitYaw = characterState.yaw
        const approachFactor = clamp(dist / 7.5, 0.28, 1)
        const desiredSpd = activeMaxSpeed * 0.92 * approachFactor
        const rate = desiredSpd > characterState.speed ? ACCEL : FRICTION
        characterState.speed += clamp(desiredSpd - characterState.speed, -rate * dt, rate * dt)
        const ux = dx / dist
        const uz = dz / dist
        stepX = ux * characterState.speed * dt
        stepZ = uz * characterState.speed * dt
        velXRef.current = ux * characterState.speed
        velZRef.current = uz * characterState.speed
      }
    } else if (useCameraRelative && controlsEnabled) {
      // Lock the screen-relative basis yaw when a manual move starts (refreshing when idle or
      // when the user orbits the camera) so holding a diagonal (e.g. top-right) walks razor-straight.
      if (mode === 'firstperson') {
        characterState.moveRefYaw = cameraModeState.orbitYaw
      } else if (!hasManualMove || cameraModeState.dragVersion !== lastDragRef.current) {
        camera.getWorldDirection(_camDir)
        if (Math.hypot(_camDir.x, _camDir.z) > 1e-4) {
          characterState.moveRefYaw = Math.atan2(_camDir.x, _camDir.z)
        }
        lastDragRef.current = cameraModeState.dragVersion
      }
      const refYaw = characterState.moveRefYaw

      const fwdX = Math.sin(refYaw)
      const fwdZ = Math.cos(refYaw)
      const leftX = Math.cos(refYaw)
      const leftZ = -Math.sin(refYaw)

      let wishX = fwdX * rawFwd + leftX * rawLeft
      let wishZ = fwdZ * rawFwd + leftZ * rawLeft
      const wishLen = Math.hypot(wishX, wishZ)
      const mag = clamp(wishLen, 0, 1)
      if (wishLen > 1e-4) {
        wishX /= wishLen
        wishZ /= wishLen
      }

      const targetVx = wishX * mag * activeMaxSpeed
      const targetVz = wishZ * mag * activeMaxSpeed
      const rate = mag > 0.05 ? ACCEL : FRICTION
      const dvx = targetVx - velXRef.current
      const dvz = targetVz - velZRef.current
      const dvLen = Math.hypot(dvx, dvz)
      const maxDv = rate * dt
      if (dvLen > maxDv && dvLen > 1e-5) {
        velXRef.current += (dvx / dvLen) * maxDv
        velZRef.current += (dvz / dvLen) * maxDv
      } else {
        velXRef.current = targetVx
        velZRef.current = targetVz
      }

      const speedMag = Math.hypot(velXRef.current, velZRef.current)
      characterState.speed = speedMag < 0.02 ? 0 : speedMag

      if (mode !== 'firstperson' && mag > 0.08) {
        const targetYaw = Math.atan2(wishX, wishZ)
        characterState.yaw += shortestAngleDiff(characterState.yaw, targetYaw) * Math.min(1, dt * CAMERA_TURN_SMOOTH)
      }

      characterState.lockChaseYaw =
        mode === 'chase' && hasManualMove && (Math.abs(rawLeft) > 0.14 || rawFwd < 0.25)

      stepX = velXRef.current * dt
      stepZ = velZRef.current * dt
    } else {
      characterState.lockChaseYaw = false
      // Classic tank steering (also used while braking when controls are disabled)
      const turn = rawLeft
      const throttle = rawFwd
      characterState.yaw += turn * TURN_RATE * dt
      if (mode === 'firstperson') {
        cameraModeState.orbitYaw += turn * TURN_RATE * dt
      }

      const targetSpeed = throttle * activeMaxSpeed
      const rate = Math.abs(targetSpeed) > Math.abs(characterState.speed) ? ACCEL : FRICTION
      const diff = targetSpeed - characterState.speed
      const maxDelta = rate * dt
      characterState.speed += clamp(diff, -maxDelta, maxDelta)
      if (Math.abs(characterState.speed) < 0.01) characterState.speed = 0

      velXRef.current = Math.sin(characterState.yaw) * characterState.speed
      velZRef.current = Math.cos(characterState.yaw) * characterState.speed
      stepX = velXRef.current * dt
      stepZ = velZRef.current * dt
    }

    characterState.backingUp =
      useCameraRelative && controlsEnabled && !autopilotActive && mode === 'chase' && rawFwd < -0.25 && Math.abs(rawLeft) < 0.78

    let nextX = prevX + stepX
    let nextZ = prevZ + stepZ

    if (getBridgeHeightAt(nextX, nextZ) === null) {
      const resolved = resolveCharacterCollisions(nextX, nextZ, PLAYER_RADIUS)
      nextX = resolved.x
      nextZ = resolved.z

      const prevTrailY = getMountainTrailHeightAt(prevX, prevZ)
      const prevY = characterState.position.y - characterState.airHeight
      const onTrailNow = prevTrailY !== null && Math.abs(prevTrailY - prevY) <= 5.5
      const rawNextTrailY = getMountainTrailHeightAt(nextX, nextZ)
      const nextTrailY =
        rawNextTrailY !== null && (onTrailNow || Math.abs(rawNextTrailY - prevY) <= 4.5)
          ? rawNextTrailY
          : null

      if (nextTrailY !== null) {
        // Walking freely on the Cake Mountain spiral boardwalk or summit overlook.
      } else if (onTrailNow && prevTrailY !== null) {
        if (Math.abs(getTerrainHeight(nextX, nextZ) - prevTrailY) > 5.0) {
          const clamped = clampToMountainTrail(nextX, nextZ)
          nextX = clamped.x
          nextZ = clamped.z
        }
      } else {
        const prevMtn = getMountainHeight(prevX, prevZ)
        const nextMtn = getMountainHeight(nextX, nextZ)
        const riverCheck = nextMtn > 12 ? getRiverChannelInfo(nextX, nextZ) : null
        const hitsWaterfall =
          riverCheck !== null &&
          riverCheck.t < WATERFALL_T_END &&
          riverCheck.distance < riverCheck.halfWidth
        const stepDist = Math.hypot(nextX - prevX, nextZ - prevZ)
        const tooSteep =
          nextMtn > 4 &&
          nextMtn > prevMtn &&
          stepDist > 1e-4 &&
          (nextMtn - prevMtn) / stepDist > MAX_CLIMB_SLOPE

        if (hitsWaterfall) {
          nextX = prevX
          nextZ = prevZ
        } else if (tooSteep) {
          const rx = prevX - MOUNTAIN_CENTER[0]
          const rz = prevZ - MOUNTAIN_CENTER[1]
          const rLen = Math.hypot(rx, rz) || 1
          const nx = rx / rLen
          const nz = rz / rLen
          const mx = nextX - prevX
          const mz = nextZ - prevZ
          const inward = mx * nx + mz * nz
          if (inward < 0) {
            nextX -= nx * inward
            nextZ -= nz * inward
            const slideDist = Math.hypot(nextX - prevX, nextZ - prevZ)
            const slideMtn = getMountainHeight(nextX, nextZ)
            if (slideDist > 1e-4 && slideMtn > prevMtn && (slideMtn - prevMtn) / slideDist > MAX_CLIMB_SLOPE) {
              nextX = prevX
              nextZ = prevZ
            }
          }
        }
      }

      const stepLenSq = stepX * stepX + stepZ * stepZ
      if (stepLenSq > 1e-8) {
        const actualX = nextX - prevX
        const actualZ = nextZ - prevZ
        const progress = clamp((actualX * stepX + actualZ * stepZ) / stepLenSq, 0, 1)
        if (progress < 0.99) {
          const damp = 0.25 + 0.75 * progress
          characterState.speed *= damp
          velXRef.current *= damp
          velZRef.current *= damp
        }
        if (autopilotActive) {
          if (progress < 0.12) {
            stuckAccRef.current += dt
            if (stuckAccRef.current > 0.75) {
              clearWalkTarget()
              stuckAccRef.current = 0
            }
          } else {
            stuckAccRef.current = 0
          }
        }
      }
    }

    characterState.position.x = nextX
    characterState.position.z = nextZ

    const x = nextX
    const z = nextZ
    const terrainY = getTerrainHeight(x, z)
    const bridgeY = getBridgeHeightAt(x, z)
    const harbourDeckY = bridgeY === null ? getHarbourDeckHeightAt(x, z) : null
    const rawTrailY = bridgeY === null && harbourDeckY === null ? getMountainTrailHeightAt(x, z) : null
    const prevGroundY = characterState.position.y - characterState.airHeight
    const trailY = rawTrailY !== null && Math.abs(rawTrailY - prevGroundY) <= 5.5 ? rawTrailY : null
    let targetSwim = 0
    let surface: CharacterSurface = 'ground'
    let baseGroundY = terrainY

    if (bridgeY !== null) {
      baseGroundY = bridgeY
      surface = 'bridge'
    } else if (harbourDeckY !== null && harbourDeckY >= terrainY - 0.15) {
      baseGroundY = harbourDeckY
      surface = 'bridge'
    } else if (trailY !== null) {
      baseGroundY = Math.max(terrainY, trailY)
      surface = 'bridge'
    } else {
      const river = getRiverChannelInfo(x, z)
      if (river.distance < river.halfWidth && terrainY < river.surfaceY - 0.4) {
        baseGroundY = river.surfaceY - WADE_DIP
        targetSwim = 1
        surface = 'river'
      } else if (terrainY < OCEAN_FLOOR_Y) {
        baseGroundY = OCEAN_SURFACE_Y - WADE_DIP
        targetSwim = 1
        surface = 'ocean'
      }
    }

    if (characterState.airHeight > 0 || characterState.velocityY > 0) {
      wasAirborneRef.current = true
      characterState.velocityY -= GRAVITY * dt
      characterState.airHeight += characterState.velocityY * dt
      if (characterState.airHeight <= 0) {
        characterState.airHeight = 0
        characterState.velocityY = 0
        if (wasAirborneRef.current && characterState.swim < 0.5) {
          triggerDustBurst(x, baseGroundY, z, 7)
        }
        wasAirborneRef.current = false
      }
    }

    for (const pad of BOUNCE_PADS) {
      if (
        Math.hypot(x - pad.x, z - pad.z) < pad.radius &&
        characterState.airHeight < 1.2 &&
        characterState.velocityY <= 2
      ) {
        characterState.velocityY = BOUNCE_IMPULSE
        characterState.airHeight = Math.max(characterState.airHeight, 0.25)
        triggerBouncePad(pad.id)
        playBounceSound()
        break
      }
    }

    if (surface === 'bridge' && characterState.airHeight < 0.04) {
      const yDiff = baseGroundY - characterState.position.y
      if (Math.abs(yDiff) < 3.0) {
        characterState.position.y += yDiff * Math.min(1, dt * 20)
      } else {
        characterState.position.y = baseGroundY
      }
    } else {
      characterState.position.y = baseGroundY + characterState.airHeight
    }
    characterState.swim += (targetSwim - characterState.swim) * Math.min(1, dt * 6)
    characterState.surface = surface

    if (characterState.airHeight < 0.08 && Math.abs(characterState.speed) > 1.2) {
      playChocoStepSound(surface, Math.abs(characterState.speed) / activeMaxSpeed)
    }

    for (const star of choco.sugarStars) {
      if (
        !choco.collectedStars.includes(star.id) &&
        Math.hypot(x - star.x, z - star.z) < 4.8 &&
        Math.abs(characterState.position.y + 1.4 - star.y) < 5.5
      ) {
        const prevCount = choco.collectedStars.length
        choco.collectStar(star.id)
        if (prevCount + 1 >= choco.totalStars) playAllStarsFanfare()
        else playStarCollectSound(prevCount)
      }
    }

    // Spawn gentle sugar-dust puffs behind feet while sprinting on dry ground/bridges
    if (sprinting && characterState.airHeight < 0.08 && characterState.swim < 0.5 && Math.abs(characterState.speed) > 18) {
      dustSpawnAccRef.current += dt
      if (dustSpawnAccRef.current >= 0.09) {
        dustSpawnAccRef.current = 0
        const bx = x - Math.sin(characterState.yaw) * 0.75 + (Math.random() - 0.5) * 0.55
        const bz = z - Math.cos(characterState.yaw) * 0.75 + (Math.random() - 0.5) * 0.55
        spawnDust(bx, baseGroundY + 0.18, bz, (Math.random() - 0.5) * 1.2, 1.1 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2, 0.44)
      }
    }

    // On-foot Cake Mountain climb progress & Cherry Summit Topper reward
    if (trailY !== null) {
      const frac = getMountainTrailFractionAt(x, z)
      if (frac !== null && frac >= 0.38 && frac <= 0.75) {
        climbProgressState.touchedMidTrail = true
      }
    }
    const ovDist = Math.hypot(x - SUMMIT_OVERLOOK.x, z - SUMMIT_OVERLOOK.z)
    const onSummitDeck = ovDist <= SUMMIT_OVERLOOK.radius - 0.9 && Math.abs(characterState.position.y - SUMMIT_OVERLOOK.y) < 3.6
    if (onSummitDeck && !choco.summitReached) {
      if (climbProgressState.touchedMidTrail) {
        choco.unlockSummit()
        playAllStarsFanfare()
        interactionPulseState.bellAt = performance.now()
      } else if (!climbProgressState.warnedThisVisit) {
        climbProgressState.warnedThisVisit = true
        choco.showToast('Cherry Summit! Climb the spiral trail from the base to earn the Cherry Topper.')
      }
    } else if (!onSummitDeck && ovDist > SUMMIT_OVERLOOK.radius + 14) {
      climbProgressState.warnedThisVisit = false
    }

    // Summit presence & proximity prompt for Cherry Summit interactive stations
    const nearSummitElevation = Math.abs(characterState.position.y - SUMMIT_OVERLOOK.y) < 4.5
    const isOnSummit = nearSummitElevation && ovDist < 22.5
    if (choco.onSummit !== isOnSummit) {
      choco.setOnSummit(isOnSummit)
    }

    let nextSummitAction: SummitActionKind | null = null
    if (nearSummitElevation) {
      if (Math.hypot(x - SUMMIT_STATIONS.slideEntry.x, z - SUMMIT_STATIONS.slideEntry.z) < 4.4) {
        nextSummitAction = 'slide'
      } else if (Math.hypot(x - SUMMIT_STATIONS.telescope.x, z - SUMMIT_STATIONS.telescope.z) < 4.1) {
        nextSummitAction = 'telescope'
      } else if (Math.hypot(x - SUMMIT_STATIONS.postcardSpot.x, z - SUMMIT_STATIONS.postcardSpot.z) < 3.6) {
        nextSummitAction = 'postcard'
      }
    }
    if (choco.nearSummitAction !== nextSummitAction) {
      choco.setNearSummitAction(nextSummitAction)
    }

    if (groupRef.current) {
      groupRef.current.position.copy(characterState.position)
      groupRef.current.rotation.set(0, characterState.yaw, 0)
    }
    if (spriteGroupRef.current) {
      spriteGroupRef.current.visible = mode !== 'firstperson' && !hideMascot
      // Cheerful hop + twirl when tapping Pose in Postcard Mode
      const poseAge = (performance.now() - choco.postcardPoseAt) / 1000
      if (poseAge >= 0 && poseAge < 1.45) {
        const hop = Math.abs(Math.sin(poseAge * Math.PI * 2.1)) * 0.95 * (1 - poseAge / 1.45)
        const spin = Math.sin((poseAge / 1.45) * Math.PI) * Math.PI * 2
        spriteGroupRef.current.position.y = hop
        spriteGroupRef.current.rotation.y = spin
        spriteGroupRef.current.rotation.z = Math.sin(poseAge * 14) * 0.16 * (1 - poseAge / 1.45)
      } else {
        spriteGroupRef.current.position.y = 0
        spriteGroupRef.current.rotation.set(0, 0, 0)
      }
    }
    if (shadowRef.current && shadowMatRef.current) {
      const showShadow = mode !== 'firstperson' && !hideMascot && characterState.swim < 0.5
      shadowRef.current.visible = showShadow
      if (showShadow) {
        shadowRef.current.position.set(x, baseGroundY + 0.08, z)
        const airScale = clamp(1 - characterState.airHeight * 0.045, 0.42, 1)
        shadowRef.current.scale.setScalar(2.45 * airScale)
        shadowMatRef.current.opacity = 0.72 * airScale * (1 - characterState.swim)
      }
    }
    tickDust()
  })

  return (
    <>
      <group ref={groupRef}>
        <group ref={spriteGroupRef}>
          <ActiveAvatar avatarId={avatarId} />
          <MascotHat avatarId={avatarId} hatId={hatId} />
        </group>
        {/* Hero-sized fluffy pastel cotton-candy glider cloud & triple spun-sugar ribbons */}
        <group ref={gliderRef} visible={false} position={[0, 0.34, 0]}>
          {/* Vibrant cotton-candy pink core so the cloud pops clearly against any sky or terrain */}
          <mesh position={[0, 0.08, 0]} scale={[2.35, 0.92, 1.95]}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color={candy.candyPink} emissive={candy.strawberryDeep} emissiveIntensity={0.42} roughness={0.86} />
          </mesh>
          <mesh position={[-1.65, 0.14, -0.15]} scale={[1.45, 0.84, 1.38]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={candy.strawberry} emissive={candy.candyPink} emissiveIntensity={0.28} roughness={0.88} />
          </mesh>
          <mesh position={[1.65, 0.14, -0.15]} scale={[1.45, 0.84, 1.38]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={candy.strawberry} emissive={candy.candyPink} emissiveIntensity={0.28} roughness={0.88} />
          </mesh>
          <mesh position={[-0.78, 0.06, 1.15]} scale={[1.22, 0.72, 1.12]}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color={candy.cloudPink} emissive={candy.strawberry} emissiveIntensity={0.24} roughness={0.9} />
          </mesh>
          <mesh position={[0.78, 0.06, 1.15]} scale={[1.22, 0.72, 1.12]}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color={candy.cloudPink} emissive={candy.strawberry} emissiveIntensity={0.24} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.28, -1.25]} scale={[1.45, 0.78, 1.25]}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color={candy.marshmallow} emissive={candy.cloudPink} emissiveIntensity={0.28} roughness={0.9} />
          </mesh>
          <mesh position={[-1.15, 0.34, -0.88]} scale={[0.98, 0.64, 0.96]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={candy.dreamLavender} emissive={candy.candyLavender} emissiveIntensity={0.26} roughness={0.9} />
          </mesh>
          <mesh position={[1.15, 0.34, -0.88]} scale={[0.98, 0.64, 0.96]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={candy.dreamLavender} emissive={candy.candyLavender} emissiveIntensity={0.26} roughness={0.9} />
          </mesh>
          {/* Soft glowing underside halo ring for instant silhouette readability */}
          <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.15, 0.14, 8, 28]} />
            <meshBasicMaterial color={candy.starCore} transparent opacity={0.68} toneMapped={false} />
          </mesh>
          {/* Nose & wingtip sparkle stars */}
          <mesh position={[0, 0.42, 2.1]} rotation={[0.4, 0.4, 0]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshBasicMaterial color={candy.starCore} toneMapped={false} />
          </mesh>
          <mesh position={[-2.65, 0.36, -0.1]} rotation={[0.3, 0.6, 0]}>
            <octahedronGeometry args={[0.24, 0]} />
            <meshBasicMaterial color={candy.starCore} toneMapped={false} />
          </mesh>
          <mesh position={[2.65, 0.36, -0.1]} rotation={[0.3, -0.6, 0]}>
            <octahedronGeometry args={[0.24, 0]} />
            <meshBasicMaterial color={candy.starCore} toneMapped={false} />
          </mesh>
          <mesh ref={ribbonLRef} position={[-1.95, 0.28, -3.65]} rotation={[-1.42, 0.08, 0.2]}>
            <planeGeometry args={[0.92, 6.2]} />
            <meshStandardMaterial
              color={candy.candyPink}
              emissive={candy.strawberryDeep}
              emissiveIntensity={0.65}
              transparent
              opacity={0.86}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={ribbonRRef} position={[1.95, 0.28, -3.65]} rotation={[-1.42, -0.08, -0.2]}>
            <planeGeometry args={[0.92, 6.2]} />
            <meshStandardMaterial
              color={candy.glideRibbonGold}
              emissive={candy.goldBright}
              emissiveIntensity={0.65}
              transparent
              opacity={0.86}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={ribbonCRef} position={[0, 0.2, -3.95]} rotation={[-1.46, 0, 0]}>
            <planeGeometry args={[0.58, 5.8]} />
            <meshStandardMaterial
              color={candy.sugarGlassEdge}
              emissive={candy.candyTeal}
              emissiveIntensity={0.55}
              transparent
              opacity={0.72}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
      {/* Pooled lightweight sugar-dust puffs for sprinting & landing */}
      {Array.from({ length: DUST_POOL_SIZE }, (_, i) => (
        <mesh
          key={`dp-${i}`}
          ref={(el) => {
            dustMeshRefs.current[i] = el
          }}
          visible={false}
        >
          <sphereGeometry args={[0.42, 7, 6]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? candy.cream : candy.cloudPink}
            transparent
            opacity={0.55}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          map={shadowTex}
          transparent
          depthWrite={false}
          opacity={0.72}
          side={DoubleSide}
        />
      </mesh>
    </>
  )
}
