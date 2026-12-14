// Pure point-list generators for trims, rows and rings. Kept in a plain
// .ts module (not detailKit.tsx) so that file can stay components-only and
// Fast Refresh keeps working.

export function circleRimPoints(radius: number, count: number, cx = 0, cz = 0): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2
    return [cx + Math.cos(a) * radius, cz + Math.sin(a) * radius] as [number, number]
  })
}

export function rectPerimeterPoints(w: number, d: number, spacing: number): [number, number][] {
  const pts: [number, number][] = []
  const nx = Math.max(2, Math.round(w / spacing))
  const nz = Math.max(2, Math.round(d / spacing))
  for (let i = 0; i < nx; i++) {
    const x = -w / 2 + (i / (nx - 1)) * w
    pts.push([x, -d / 2], [x, d / 2])
  }
  for (let i = 1; i < nz - 1; i++) {
    const z = -d / 2 + (i / (nz - 1)) * d
    pts.push([-w / 2, z], [w / 2, z])
  }
  return pts
}
