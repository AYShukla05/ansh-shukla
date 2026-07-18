/**
 * Mutable, non-reactive autopilot state — mirrors the same pattern as
 * carState/touchInput (written every frame, read by Car.tsx alongside
 * real keyboard/touch input, so the existing physics and collision code
 * doesn't need a separate "autopilot mode" branch).
 */
export const autopilotState: { active: boolean; targetId: string | null } = {
  active: false,
  targetId: null,
}

export const autopilotInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
}

export function startAutopilot(buildingId: string) {
  autopilotState.active = true
  autopilotState.targetId = buildingId
}

export function stopAutopilot() {
  autopilotState.active = false
  autopilotState.targetId = null
  autopilotInput.forward = false
  autopilotInput.back = false
  autopilotInput.left = false
  autopilotInput.right = false
}
