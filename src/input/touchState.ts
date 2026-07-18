/**
 * Mirrors the shape of keyboard input but driven by on-screen touch buttons.
 * Car.tsx merges this with real keyboard state each frame.
 */
export const touchInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  drift: false,
}

export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0
}
