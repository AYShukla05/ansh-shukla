// Tracks in-flight GraffitiDecal texture bakes so ReadySignal.tsx can wait
// for the whole wall of graffiti to actually be painted, not just the
// first WebGL frame — otherwise LoadingScreen lifted (and CameraRig's
// intro sweep started) while buildings were still visibly blank, with
// decals popping in underneath the reveal instead of being part of it.
//
// `everRegistered` guards against the one race this matters for: if
// ReadySignal's first useFrame happened to run before any GraffitiDecal's
// own mount effect has fired yet, `pending` would still read 0 and look
// "done" when really nothing has been counted. Once at least one decal has
// registered, `pending` is a reliable in-flight count from then on.
let pending = 0
let everRegistered = false

export function registerDecalPending() {
  pending++
  everRegistered = true
}

export function resolveDecalPending() {
  pending = Math.max(0, pending - 1)
}

export function areDecalsReady(): boolean {
  return everRegistered && pending === 0
}
