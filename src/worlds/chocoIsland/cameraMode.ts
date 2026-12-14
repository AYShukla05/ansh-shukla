import { MathUtils } from 'three'
import { characterState } from './characterState'
import { useGameStore } from '../../store/useGameStore'

export type CameraMode = 'chase' | 'orbit' | 'topdown'

// How far (in radians) the orbit camera is allowed to tilt. Kept well short
// of vertical (PI/2) on both ends — the low end so the camera can't dip
// under the ground plane looking up at the sky, the high end so "orbit"
// never fully overlaps with the dedicated top-down mode. Mirrors
// nightIsland's cameraMode.ts values.
const MIN_PITCH = 0.12
const MAX_PITCH = 1.3

const YAW_SPEED = 0.006
const PITCH_SPEED = 0.006

// A press has to move this many pixels before it commits to an orbit drag.
// Without this, a plain tap/click (dismissing a prompt, tapping the
// minimap) would silently flip the camera into orbit mode — same visual
// position as chase at that instant, so no jump is visible, but the camera
// would then stop following the character's turns, which reads as a bug
// rather than an intentional mode switch.
const DRAG_THRESHOLD = 5

// Two releases this close together in time and screen position count as a
// double-tap/double-click, snapping back to the default chase cam.
const DOUBLE_TAP_MS = 350
const DOUBLE_TAP_DIST = 24

export const cameraModeState = {
  mode: 'chase' as CameraMode,
  previousMode: 'chase' as CameraMode,
  // Absolute world-space yaw/pitch the orbit camera sits at — deliberately
  // NOT relative to characterState.yaw, so the character turning while
  // walking doesn't drag the held orbit angle back around with it.
  orbitYaw: 0,
  orbitPitch: 0,
  // Sets true on any explicit mode change (reset, top-down toggle) so the
  // next frame can snap straight there instead of easing in over the chase
  // cam's own damping window.
  snapPending: true,
}

// The pitch angle the chase cam's own fixed CAM_HEIGHT/CAM_DISTANCE
// geometry implies (atan2(height, distance)) — CameraRig sets this once on
// mount from its real tuned constants, so the first orbit drag always
// starts from exactly wherever the chase camera already was, with no
// visible jump.
let defaultPitch = 0.5344 // atan2(6.2, 10.5) fallback, overwritten by CameraRig on mount

export function setDefaultPitch(pitch: number) {
  defaultPitch = pitch
}

function clampPitch(pitch: number) {
  return MathUtils.clamp(pitch, MIN_PITCH, MAX_PITCH)
}

/** Back to the default chase cam, instantly. Also used on every world mount
 * so camera mode never carries over from a previous visit. */
export function resetCameraMode(): void {
  cameraModeState.mode = 'chase'
  cameraModeState.previousMode = 'chase'
  cameraModeState.orbitYaw = characterState.yaw
  cameraModeState.orbitPitch = defaultPitch
  cameraModeState.snapPending = true
}

/** Toggles the fixed top-down view, remembering whatever mode (chase or
 * orbit) was active so the second press restores it exactly. */
export function toggleTopDown(): void {
  if (cameraModeState.mode === 'topdown') {
    cameraModeState.mode = cameraModeState.previousMode
  } else {
    cameraModeState.previousMode = cameraModeState.mode
    cameraModeState.mode = 'topdown'
  }
  cameraModeState.snapPending = true
}

/**
 * Wires pointer-drag orbiting (mouse and touch alike, via Pointer Events)
 * plus the T/R keyboard shortcuts onto the R3F canvas. Gated on
 * controlsEnabled so camera-mode input can't fire while a content panel is
 * open. Mirrors nightIsland's cameraMode.ts control scheme so both worlds'
 * cameras behave the same way: drag anywhere to look around (the character
 * keeps walking under WASD/touch-stick regardless of camera angle — see
 * Character.tsx, which no longer special-cases any camera mode), a second
 * quick tap/click resets to chase, T toggles top-down, R resets.
 */
export function initCameraModeControls(domElement: HTMLElement): () => void {
  let pointerId: number | null = null
  let dragging = false
  let committed = false
  let startX = 0
  let startY = 0
  let lastX = 0
  let lastY = 0
  let lastReleaseTime = 0
  let lastReleaseX = 0
  let lastReleaseY = 0

  function controlsEnabled() {
    return useGameStore.getState().controlsEnabled
  }

  function beginOrbitDrag() {
    if (cameraModeState.mode === 'chase') {
      cameraModeState.orbitYaw = characterState.yaw
      cameraModeState.orbitPitch = defaultPitch
    }
    if (cameraModeState.mode !== 'topdown') {
      cameraModeState.mode = 'orbit'
    }
  }

  function handlePointerDown(e: PointerEvent) {
    if (!controlsEnabled() || pointerId !== null) return
    pointerId = e.pointerId
    dragging = true
    committed = false
    startX = lastX = e.clientX
    startY = lastY = e.clientY
  }

  function handlePointerMove(e: PointerEvent) {
    if (!dragging || e.pointerId !== pointerId) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY

    if (!committed) {
      const total = Math.hypot(e.clientX - startX, e.clientY - startY)
      if (total < DRAG_THRESHOLD) return
      committed = true
    }

    // Top-down is a fixed view — dragging while in it is a no-op (but still
    // tracked as "committed" so the eventual release isn't mistaken for a
    // tap toward a double-tap reset).
    if (cameraModeState.mode !== 'topdown') {
      beginOrbitDrag()
      cameraModeState.orbitYaw += dx * YAW_SPEED
      cameraModeState.orbitPitch = clampPitch(cameraModeState.orbitPitch - dy * PITCH_SPEED)
    }

    lastX = e.clientX
    lastY = e.clientY
  }

  function endDrag(e: PointerEvent) {
    if (e.pointerId !== pointerId) return

    if (!committed) {
      const now = performance.now()
      const dist = Math.hypot(e.clientX - lastReleaseX, e.clientY - lastReleaseY)
      if (now - lastReleaseTime < DOUBLE_TAP_MS && dist < DOUBLE_TAP_DIST) {
        resetCameraMode()
        lastReleaseTime = 0
      } else {
        lastReleaseTime = now
        lastReleaseX = e.clientX
        lastReleaseY = e.clientY
      }
    }

    dragging = false
    committed = false
    pointerId = null
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!controlsEnabled()) return
    if (e.code === 'KeyT') toggleTopDown()
    else if (e.code === 'KeyR') resetCameraMode()
  }

  domElement.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
  window.addEventListener('keydown', handleKeyDown)

  return () => {
    domElement.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('pointermove', handlePointerMove)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', endDrag)
    window.removeEventListener('keydown', handleKeyDown)
  }
}
