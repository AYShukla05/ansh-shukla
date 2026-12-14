// Deterministic hash-based value noise — no external noise library, no
// asset loading. Just enough organic variation to keep the coastline,
// hills and mountain face from reading as perfectly regular shapes.
//
// Deliberately NO ridged/craggy variant here: this rebuild's whole shape
// language is soft and creamy (see the rebuild plan), so terrain only ever
// stacks smooth rolling octaves — nothing that folds around a zero crossing
// into sharp connected ridge lines.

function hash(x: number, z: number): number {
  const n = Math.sin(x * 91.71 + z * 217.39) * 51293.7413
  return n - Math.floor(n)
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/** Smooth value noise in roughly 0..1. */
export function noise2D(x: number, z: number): number {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const xf = fade(x - xi)
  const zf = fade(z - zi)

  const a = hash(xi, zi)
  const b = hash(xi + 1, zi)
  const c = hash(xi, zi + 1)
  const d = hash(xi + 1, zi + 1)

  const top = a + (b - a) * xf
  const bottom = c + (d - c) * xf
  return top + (bottom - top) * zf
}

/** 5-octave fractal noise, centred on 0 (roughly -1..1). Stacking a few
 * octaves at falling amplitude / rising frequency breaks a single value
 * field's lattice-aligned regularity into something organic. */
export function fbm2D(x: number, z: number): number {
  let sum = 0
  let amplitude = 0.5
  let frequency = 1
  let x0 = x
  let z0 = z
  for (let i = 0; i < 5; i++) {
    sum += (noise2D(x0 * frequency, z0 * frequency) - 0.5) * 2 * amplitude
    amplitude *= 0.5
    frequency *= 2.02
    x0 += 31.7
    z0 += 12.1
  }
  return sum
}

/** 0..1 fbm, handy for blend factors and colour jitter. */
export function fbm01(x: number, z: number): number {
  return fbm2D(x, z) * 0.5 + 0.5
}

export function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

export function smoothstep(t: number): number {
  const c = clamp01(t)
  return c * c * (3 - 2 * c)
}

/** smoothstep with explicit edges, matching GLSL's own signature. */
export function smoothstepEdges(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  return smoothstep((x - edge0) / (edge1 - edge0))
}

export function mixNum(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
