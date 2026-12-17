// Deterministic value & fractal noise for Ice Island terrain, coastline, and snowdrifts.

function hash(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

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

export function fbm2D(x: number, z: number, octaves = 5): number {
  let sum = 0
  let amplitude = 0.5
  let frequency = 1
  let x0 = x
  let z0 = z
  for (let i = 0; i < octaves; i++) {
    sum += (noise2D(x0 * frequency, z0 * frequency) - 0.5) * 2 * amplitude
    amplitude *= 0.5
    frequency *= 2.03
    x0 += 29.3
    z0 += 17.7
  }
  return sum
}

export function fbm01(x: number, z: number, octaves = 5): number {
  return clamp01(fbm2D(x, z, octaves) * 0.5 + 0.5)
}

export function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

export function smoothstep(t: number): number {
  const c = clamp01(t)
  return c * c * (3 - 2 * c)
}

export function smoothstepEdges(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  return smoothstep((x - edge0) / (edge1 - edge0))
}
