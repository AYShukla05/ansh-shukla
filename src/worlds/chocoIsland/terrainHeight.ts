import { Color } from 'three'
import {
  ISLAND_HALF_X,
  ISLAND_HALF_Z,
  MOUNTAIN_CENTER,
  MOUNTAIN_BASE_RADIUS,
  MOUNTAIN_PEAK_HEIGHT,
} from './islandConfig'
import { getRiverChannelInfo, WATERFALL_T_END } from './riverPath'
import { getPathDistance, PATH_HALF_WIDTH } from './pathNetwork'
import { getBridgeApproach } from './bridgeLayout'
import { fbm2D, fbm01, smoothstep, smoothstepEdges, clamp01 } from './noise'
import { terrainColors as C, mixColor } from './materials/candyPalette'

// =========================================================================
// The single source of truth for ground height + ground colour everywhere
// in Choco Island. GroundMesh displaces its vertices with getTerrainHeight,
// the character grounds to it every frame, every landmark's placement check
// calls it, and the camera rig clamps to it — so nothing can visually
// desync from the rendered ground.
//
// Shape language: SOFT. Rolling fbm swells for the meadow, a few broad
// deliberate hills, and a mountain built from stacked frosting tiers joined
// by wide rounded shoulders with gentle scalloped drip lobes — never a
// ridged/craggy octave anywhere.
// =========================================================================

const [MX, MZ] = MOUNTAIN_CENTER

// --- island footprint -----------------------------------------------------

export const COAST_VARIATION = 0.3
/** Effective single-scalar island radius for framing math (shadow camera,
 * ocean ring, top-down fit). The real footprint is the ellipse below. */
const EFFECTIVE_RADIUS = Math.max(ISLAND_HALF_X, ISLAND_HALF_Z)
export const COAST_MAX_RADIUS = EFFECTIVE_RADIUS * (1 + COAST_VARIATION)
export const COAST_MIN_RADIUS = Math.min(ISLAND_HALF_X, ISLAND_HALF_Z) * (1 - COAST_VARIATION)

/** Multiplier on the nominal elliptical radius at a given bearing — lobed
 * coastline with real bays and headlands, wrapping seamlessly at 0/2π
 * because it is sampled on a small circle in noise space. */
function coastFactor(angle: number): number {
  const nx = Math.cos(angle) * 1.25
  const nz = Math.sin(angle) * 1.25
  // Bolder than a gentle wobble: deep bays and real headlands. (The old narrow
  // southern spawn PENINSULA term was dropped when spawn moved to the east
  // shore — see islandConfig.SPAWN_POINT.)
  const lobes = 0.22 * Math.sin(angle * 3 + 0.7) + 0.12 * Math.sin(angle * 5 - 1.9)
  return 1 + fbm2D(nx, nz) * COAST_VARIATION + lobes
}

/** The coastline as world-space [x,z] points — the elliptical footprint
 * modulated by coastFactor. Used by the minimap to draw the real island
 * shape rather than a generic circle. */
export function islandOutline(segments = 72): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const cf = coastFactor(a)
    out.push([Math.cos(a) * ISLAND_HALF_X * cf, Math.sin(a) * ISLAND_HALF_Z * cf])
  }
  return out
}

/** 1 well inland, ramping to 0 across the beach band, then staying 0 out to
 * sea. Works in normalised elliptical space so it stays smooth despite the
 * island being wider east-west than north-south. */
function landMask(x: number, z: number): number {
  const nx = x / ISLAND_HALF_X
  const nz = z / ISLAND_HALF_Z
  const ed = Math.hypot(nx, nz)
  const coast = coastFactor(Math.atan2(z, x))
  // Wide beach ramp: the land eases down to the waterline over a broad band
  // rather than a short lip, so the mesh crosses sea level over many quads and
  // the coastline reads as a soft organic shore, not a stair-stepped edge.
  const beach = 0.26
  return 1 - smoothstepEdges(coast - beach, coast, ed)
}

// --- mountain -----------------------------------------------------------

interface Tier {
  radius: number
  height: number
}
// Seven stacked tiers — the reference mountain reads as a tall cake with
// many broad shelves, not a smooth cone. Each tier is a wide flat top and a
// short, steep-but-still-rounded riser (see FLAT_FRACTION).
const TIERS: Tier[] = [
  { radius: MOUNTAIN_BASE_RADIUS, height: MOUNTAIN_PEAK_HEIGHT * 0.16 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.86, height: MOUNTAIN_PEAK_HEIGHT * 0.32 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.72, height: MOUNTAIN_PEAK_HEIGHT * 0.47 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.58, height: MOUNTAIN_PEAK_HEIGHT * 0.62 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.44, height: MOUNTAIN_PEAK_HEIGHT * 0.76 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.29, height: MOUNTAIN_PEAK_HEIGHT * 0.9 },
  { radius: MOUNTAIN_BASE_RADIUS * 0.15, height: MOUNTAIN_PEAK_HEIGHT },
]

// Each tier is a gently domed shelf easing into the next over a BROAD rounded
// riser — the stack still reads as a stacked candy-cake, but every transition
// is a soft flowing shoulder in the same shape language as the castle's
// ice-cream-swirl spires, not the hard low-poly rock strata the old narrow
// (0.92) riser produced. Lower value = wider, softer riser.
const FLAT_FRACTION = 0.58

/** 1 on a tier's own flat top, dropping to 0 across a NARROW riser band just
 * inside its radius — a crisp shelf edge, but with a smoothstepped (rounded)
 * transition top and bottom rather than a hard corner. */
function tierShoulder(dist: number, radius: number): number {
  return 1 - smoothstepEdges(radius * FLAT_FRACTION, radius * 1.0, dist)
}

interface MountainShape {
  height: number
  /** 0 on a plateau, ~1 on the sloped shoulder between tiers — used to
   * confine the cocoa colour band to the risers. */
  edge: number
}

function mountainShape(x: number, z: number): MountainShape {
  const dx = x - MX
  const dz = z - MZ
  const dist = Math.hypot(dx, dz)
  if (dist >= MOUNTAIN_BASE_RADIUS * 1.16) return { height: 0, edge: 0 }

  const angle = Math.atan2(dz, dx)
  let h = 0
  let winning = 0
  for (let ti = 0; ti < TIERS.length; ti++) {
    const tier = TIERS[ti]
    // Per-angle wobble on each tier radius so the stack doesn't read as a
    // perfect concentric bullseye from above — still smooth, low frequency.
    const wobble = 1 + fbm2D(Math.cos(angle) * 2 + ti * 5, Math.sin(angle) * 2) * 0.08
    const s = tierShoulder(dist, tier.radius * wobble)
    const cand = s * tier.height
    if (cand >= h) {
      h = cand
      winning = s
    }
  }

  // A touch of scalloped relief on the riser so the shelf edge isn't a
  // perfect lathe — kept small so it doesn't read as a lumpy blob.
  const shoulderBand = 4 * winning * (1 - winning)
  const lobes = (0.5 + 0.5 * Math.sin(angle * 7 + fbm2D(x * 0.02, z * 0.02) * 2)) * shoulderBand * 0.5
  h += lobes

  // Rounded summit cap for the cherry to sit on.
  h += tierShoulder(dist, MOUNTAIN_BASE_RADIUS * 0.09) * MOUNTAIN_PEAK_HEIGHT * 0.05

  return { height: h, edge: 1 - winning }
}

// --- deliberate broad hills -------------------------------------------

// Broad rolling dunes filling the open meadow BETWEEN the (now island-wide)
// landmarks, so the walk between stops climbs and dips and keeps framing the
// mountain rather than crossing a flat plain. Each hill clears every
// landmark/harbour footprint (dist > ~1.3× its radius) and the river corridor
// so no structure ends up seated on a slope; the path is ALLOWED to ride over
// them. One hill deliberately seats the Windmill on its crown.
export const HILLS: { x: number; z: number; r: number; h: number }[] = [
  { x: 155, z: -80, r: 30, h: 12 }, // Windmill hill — the windmill seats on top
  { x: 40, z: -10, r: 42, h: 13 }, // the big central meadow rise — frames the mountain
  { x: 175, z: 20, r: 30, h: 10 }, // E-central meadow, between the Station and the Academy
  { x: 20, z: 45, r: 28, h: 9 }, // north-central meadow, between the Beanstalk and the Castle
  { x: -115, z: -15, r: 30, h: 10 }, // west meadow, between the Castle and the Workshop
  { x: -118, z: -108, r: 26, h: 9 }, // SW meadow, between the Workshop and the Village
  { x: 45, z: -115, r: 28, h: 9 }, // south meadow, between the crossing and the Harbour
]

function hillHeight(x: number, z: number): number {
  let sum = 0
  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.r
    if (d < 1.4) sum += hill.h * Math.exp(-d * d * 1.4)
  }
  return sum
}

// --- combined height --------------------------------------------------

// Shallow, near-flush channel: the river should read as a FULL body of
// chocolate sitting level with the land, not a deep dried-out trench. Short
// bank margin = the sides drop quickly instead of a wide sloped gully.
const RIVER_BANK_MARGIN = 7
const RIVER_BED_CLEARANCE = 0.6

function smoothMax(a: number, b: number, k: number): number {
  const h = clamp01((k - Math.abs(a - b)) / k)
  return Math.max(a, b) + h * h * k * 0.25
}

/** Meadow / hill height only (no mountain, no carve) — also used as the
 * "flatten toward" target under paths. */
function baseHeight(x: number, z: number): number {
  const swell = fbm2D(x * 0.0045, z * 0.0045) * 3.6 + fbm2D(x * 0.013 + 40, z * 0.013) * 1.3
  const ripple = fbm2D(x * 0.032, z * 0.032) * 0.5
  return 1.4 + swell + ripple + hillHeight(x, z)
}

/** Uncarved land height (mountain + meadow, no river carve / path tamp) —
 * cheap enough to finite-difference for slope shading. */
function rawHeight(x: number, z: number): number {
  const b = baseHeight(x, z)
  const m = mountainShape(x, z).height
  return m > 0 ? smoothMax(b, m, 14) : b
}

/** Local terrain steepness (rise/run) from a central difference of rawHeight.
 * ~0 on the flats, ~0.4 on a hill flank, >0.9 on a mountain riser. Drives the
 * slope-aware "exposed cake / frosting" colour split. */
export function terrainSlope(x: number, z: number): number {
  const e = 3
  const hx = rawHeight(x + e, z) - rawHeight(x - e, z)
  const hz = rawHeight(x, z + e) - rawHeight(x, z - e)
  return Math.hypot(hx, hz) / (2 * e)
}

export function getTerrainHeight(x: number, z: number): number {
  const land = landMask(x, z)
  if (land <= 0) {
    // Gentle shelving seabed so the ocean plane never floats over a void.
    const nx = x / ISLAND_HALF_X
    const nz = z / ISLAND_HALF_Z
    const past = Math.hypot(nx, nz) - 1
    return -2 - clamp01(past * 3) * 6
  }

  let height = baseHeight(x, z)

  const mtn = mountainShape(x, z)
  if (mtn.height > 0) height = smoothMax(height, mtn.height, 14)

  // Coast tuck-down: ease toward beach level across the last of the land mask.
  height *= 0.35 + 0.65 * smoothstep(land)

  const river = getRiverChannelInfo(x, z)
  const overBank = Math.max(0, river.distance - river.halfWidth)

  if (mtn.height > 3 && river.t < WATERFALL_T_END + 0.04) {
    // CASCADE CHUTE — erase the terrace STEPPING along the cascade line and
    // replace it with a SMOOTH monotonic descent, only slightly recessed
    // (deep enough to read as "the terraces are interrupted by a flume", not
    // so deep the channel self-shadows). The two-tone flow rides proud in it,
    // framed by the untouched terraces on either side.
    const CHUTE_HALF = 22
    const RAMP = 18
    const over = Math.max(0, river.distance - CHUTE_HALF)
    const carve = 1 - smoothstep(over / RAMP)
    const floor = river.surfaceY - 1
    if (carve > 0 && floor < height) height += (floor - height) * carve
  } else if (mtn.height < 2.4 && river.distance < river.halfWidth + RIVER_BANK_MARGIN) {
    // Flat-land river channel. Only ever CUT ground DOWN, never raise it — so
    // the natural (higher) meadow forms the containing bank on its own and
    // the flow can't look like it is about to overflow. Inland the bed is
    // held ABOVE sea level so the ocean plane cannot seep through beside the
    // river; only approaching the mouth does it open out to true sea level
    // for the delta.
    const hw = river.halfWidth
    const d = river.distance
    const surf = river.surfaceY
    // Only open the bed down to true sea level right at the REAL coastal
    // approach. This used to key off pure arc-length `t` alone, which doesn't
    // track the organic (lobed, noisy) coastline — a bend could sit well
    // inland yet already past the `t` threshold, so the bed dropped below the
    // ocean plane's level while still comfortably on dry land, and the ocean
    // showed through the channel far too early ("flowing back up the
    // river"). `landMask` is the authoritative distance-to-coast signal (1
    // well inland, 0 at/past the true coast) — use it directly, with `river.t`
    // only as a backstop so this can never fire anywhere but the back of the
    // river's course.
    const mouth = clamp01(1 - landMask(x, z)) * smoothstep((river.t - 0.6) / 0.15)
    const minBed = 0.35 * (1 - mouth) + (surf - 3) * mouth
    let target: number
    if (d < hw) {
      // rounded trough: a touch below the waterline at the wetted edge,
      // deepening toward the centre
      const u = d / hw
      target = surf - 0.25 - (RIVER_BED_CLEARANCE - 0.25) * (1 - u * u)
    } else {
      // outside the wetted edge: ease from the bank toe back up to the
      // natural meadow over the margin
      const u = overBank / RIVER_BANK_MARGIN
      const edge = surf - 0.25
      target = edge + (height - edge) * smoothstep(u)
    }
    height = Math.min(height, Math.max(target, minBed))
  }

  // Path smoothing — pull the trail corridor firmly to a tamped, ripple-free
  // grade (it still rides over the broad swells and hills, just not the fine
  // noise) so the laid deck sits FLAT on it instead of undulating along its
  // edges. Covers deck (±6) + kerb (±7) + a margin.
  const pd = getPathDistance(x, z)
  if (pd < PATH_HALF_WIDTH + 4 && mtn.height < 1.5) {
    const flat = 1 - smoothstep(pd / (PATH_HALF_WIDTH + 4))
    const tamped = baseHeight(x, z) - fbm2D(x * 0.032, z * 0.032) * 0.6 - fbm2D(x * 0.013 + 40, z * 0.013) * 0.6
    height += (tamped - height) * flat * 0.88
  }

  // Bridge approach embankment — where the trail runs up to a river crossing,
  // pull the ground to the deck-end height so the path climbs onto the bridge
  // instead of diving into the channel beside it (the bridge is a segment of
  // the path). Applied last so it wins over the river carve at the crossing.
  const approach = getBridgeApproach(x, z)
  if (approach) height += (approach.y - height) * approach.weight

  return height
}

// --- ground colour ---------------------------------------------------

const COLOR_SNOWCAP = new Color('#fffaf2')

export function getGroundColor(x: number, z: number, height: number): Color {
  // River / cascade bed — softened boundary so the waterline doesn't read
  // as a sawtooth at mesh resolution; the WaterRibbon mesh sits on top.
  const river = getRiverChannelInfo(x, z)
  const bankBlend = 1 - smoothstepEdges(river.halfWidth - 1, river.halfWidth + 2.5, river.distance)
  if (bankBlend > 0.001) {
    const shade = fbm01(x * 0.05, z * 0.05)
    const onMountain = mountainShape(x, z).height > 2
    const bed = onMountain
      ? // cascade flow-path on the cake face — deep poured chocolate, so any
        // bed showing past the draped ribbon still reads as glossy sauce
        mixColor(C.mtnChocFall, C.mtnCocoa, 0.28 + shade * 0.3)
      : mixColor(C.riverbed, C.mtnCocoaDeep, shade * 0.5)
    if (bankBlend >= 0.999) return bed
    return mixColor(getBankColor(x, z, height), bed, bankBlend)
  }
  return getBankColor(x, z, height)
}

/** Ground colour ignoring the river channel — used both directly and as the
 * blend partner along the softened riverbank. */
function getBankColor(x: number, z: number, height: number): Color {
  // Underwater / beach — ONLY right at the actual coastline. Low ground
  // inland (the carved river banks + the river mouth's long approach) must
  // NOT read as blue seabed; it's damp chocolate mud.
  if (height <= 0.4) {
    if (landMask(x, z) < 0.12) {
      const t = clamp01((0.4 - height) / 5)
      return mixColor(C.sand, C.seabed, t)
    }
    const damp = clamp01((0.4 - height) / 4)
    return mixColor(C.meadowCream, mixColor(C.riverbed, C.mtnCocoaDeep, 0.45), 0.4 + damp * 0.5)
  }

  // Trail.
  const pd = getPathDistance(x, z)
  if (pd < PATH_HALF_WIDTH) {
    const edge = smoothstep(pd / PATH_HALF_WIDTH)
    const jitter = fbm01(x * 0.4, z * 0.4)
    return mixColor(C.path, C.pathEdge, edge * 0.5 + jitter * 0.25)
  }

  const mtn = mountainShape(x, z)

  // Meadow + hills (everything that isn't clearly mountain). "SWEET DREAM
  // WORLD" ground per the reference sheet: a creamy-vanilla base with a few
  // LARGE, soft pastel frosting regions (strawberry pink / mint / lavender) —
  // no small noisy patches, no caramel/cocoa, blended transitions everywhere.
  if (mtn.height < 4) {
    // vanilla-cream base with a broad baked-vanilla drift (region scale ~110u)
    const bake = fbm01(x * 0.006 + 12, z * 0.006)
    let ground = mixColor(C.dreamVanilla, C.dreamBaked, smoothstep((bake - 0.34) / 0.5) * 0.7)

    // BIG candy-frosting regions — each broad area already carries most of the
    // VIVID hue (not a pale tint), and a higher-frequency nested CORE pushes it
    // fully saturated. This is the lever for "vibrant, not washed out".
    // `paint(region, core, soft, vivid, thresh)`.
    // an overall candy-pink wash FIRST so no stretch of meadow ever reads as
    // plain cream — the reference landscape is warmly pink all over
    ground = mixColor(ground, C.dreamStrawberryCore, 0.24)

    const paint = (rf: number, cf: number, soft: Color, vivid: Color, t0: number) => {
      ground = mixColor(ground, soft, smoothstep((rf - t0) / 0.32) * 0.5)
      ground = mixColor(ground, vivid, smoothstep((rf - (t0 + 0.05)) / 0.26) * 0.6)
      ground = mixColor(ground, vivid, smoothstep((rf - (t0 + 0.14)) / 0.2) * smoothstep((cf - 0.46) / 0.32))
    }
    paint(
      fbm01(x * 0.0092 - 40, z * 0.0092 + 10),
      fbm01(x * 0.022 - 40, z * 0.022 + 10),
      C.dreamStrawberry, C.dreamStrawberryCore, 0.34,
    )
    paint(
      fbm01(x * 0.0085 + 70, z * 0.0085 - 30),
      fbm01(x * 0.021 + 70, z * 0.021 - 30),
      C.dreamMint, C.dreamMintCore, 0.42,
    )
    paint(
      fbm01(x * 0.0079 - 15, z * 0.0079 + 55),
      fbm01(x * 0.02 - 15, z * 0.02 + 55),
      C.dreamLavender, C.dreamLavenderCore, 0.44,
    )
    paint(
      fbm01(x * 0.0082 + 120, z * 0.0082 + 90),
      fbm01(x * 0.021 + 120, z * 0.021 + 90),
      C.dreamPeach, C.dreamPeachCore, 0.48,
    )

    // a whisper of fine grain so the matte frosting isn't dead flat close up
    const grain = fbm01(x * 0.11, z * 0.11)
    ground = mixColor(ground, C.dreamBaked, (grain - 0.5) * 0.1)

    // Dressed river bank (meadow reach only) — FROSTY WHIPPED CREAM, like a
    // scoop of ice cream melting into the chocolate river. No mud, no grass:
    // bright foam right where the chocolate laps the edge, softening to a
    // pale vanilla cream over the verge (a slow soft-serve undulation + a
    // cool icy-blue shadow in its troughs + a fine sugar sparkle), easing
    // back into the meadow.
    const rv = getRiverChannelInfo(x, z)
    if (rv.t > WATERFALL_T_END + 0.02) {
      const over = rv.distance - rv.halfWidth
      const foamCore = clamp01(1 - smoothstep((over - 0.5) / 3.5))
      const creamBand = smoothstep(over / 3) * (1 - smoothstep((over - 14) / 8))
      const ripple = fbm01(x * 0.14 + 9, z * 0.14)
      const sparkle = smoothstepEdges(0.6, 0.88, fbm01(x * 0.85 + 4, z * 0.85))
      const frosty = mixColor(C.meadowCream, COLOR_SNOWCAP, 0.3 + ripple * 0.5)
      ground = mixColor(ground, frosty, creamBand * 0.9)
      ground = mixColor(ground, COLOR_SNOWCAP, foamCore * 0.85)
      ground = mixColor(ground, C.bankFrost, creamBand * clamp01((0.4 - ripple) / 0.4) * 0.4)
      ground = mixColor(ground, C.meadowCream, creamBand * sparkle * 0.35)
    }
    return ground
  }

  // Mountain — a TIERED CANDY WEDDING CAKE (reference sheet: warm, saturated,
  // glossy). Plateaus = pale cream with a soft pink blush; RISERS = bold piped
  // strawberry buttercream, deeper rose in the crevices; a broad dark-chocolate
  // stain pours down the cascade face, wider than the water channel itself;
  // thick white icing pools on every shelf lip and drools over each riser.
  const p = MOUNTAIN_PEAK_HEIGHT
  const hf = clamp01(height / p)
  const shade = fbm01(x * 0.03, z * 0.03)
  const slope = terrainSlope(x, z)

  // How much of a near-vertical tier face this point sits on — widened so the
  // pink bleeds onto the outer lip of each shelf, not just the sheer strip.
  const riser = clamp01(smoothstep((mtn.edge - 0.04) / 0.3) * 0.85 + smoothstep((slope - 0.32) / 0.7) * 0.6)

  // Plateau — warm pink-cream with a drifting rose blush (never stark white).
  const blush = smoothstepEdges(0.36, 0.7, fbm2D(x * 0.02 + 5, z * 0.02))
  let base = mixColor(C.mtnTierCream, C.spongePink, 0.3 + blush * 0.35)
  base = mixColor(base, C.spongeWarm, shade * 0.18)

  // Riser — piped strawberry buttercream. A per-angle ripple reads as rows of
  // rosettes; the crests catch a pale strata line for the layer-cake look.
  const rosette = 0.5 + 0.5 * Math.sin(height * 1.4 + Math.atan2(z - MZ, x - MX) * 24)
  let riserCol = mixColor(C.spongePinkRich, C.spongePinkDeep, (1 - rosette) * 0.5 + shade * 0.2)
  riserCol = mixColor(riserCol, C.mtnCakeStrata, smoothstep((rosette - 0.85) / 0.15) * 0.4)
  base = mixColor(base, riserCol, riser * 0.95)

  // Frosting-dome cap near the summit.
  if (hf > 0.85) base = mixColor(base, C.mtnCream, smoothstep((hf - 0.85) / 0.15) * 0.5)

  // Thick white icing: a crisp band pooled right on the shelf lip + drooling
  // over the very top of the riser, gone again on the lower riser.
  const icingBand = smoothstep((mtn.edge - 0.02) / 0.06) * (1 - smoothstep((mtn.edge - 0.26) / 0.22))
  if (icingBand > 0.001) {
    const icing = mixColor(C.mtnCream, COLOR_SNOWCAP, 0.7)
    base = mixColor(base, icing, icingBand * 0.88)
  }

  // Broad poured-chocolate stain fanning across the cascade face — applied
  // LAST so it overrides the pink risers AND the white icing bands the
  // still-terraced colour logic would otherwise paint down the smooth chute.
  const cf = getRiverChannelInfo(x, z)
  if (cf.t < WATERFALL_T_END + 0.05) {
    // FULLY chocolate over the cascade core (no pink riser / white icing
    // terrace bands showing through to interrupt the fall), feathering out
    // into the pink cake past ~14u.
    const choc = clamp01((1 - smoothstep((cf.distance - 14) / 58)) * 1.15)
    base = mixColor(base, mixColor(C.mtnChocFall, C.mtnCocoa, 0.15 + shade * 0.3), choc)
  }

  return base
}

/** Exposed for HeroMountain / colour debugging. */
export function getMountainHeight(x: number, z: number): number {
  return mountainShape(x, z).height
}
