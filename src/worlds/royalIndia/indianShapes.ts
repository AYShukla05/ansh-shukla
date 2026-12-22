import { ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from 'three'

/**
 * Shared authentic curved Indian architectural geometries (Lathe & Extrude with bevels).
 * Cached lazily so silhouettes read unmistakably as Taj/Rajput bulbous onion domes,
 * cusped multifoil Mughal arches, fluted lotus columns, Nagara shikharas & kalasha finials.
 */

let cachedShikhara: LatheGeometry | null = null
let cachedRekhaDeula: LatheGeometry | null = null
let cachedAmalaka: LatheGeometry | null = null
let cachedLotusDome: LatheGeometry | null = null
let cachedMughalDome: LatheGeometry | null = null
let cachedFlutedPillar: LatheGeometry | null = null
let cachedKalasha: LatheGeometry | null = null
let cachedRoyalUrn: LatheGeometry | null = null
const cachedArchMap = new Map<string, ExtrudeGeometry>()

/** Classic parabolic curvilinear Nagara shikhara spire (Khajuraho / North India). */
export function getShikharaGeometry(): LatheGeometry {
  if (cachedShikhara) return cachedShikhara
  const pts: Vector2[] = []
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const r = 4.6 * Math.pow(1 - t * 0.78, 0.72) + Math.sin(t * Math.PI * 10) * 0.14
    pts.push(new Vector2(Math.max(0.2, r), t * 14.5))
  }
  cachedShikhara = new LatheGeometry(pts, 16)
  cachedShikhara.computeVertexNormals()
  return cachedShikhara
}

/** Taller narrow ribbed Kalinga rekha-deula profile (Konark / Bhubaneswar). */
export function getRekhaDeulaGeometry(): LatheGeometry {
  if (cachedRekhaDeula) return cachedRekhaDeula
  const pts: Vector2[] = []
  const steps = 14
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const r = 2.6 * Math.pow(1 - t * 0.74, 0.68) + Math.sin(t * Math.PI * 9) * 0.12
    pts.push(new Vector2(Math.max(0.15, r), t * 11.4))
  }
  cachedRekhaDeula = new LatheGeometry(pts, 14)
  cachedRekhaDeula.computeVertexNormals()
  return cachedRekhaDeula
}

/** Fluted cushion-like stone amalaka disc capping Nagara & Kalinga spires. */
export function getAmalakaGeometry(): LatheGeometry {
  if (cachedAmalaka) return cachedAmalaka
  const pts: Vector2[] = [
    new Vector2(0.05, 0),
    new Vector2(1.4, 0.12),
    new Vector2(2.15, 0.45),
    new Vector2(2.25, 0.75),
    new Vector2(1.9, 1.08),
    new Vector2(1.1, 1.25),
    new Vector2(0.05, 1.28),
  ]
  cachedAmalaka = new LatheGeometry(pts, 20)
  cachedAmalaka.computeVertexNormals()
  return cachedAmalaka
}

/** Classic fluted bulbous Indian lotus kalasha dome. */
export function getLotusDomeGeometry(): LatheGeometry {
  if (cachedLotusDome) return cachedLotusDome
  const pts: Vector2[] = [
    new Vector2(0.05, 0),
    new Vector2(1.75, 0.1),
    new Vector2(2.15, 0.65),
    new Vector2(2.2, 1.25),
    new Vector2(1.92, 1.95),
    new Vector2(1.28, 2.55),
    new Vector2(0.55, 2.95),
    new Vector2(0.05, 3.2),
  ]
  cachedLotusDome = new LatheGeometry(pts, 24)
  cachedLotusDome.computeVertexNormals()
  return cachedLotusDome
}

/** Iconic Taj Mahal / Rajput bulbous onion dome with pinched neck & inverted-lotus padmakosha collar. */
export function getMughalOnionDomeGeometry(): LatheGeometry {
  if (cachedMughalDome) return cachedMughalDome
  const pts: Vector2[] = [
    new Vector2(0.76, 0.0), // pinched base drum neck
    new Vector2(0.84, 0.14),
    new Vector2(0.98, 0.34), // swells gracefully outward
    new Vector2(1.06, 0.62), // bold classic Mughal belly
    new Vector2(1.01, 0.94),
    new Vector2(0.84, 1.24),
    new Vector2(0.58, 1.50),
    new Vector2(0.32, 1.68), // lotus crown lip
    new Vector2(0.16, 1.82),
    new Vector2(0.03, 1.92),
  ]
  cachedMughalDome = new LatheGeometry(pts, 28)
  cachedMughalDome.computeVertexNormals()
  return cachedMughalDome
}

/** Sculpted Rajput/Mughal tapered column with moulded plinth, lotus shaft & bracket capital. */
export function getFlutedPillarGeometry(): LatheGeometry {
  if (cachedFlutedPillar) return cachedFlutedPillar
  const pts: Vector2[] = [
    new Vector2(0.58, 0.0),
    new Vector2(0.58, 0.28),
    new Vector2(0.46, 0.42),
    new Vector2(0.36, 0.56), // lower lotus pot base
    new Vector2(0.28, 0.72),
    new Vector2(0.24, 1.6),
    new Vector2(0.21, 2.9),
    new Vector2(0.20, 3.65),
    new Vector2(0.32, 3.82), // flared lotus capital
    new Vector2(0.46, 4.02),
    new Vector2(0.52, 4.18),
    new Vector2(0.52, 4.35),
  ]
  cachedFlutedPillar = new LatheGeometry(pts, 12)
  cachedFlutedPillar.computeVertexNormals()
  return cachedFlutedPillar
}

/** Stacked golden Indian kalasha finial (three graduating brass spheres + lotus needle). */
export function getKalashaFinialGeometry(): LatheGeometry {
  if (cachedKalasha) return cachedKalasha
  const pts: Vector2[] = [
    new Vector2(0.02, 0.0),
    new Vector2(0.34, 0.04),
    new Vector2(0.22, 0.14),
    new Vector2(0.44, 0.34), // lower pot
    new Vector2(0.18, 0.56),
    new Vector2(0.32, 0.74), // mid pot
    new Vector2(0.12, 0.92),
    new Vector2(0.22, 1.06), // upper bead
    new Vector2(0.06, 1.24),
    new Vector2(0.02, 1.68), // crescent spire tip
  ]
  cachedKalasha = new LatheGeometry(pts, 16)
  cachedKalasha.computeVertexNormals()
  return cachedKalasha
}

/** Carved temple/garden brass or sandstone lotus planter urn. */
export function getRoyalUrnGeometry(): LatheGeometry {
  if (cachedRoyalUrn) return cachedRoyalUrn
  const pts: Vector2[] = [
    new Vector2(0.02, 0.0),
    new Vector2(0.48, 0.0),
    new Vector2(0.42, 0.14),
    new Vector2(0.22, 0.28),
    new Vector2(0.56, 0.56),
    new Vector2(0.68, 0.88),
    new Vector2(0.48, 1.12),
    new Vector2(0.62, 1.26),
    new Vector2(0.52, 1.32),
  ]
  cachedRoyalUrn = new LatheGeometry(pts, 18)
  cachedRoyalUrn.computeVertexNormals()
  return cachedRoyalUrn
}

/** True beveled cusped Mughal/Rajput ogee arch portal cutout wall!
 *  Builds an outer rectangular portal wall with a graceful pointed 4-centered Mughal arch opening. */
export function getCuspedArchWallGeometry(
  outerW: number,
  outerH: number,
  archHalfW: number,
  archBaseH: number,
  archSpringH: number,
  archPeakH: number,
  depth: number,
): ExtrudeGeometry {
  const key = `${outerW}_${outerH}_${archHalfW}_${archBaseH}_${archSpringH}_${archPeakH}_${depth}`
  const existing = cachedArchMap.get(key)
  if (existing) return existing

  const hw = outerW * 0.5
  const shape = new Shape()
  shape.moveTo(-hw, 0)
  shape.lineTo(hw, 0)
  shape.lineTo(hw, outerH)
  shape.lineTo(-hw, outerH)
  shape.closePath()

  // Graceful pointed Mughal/Buland-Darwaza arch hole with subtle cusped shoulders
  const hole = new Shape()
  hole.moveTo(-archHalfW, archBaseH)
  hole.lineTo(-archHalfW, archSpringH)
  hole.quadraticCurveTo(-archHalfW * 0.92, archSpringH + (archPeakH - archSpringH) * 0.52, -archHalfW * 0.42, archSpringH + (archPeakH - archSpringH) * 0.78)
  hole.quadraticCurveTo(-archHalfW * 0.16, archPeakH - 0.15, 0, archPeakH)
  hole.quadraticCurveTo(archHalfW * 0.16, archPeakH - 0.15, archHalfW * 0.42, archSpringH + (archPeakH - archSpringH) * 0.78)
  hole.quadraticCurveTo(archHalfW * 0.92, archSpringH + (archPeakH - archSpringH) * 0.52, archHalfW, archSpringH)
  hole.lineTo(archHalfW, archBaseH)
  hole.closePath()
  shape.holes.push(hole)

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.14,
    bevelSegments: 2,
    curveSegments: 16,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  cachedArchMap.set(key, geo)
  return geo
}

let cachedBellCapital: LatheGeometry | null = null
let cachedSamvarana: LatheGeometry | null = null
const cachedBeamMap = new Map<string, ExtrudeGeometry>()

/** Iconic Ashokan / Sarnath inverted fluted lotus-bell pillar capital. */
export function getAshokaBellCapitalGeometry(): LatheGeometry {
  if (cachedBellCapital) return cachedBellCapital
  const pts: Vector2[] = [
    new Vector2(0.05, 0),
    new Vector2(0.86, 0.0), // broad flared bell lip
    new Vector2(0.76, 0.22),
    new Vector2(0.62, 0.48),
    new Vector2(0.46, 0.78),
    new Vector2(0.38, 0.96), // narrow upper necking
    new Vector2(0.56, 1.08), // drum abacus base
    new Vector2(0.62, 1.32),
    new Vector2(0.58, 1.38),
    new Vector2(0.05, 1.38),
  ]
  cachedBellCapital = new LatheGeometry(pts, 18)
  cachedBellCapital.computeVertexNormals()
  return cachedBellCapital
}

/** Authentic stepped indigenous Indian Samvarana / Pidha-Deula curved bell-pyramid mandapa roof (Nagara & Kalinga). */
export function getSamvaranaRoofGeometry(): LatheGeometry {
  if (cachedSamvarana) return cachedSamvarana
  const pts: Vector2[] = [
    new Vector2(1.12, 0.0),
    new Vector2(1.16, 0.14),
    new Vector2(0.96, 0.22),
    new Vector2(1.0, 0.36),
    new Vector2(0.8, 0.46),
    new Vector2(0.84, 0.6),
    new Vector2(0.62, 0.72),
    new Vector2(0.66, 0.86),
    new Vector2(0.44, 0.98),
    new Vector2(0.46, 1.12),
    new Vector2(0.28, 1.24),
    new Vector2(0.08, 1.34),
  ]
  cachedSamvarana = new LatheGeometry(pts, 4)
  cachedSamvarana.computeVertexNormals()
  return cachedSamvarana
}

/** Sculpted Sanchi Stupa Torana curved horizontal architrave beam with flared ends. */
export function getToranaBeamGeometry(
  span: number,
  archRise: number,
  thickness: number,
  depth: number,
): ExtrudeGeometry {
  const key = `${span}_${archRise}_${thickness}_${depth}`
  const existing = cachedBeamMap.get(key)
  if (existing) return existing

  const hw = span * 0.5
  const shape = new Shape()
  shape.moveTo(-hw, 0)
  shape.quadraticCurveTo(0, archRise, hw, 0)
  shape.lineTo(hw, thickness)
  shape.quadraticCurveTo(0, archRise + thickness * 1.12, -hw, thickness)
  shape.closePath()

  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 2,
    curveSegments: 20,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.computeVertexNormals()
  cachedBeamMap.set(key, geo)
  return geo
}

