import type { ThreeEvent } from '@react-three/fiber'
import { characterState } from './characterState'
import { districts, type SectionId } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { getHarbourDeckHeightAt, HARBOUR_PROJECT_STOPS } from './harbourLayout'
import {
  getMountainTrailHeightAt,
  SUMMIT_OVERLOOK,
  SUMMIT_SKYWALK,
  SUMMIT_STATIONS,
  TRAILHEAD_POINT,
  TRAILHEAD_YAW,
} from './mountainTrailLayout'
import { HORIZON_ISLAND_POS, MOUNTAIN_CENTER } from './islandConfig'
import { resolveCharacterCollisions } from './structureColliders'
import { cameraModeState, cancelCameraIntro } from './cameraMode'
import { useChocoStore } from './chocoStore'
import { useGameStore } from '../../store/useGameStore'
import {
  playBounceSound,
  playGlideLaunchSound,
  playSlideSound,
  playStarCollectSound,
  playTelescopeChimeSound,
} from './chocoAudio'

/** Safe forecourt landing coordinates clear of solid colliders and inside triggerRadius. */
export const HOP_SPOTS: Record<SectionId, [number, number]> = {
  about: [-140, -129],
  skills: [-92, -82],
  project: [78, -158],
  experience: [58, 90],
  education: [160, 79],
  contact: [-78, 19],
}

/** Shared click-to-walk autopilot target (module singleton — zero React re-renders). */
export const walkTargetState = {
  active: false,
  x: 0,
  z: 0,
  y: 0,
  openSectionId: null as string | null,
  startedAt: 0,
}

export function setWalkTarget(
  x: number,
  z: number,
  openSectionId: string | null = null,
  explicitY?: number,
): void {
  const deckY = getHarbourDeckHeightAt(x, z)
  const trailY = getMountainTrailHeightAt(x, z)
  walkTargetState.active = true
  walkTargetState.x = x
  walkTargetState.z = z
  walkTargetState.y =
    typeof explicitY === 'number'
      ? explicitY
      : Math.max(getTerrainHeight(x, z), deckY ?? -Infinity, trailY ?? -Infinity)
  walkTargetState.openSectionId = openSectionId
  walkTargetState.startedAt = performance.now()
  cancelCameraIntro()
}

export function clearWalkTarget(): void {
  walkTargetState.active = false
  walkTargetState.openSectionId = null
}

/** Shared click-to-walk guard for ground, mountain trail, bridges, and harbour decks. */
export function tryWalkToClick(e: ThreeEvent<MouseEvent>, minY = -0.25): boolean {
  if (e.delta > 5) return false
  if (!useGameStore.getState().controlsEnabled) return false
  const choco = useChocoStore.getState()
  if (choco.postcardMode || choco.ridingRaft || choco.sliding || choco.gliding || choco.telescopeActive) return false
  const pt = e.point
  if (pt.y < minY) return false
  setWalkTarget(pt.x, pt.z, null, pt.y)
  return true
}

/** Lightweight timestamps/deadlines driving playful clickable 3D landmark reactions. */
export const interactionPulseState = {
  trainBellAt: -10000,
  workshopBoostUntil: -10000,
  summitBurstAt: -10000,
  windmillGustUntil: -10000,
  fountainPulseAt: -10000,
  bellAt: -10000,
  academyAt: -10000,
  bakeryAt: -10000,
  beanstalkAt: -10000,
  shipHornAt: {} as Record<string, number>,
}

/** Rainbow slide live progress (mutated in useFrame, zero React re-renders). */
export const slideState = {
  active: false,
  t: 0,
  curveT: 0,
  startedAt: 0,
}

export function startRainbowSlide(): void {
  const choco = useChocoStore.getState()
  if (choco.sliding || choco.gliding || choco.telescopeActive) return
  if (choco.ridingRaft) choco.setRidingRaft(false)
  clearWalkTarget()
  cancelCameraIntro()
  slideState.active = true
  slideState.t = 0
  slideState.curveT = 0
  slideState.startedAt = performance.now()
  choco.setSliding(true)
  choco.setOnSummit(false)
  choco.setNearSummitAction(null)
  playSlideSound()
}

export function stopRainbowSlide(): void {
  slideState.active = false
  slideState.t = 0
  slideState.curveT = 0
  if (useChocoStore.getState().sliding) {
    useChocoStore.getState().setSliding(false)
  }
}

/** Express Sugar-Glide live arc state (mutated in useFrame, zero React re-renders). */
export const glideState = {
  active: false,
  sx: 0,
  sy: 0,
  sz: 0,
  tx: 0,
  ty: 0,
  tz: 0,
  peakY: 0,
  targetYaw: 0,
  label: '',
  duration: 2.0,
  startedAt: 0,
  t: 0,
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

export function stopGlide(): void {
  glideState.active = false
  glideState.t = 0
  glideState.label = ''
  if (useChocoStore.getState().gliding) {
    useChocoStore.getState().setGliding(false, null)
  }
}

export function finishGlideNow(): void {
  if (!glideState.active) {
    if (useChocoStore.getState().gliding) {
      useChocoStore.getState().setGliding(false, null)
    }
    return
  }
  const { tx, ty, tz, targetYaw } = glideState
  glideState.active = false
  glideState.t = 0
  glideState.label = ''
  characterState.position.set(tx, ty, tz)
  characterState.speed = 0
  characterState.velocityY = 0
  characterState.airHeight = 0
  characterState.yaw = targetYaw
  cameraModeState.chaseYaw = targetYaw
  cameraModeState.orbitYaw = targetYaw
  cameraModeState.birdYaw = targetYaw
  useChocoStore.getState().setGliding(false, null)
  triggerDustBurst(tx, ty, tz, 12)
  playBounceSound()
}

export function startGlideToPoint(x: number, z: number, yaw: number, label: string, silent = false): void {
  if (prefersReducedMotion()) {
    hopToPoint(x, z, yaw, silent)
    return
  }
  const choco = useChocoStore.getState()
  const safe = resolveCharacterCollisions(x, z, 1.05)
  const deckY = getHarbourDeckHeightAt(safe.x, safe.z)
  const trailY = getMountainTrailHeightAt(safe.x, safe.z)
  const ty = Math.max(getTerrainHeight(safe.x, safe.z), deckY ?? -Infinity, trailY ?? -Infinity)

  const sx = characterState.position.x
  const sy = characterState.position.y
  const sz = characterState.position.z
  const dist = Math.hypot(safe.x - sx, safe.z - sz)

  if (dist < 14 && Math.abs(ty - sy) < 12) {
    clearWalkTarget()
    characterState.yaw = yaw
    cameraModeState.chaseYaw = yaw
    cameraModeState.orbitYaw = yaw
    if (!silent) choco.showToast(`Already at ${label}!`)
    return
  }

  if (choco.ridingRaft) choco.setRidingRaft(false)
  if (choco.sliding) stopRainbowSlide()
  if (choco.telescopeActive) choco.closeTelescope()
  if (choco.postcardMode) {
    clearPostcardCamera()
    choco.setPostcardMode(false)
  }
  clearWalkTarget()
  cancelCameraIntro()
  choco.setWaypoint(null)
  choco.setOnSummit(false)
  choco.setNearSummitAction(null)

  let maxObsY = Math.max(sy, ty)
  const samples = 28
  for (let i = 0; i <= samples; i++) {
    const u = i / samples
    const px = sx + (safe.x - sx) * u
    const pz = sz + (safe.z - sz) * u
    const terr = getTerrainHeight(px, pz)
    const tr = getMountainTrailHeightAt(px, pz) ?? -Infinity
    let h = Math.max(terr, tr)
    if (Math.hypot(px - MOUNTAIN_CENTER[0], pz - MOUNTAIN_CENTER[1]) < 34) h = Math.max(h, 140)
    if (Math.hypot(px + 100, pz - 30) < 32) h = Math.max(h, 72)
    if (Math.hypot(px - 65, pz - 100) < 20) h = Math.max(h, 74)
    if (h > maxObsY) maxObsY = h
  }

  const peakY = Math.max(Math.max(sy, ty) + Math.min(62, Math.max(18, dist * 0.16)), maxObsY + 18)
  const duration = Math.max(2.2, Math.min(3.9, 1.7 + dist / 130))

  glideState.active = true
  glideState.sx = sx
  glideState.sy = sy
  glideState.sz = sz
  glideState.tx = safe.x
  glideState.ty = ty
  glideState.tz = safe.z
  glideState.peakY = peakY
  glideState.targetYaw = yaw
  glideState.label = label
  glideState.duration = duration
  glideState.startedAt = performance.now()
  glideState.t = 0

  choco.setGliding(true, label)
  if (!silent) {
    playGlideLaunchSound()
    choco.showToast(`Gliding to ${label}…`)
  }
}

export function glideToDistrict(id: SectionId, silent = false): void {
  const target = districts.find((d) => d.id === id)
  const spot = HOP_SPOTS[id]
  if (!target || !spot) return
  const [hx, hz] = spot
  const yaw = Math.atan2(target.position[0] - hx, target.position[1] - hz)
  startGlideToPoint(hx, hz, yaw, target.label, silent)
}

export function glideToProjectShip(projectTitle: string, silent = false): boolean {
  const stop = HARBOUR_PROJECT_STOPS.find(
    (s) => s.projectTitle.toLowerCase() === projectTitle.toLowerCase(),
  )
  if (!stop) {
    glideToDistrict('project', silent)
    return false
  }
  const [hx, hz] = HOP_SPOTS.project
  const yaw = Math.atan2(stop.position[0] - hx, stop.position[1] - hz)
  startGlideToPoint(hx, hz, yaw, stop.projectTitle, silent)
  return true
}

export function glideToSpot(spot: 'summit' | 'trail', silent = false): void {
  if (spot === 'summit') {
    resetClimbProgress()
    startGlideToPoint(SUMMIT_OVERLOOK.x, SUMMIT_OVERLOOK.z, SUMMIT_OVERLOOK.viewYaw, 'Cherry Summit', silent)
  } else {
    const fx = Math.sin(TRAILHEAD_YAW)
    const fz = Math.cos(TRAILHEAD_YAW)
    startGlideToPoint(
      TRAILHEAD_POINT[0] - fx * 3.5,
      TRAILHEAD_POINT[1] - fz * 3.5,
      TRAILHEAD_YAW,
      'Mountain Trail',
      silent,
    )
  }
}

/** Tracks whether the visitor climbed Cake Mountain on foot (passed mid-trail
 *  without hopping straight up) to award the Cherry Summit Topper. */
export const climbProgressState = {
  touchedMidTrail: false,
  warnedThisVisit: false,
}

export function resetClimbProgress(): void {
  climbProgressState.touchedMidTrail = false
  climbProgressState.warnedThisVisit = false
}

/** One-shot landing burst coordinates for the mascot sugar-dust puff pool. */
export const dustBurstState = {
  landingAt: -10000,
  x: 0,
  y: 0,
  z: 0,
  count: 8,
}

export function triggerDustBurst(x: number, y: number, z: number, count = 8): void {
  dustBurstState.landingAt = performance.now()
  dustBurstState.x = x
  dustBurstState.y = y
  dustBurstState.z = z
  dustBurstState.count = count
}

/** Optional framed vista when entering Postcard Mode from the summit photo spot
 *  or lookout telescope. Released immediately when the user drags or exits. */
export const postcardCameraState = {
  active: false,
  camX: 0,
  camY: 0,
  camZ: 0,
  lookX: 0,
  lookY: 0,
  lookZ: 0,
  captionOverride: null as string | null,
}

export function clearPostcardCamera(): void {
  postcardCameraState.active = false
  postcardCameraState.captionOverride = null
}

export interface TelescopeTarget {
  id: string
  label: string
  subtitle: string
  camPos?: [number, number, number]
  lookAt: [number, number, number]
  fov: number
  mystery?: boolean
}

const SKY_TIP_CAM: [number, number, number] = [
  SUMMIT_SKYWALK.endX + Math.cos(SUMMIT_SKYWALK.angle) * 2.5,
  SUMMIT_SKYWALK.y + 4.2,
  SUMMIT_SKYWALK.endZ + Math.sin(SUMMIT_SKYWALK.angle) * 2.5,
]

export const TELESCOPE_TARGETS: readonly TelescopeTarget[] = [
  {
    id: 'panorama',
    label: 'Bonbon Isle Panorama',
    subtitle: 'Full Island Vista',
    camPos: SKY_TIP_CAM,
    lookAt: [8, 36, -24],
    fov: 54,
  },
  {
    id: 'waterfall',
    label: 'Chocolate Waterfall',
    subtitle: 'Cascade & Plunge Pool',
    camPos: [16, 54, -8],
    lookAt: [-44, 52, 90],
    fov: 50,
  },
  {
    id: 'uncharted',
    label: 'Uncharted Horizon',
    subtitle: 'Shrouded in Sea Mist',
    camPos: [-84, 96, 208],
    lookAt: [HORIZON_ISLAND_POS[0] + 10, 62, HORIZON_ISLAND_POS[1]],
    fov: 30,
    mystery: true,
  },
  {
    id: 'contact',
    label: 'Candy Castle',
    subtitle: 'Contact · Grand Keep & Gate',
    camPos: [-40, 34, -8],
    lookAt: [-100, 26, 30],
    fov: 44,
  },
  {
    id: 'project',
    label: 'Project Harbour',
    subtitle: 'Projects · Galleon Fleet',
    camPos: [132, 34, -248],
    lookAt: [76, 12, -180],
    fov: 44,
  },
  {
    id: 'education',
    label: 'Cupcake Academy',
    subtitle: 'Education · Star Crown Hall',
    camPos: [122, 26, 46],
    lookAt: [165, 19, 95],
    fov: 42,
  },
  {
    id: 'experience',
    label: 'Toffee Beanstalk',
    subtitle: 'Experience · Sky-High Vine',
    camPos: [108, 42, 42],
    lookAt: [65, 31, 100],
    fov: 48,
  },
  {
    id: 'skills',
    label: "Toffee Tinker's Workshop",
    subtitle: 'Skills · Clockwork Bakery',
    camPos: [-56, 22, -108],
    lookAt: [-100, 14, -70],
    fov: 42,
  },
  {
    id: 'about',
    label: 'Gingerbread Village',
    subtitle: 'About · Sugar Hamlet',
    camPos: [-102, 24, -100],
    lookAt: [-140, 10, -138],
    fov: 44,
  },
  {
    id: 'windmill',
    label: 'Candy Windmill',
    subtitle: 'Scenic · Hilltop Sails',
    camPos: [112, 34, -118],
    lookAt: [155, 25, -80],
    fov: 42,
  },
]

export function getTelescopeEyePosition(): [number, number, number] {
  return [SUMMIT_STATIONS.telescope.x, SUMMIT_STATIONS.telescope.y + 3.05, SUMMIT_STATIONS.telescope.z]
}

export function enterTelescopeView(index = 0): void {
  const choco = useChocoStore.getState()
  if (choco.sliding || choco.gliding || choco.postcardMode) return
  clearWalkTarget()
  cancelCameraIntro()
  choco.openTelescope(index)
  choco.setNearSummitAction(null)
  playTelescopeChimeSound()
}

export function requestSummitPostcard(): void {
  const choco = useChocoStore.getState()
  if (choco.sliding || choco.gliding) return
  clearWalkTarget()
  cancelCameraIntro()
  const cos = Math.cos(SUMMIT_SKYWALK.angle)
  const sin = Math.sin(SUMMIT_SKYWALK.angle)
  const spot = SUMMIT_STATIONS.postcardSpot
  characterState.position.set(spot.x, spot.y, spot.z)
  characterState.speed = 0
  characterState.yaw = Math.atan2(-cos, -sin)
  const camR = SUMMIT_OVERLOOK.radius + 1.8
  postcardCameraState.active = true
  postcardCameraState.camX = SUMMIT_OVERLOOK.x + cos * camR - sin * 2.2
  postcardCameraState.camY = SUMMIT_OVERLOOK.y + 4.0
  postcardCameraState.camZ = SUMMIT_OVERLOOK.z + sin * camR + cos * 2.2
  postcardCameraState.lookX = 10
  postcardCameraState.lookY = 42
  postcardCameraState.lookZ = -26
  postcardCameraState.captionOverride = 'Wish you were here · Cherry Summit'
  choco.setPostcardFov(58)
  choco.setPostcardMode(true)
  choco.triggerPostcardPose()
}

export function requestTelescopePostcard(): void {
  const choco = useChocoStore.getState()
  const target = TELESCOPE_TARGETS[choco.telescopeIndex % TELESCOPE_TARGETS.length]
  const [ex, ey, ez] = target.camPos ?? getTelescopeEyePosition()
  postcardCameraState.active = true
  postcardCameraState.camX = ex
  postcardCameraState.camY = ey
  postcardCameraState.camZ = ez
  postcardCameraState.lookX = target.lookAt[0]
  postcardCameraState.lookY = target.lookAt[1]
  postcardCameraState.lookZ = target.lookAt[2]
  postcardCameraState.captionOverride = target.mystery
    ? 'Uncharted Horizon · Beyond the Mist'
    : target.id === 'panorama'
      ? 'Bonbon Isle Panorama · Cherry Summit'
      : `${target.label} · Bonbon Isle`
  choco.setPostcardFov(target.fov)
  choco.setPostcardMode(true)
}

export function hopToPoint(x: number, z: number, yaw: number, silent = false): void {
  const choco = useChocoStore.getState()
  if (choco.ridingRaft) choco.setRidingRaft(false)
  if (choco.sliding) stopRainbowSlide()
  if (choco.gliding || glideState.active) stopGlide()
  if (choco.telescopeActive) choco.closeTelescope()
  clearWalkTarget()
  cancelCameraIntro()
  const safe = resolveCharacterCollisions(x, z, 1.05)
  const deckY = getHarbourDeckHeightAt(safe.x, safe.z)
  const trailY = getMountainTrailHeightAt(safe.x, safe.z)
  const landY = Math.max(
    getTerrainHeight(safe.x, safe.z),
    deckY ?? -Infinity,
    trailY ?? -Infinity,
  )
  characterState.position.set(safe.x, landY, safe.z)
  characterState.speed = 0
  characterState.velocityY = 0
  characterState.airHeight = 0
  characterState.yaw = yaw
  cameraModeState.chaseYaw = yaw
  cameraModeState.orbitYaw = yaw
  cameraModeState.birdYaw = yaw
  cameraModeState.snapPending = true
  if (!silent) playStarCollectSound(2)
}

export function hopToDistrict(id: SectionId, silent = false): void {
  const target = districts.find((d) => d.id === id)
  const spot = HOP_SPOTS[id]
  if (!target || !spot) return
  const [hx, hz] = spot
  const yaw = Math.atan2(target.position[0] - hx, target.position[1] - hz)
  hopToPoint(hx, hz, yaw, silent)
}

export function hopToProjectShip(projectTitle: string, silent = false): boolean {
  const stop = HARBOUR_PROJECT_STOPS.find(
    (s) => s.projectTitle.toLowerCase() === projectTitle.toLowerCase(),
  )
  if (!stop) {
    hopToDistrict('project', silent)
    return false
  }
  const [hx, hz] = HOP_SPOTS.project
  const yaw = Math.atan2(stop.position[0] - hx, stop.position[1] - hz)
  hopToPoint(hx, hz, yaw, silent)
  return true
}

export function hopToSpot(spot: 'summit' | 'trail', silent = false): void {
  if (spot === 'summit') {
    // Teleporting directly does not count as climbing the spiral trail on foot.
    resetClimbProgress()
    hopToPoint(SUMMIT_OVERLOOK.x, SUMMIT_OVERLOOK.z, SUMMIT_OVERLOOK.viewYaw, silent)
  } else {
    hopToPoint(TRAILHEAD_POINT[0], TRAILHEAD_POINT[1], TRAILHEAD_YAW, silent)
  }
}
