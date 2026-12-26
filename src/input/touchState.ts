/**
 * Mirrors keyboard input but driven by the on-screen joystick. Unlike the
 * keyboard's inherently boolean keys, throttle/steer are analog (-1..1) —
 * how far the joystick nub is dragged past its dead zone, not just whether
 * it's past it — so a light touch actually drives gently instead of always
 * snapping to full acceleration/lock-to-lock steering like a full key press
 * would. Car.tsx merges this with real keyboard state each frame.
 */
export const touchInput = {
  /** -1 (full reverse) .. 1 (full forward) */
  throttle: 0,
  /** -1 (full right) .. 1 (full left) — matches keyboard's left-positive convention */
  steer: 0,
  drift: false,
  /** True while the user is actively holding/dragging the touch joystick */
  active: false,
}

export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0
}
