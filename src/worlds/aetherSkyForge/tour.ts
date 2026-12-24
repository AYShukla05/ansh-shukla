import { autopilotAirshipTo, clearAirshipTarget } from './airshipState'
import { cancelSkyArrivalIntro, skyCameraState } from './cameraMode'
import { SKY_DISTRICTS, SKY_VISTAS } from './islandLayout'
import { useSkyForgeStore } from './skyForgeStore'

let vistaTimer = 0
let vistaIdx = 0

export function startSkyTour(): void {
  const sf = useSkyForgeStore.getState()
  cancelSkyArrivalIntro()
  sf.setReelActive(false)
  sf.setActiveVista(null)
  skyCameraState.vistaPos = null
  skyCameraState.vistaLookAt = null
  skyCameraState.mode = 'follow'
  sf.setTourActive(true)
  sf.setTourStopIndex(0)
  goToTourStop(0)
}

export function goToTourStop(idx: number): void {
  const stop = SKY_DISTRICTS[(idx + SKY_DISTRICTS.length) % SKY_DISTRICTS.length]
  const tx = stop.position[0] - Math.sin(stop.facingYaw) * stop.approachDist
  const tz = stop.position[1] - Math.cos(stop.facingYaw) * stop.approachDist
  const ty = stop.deckY + stop.dockHoverY
  useSkyForgeStore.getState().setTourStopIndex(idx)
  autopilotAirshipTo(tx, ty, tz, stop.facingYaw)
}

export function stopSkyTour(): void {
  useSkyForgeStore.getState().setTourActive(false)
  clearAirshipTarget()
}

export function tickSkyTour(dt: number): void {
  const sf = useSkyForgeStore.getState()
  if (!sf.reelActive) {
    vistaTimer = 0
    return
  }
  vistaTimer += dt
  if (vistaTimer > 6.5 || !sf.activeVista) {
    if (sf.activeVista) {
      vistaIdx = (vistaIdx + 1) % SKY_VISTAS.length
      vistaTimer = 0
    } else {
      vistaIdx = 0
      vistaTimer = 0
    }
    const v = SKY_VISTAS[vistaIdx]
    sf.setActiveVista(v)
    skyCameraState.vistaPos = v.pos
    skyCameraState.vistaLookAt = v.lookAt
  }
}
