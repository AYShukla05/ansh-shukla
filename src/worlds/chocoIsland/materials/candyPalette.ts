import { Color } from 'three'
import { createBumpTexture, createStripeTexture } from './proceduralTextures'

// -------------------------------------------------------------------------
// The single colour + material vocabulary for Choco Island — the per-world
// theme config the rebuild brief means by "extend the existing per-world
// theme config rather than hardcoding hex values". NOTHING outside this
// file (and proceduralTextures.ts, which takes colours as arguments) may
// contain a raw hex literal: terrain colours, sky/lighting colours, and
// every material all resolve through here.
//
// Chosen warm and cocoa/caramel/cream-dominant, with strawberry pink a
// strong secondary, mint a soft tertiary, and the bright candy hues kept
// for sparing accents. Harmonised with the existing `.content-panel--choco`
// panel theme in index.css so the 2D UI and the 3D world read as one place.
// -------------------------------------------------------------------------

export const candy = {
  // creams & frostings
  vanilla: '#fbf1de',
  cream: '#fff8ec',
  vanillaDeep: '#f2ddb4',
  strawberry: '#f4a0bd',
  strawberryDeep: '#e0688f',
  strawberryRich: '#cf4f7d',
  mint: '#c6ecdd',
  mintDeep: '#7fd3bd',
  mintRich: '#3bb59c',
  // bakes
  graham: '#e0be8b',
  grahamDeep: '#c69a63',
  caramel: '#d99a4e',
  caramelDeep: '#b9782f',
  toffee: '#c67f33',
  gingerbread: '#9a6231',
  gingerbreadDeep: '#734620',
  /** An even, cool cocoa brown for the player avatar — matched to a real
   * decorated-cookie reference: milk-chocolate, not the orange-terracotta a
   * first pass used. Still a clear shade off the structural `gingerbread`
   * so the wanderer reads against the gingerbread buildings. */
  gingerbreadLight: '#a5745a',
  cocoa: '#7a4a24',
  chocolate: '#4f2a13',
  chocolateDeep: '#331803',
  chocolateMilk: '#6f4425',
  // bright candy accents (use sparingly)
  candyRed: '#e14a41',
  candyPink: '#ef73a6',
  candyBlue: '#4a86e0',
  candyPurple: '#9a63d1',
  candyLavender: '#c6a1ec',
  candyTeal: '#37b3a3',
  candyYellow: '#f4c944',
  candyOrange: '#f2963c',
  candyGreen: '#8bc86b',
  gold: '#e2a831',
  goldBright: '#f4c451',
  starCore: '#ffe45e',
  starGlow: '#ff9f1c',
  starRim: '#9d174d',
  starBeamTop: '#ff4d94',
  licorice: '#2b2440',
  marshmallow: '#fff6f2',
  // environment
  sunWarm: '#ffe6bf',
  /** Bright late-morning key — a warm WHITE, not amber, so it shapes the scene
   * without washing a single hue over everything (golden hour muddied the mint
   * / blue / lavender candy). */
  sunGold: '#fff3db',
  skyTop: '#3f9bef',
  skyMid: '#8fc6f4',
  skyHorizon: '#cfe6ff',
  skyPink: '#ffd8ea',
  /** Soft warm haze in the very bottom sliver of the sky dome — a hint, not a
   * sunset band. */
  skyDusk: '#ffe6cc',
  /** Cool sky-blue back-rim light — separates rounded candy silhouettes from
   * the sky and keeps shadow sides from going warm-grey. */
  skyRim: '#cfe4ff',
  cloudLight: '#fff7fb',
  cloudPink: '#ffdcec',
  sun: '#fff4d8',
  /** Cool sky term for the hemisphere / ambient — the lever that sets the
   * whole daytime cast blue rather than amber. */
  hemiSky: '#e9f2ff',
  hemiGround: '#f3c3d8',
  /** Warm ground-bounce term for the hemisphere light — keeps the blue day
   * from reading clinical. */
  groundBounce: '#efc7a6',
  fill: '#cbe4ff',
  fog: '#ffdcec',
  /** Airy pale-blue distance haze — a big bright sky, not a golden-hour wash. */
  fogSky: '#dbe9f8',
  // optional golden-hour lighting preset (vivid apricot/rose/lavender)
  goldenSkyTop: '#5b5ea6',
  goldenSkyMid: '#d98cb3',
  goldenSkyHorizon: '#ffcca3',
  goldenSkyPink: '#ff9ec4',
  goldenSkyDusk: '#ffd88a',
  goldenSun: '#ffd996',
  goldenHemiSky: '#f5d6e8',
  goldenGroundBounce: '#f2b89b',
  goldenFill: '#b8c4ff',
  goldenRim: '#ffb8d2',
  goldenFog: '#f7d5c8',
  // optional cotton-candy twilight / starlight lighting preset
  twilightSkyTop: '#1b1d4a',
  twilightSkyMid: '#5a3f84',
  twilightSkyHorizon: '#d97fa8',
  twilightSkyPink: '#f09ab8',
  twilightSkyDusk: '#f6b39b',
  twilightMoon: '#fff4d6',
  twilightMoonGlow: '#ffe6b8',
  twilightStar: '#fffaf0',
  twilightHemiSky: '#8c80c8',
  twilightGroundBounce: '#75536e',
  twilightFill: '#6d78c9',
  twilightRim: '#ff9fc4',
  twilightFog: '#4e3c6b',
  fireflyGlow: '#ffe885',
  sugarGlass: '#dff6ff',
  sugarGlassEdge: '#9be2ff',
  brass: '#d9a441',
  brassDark: '#9c6e21',
  cocoaDark: '#4a2614',
  candleFlame: '#ffd257',
  candleFlameCore: '#fff9d6',
  crownGold: '#ffd046',
  crownGem: '#ff5d9e',
  horizonMistMorning: '#7b9ec2',
  horizonMistMorningDeep: '#5b7ea4',
  horizonMistGolden: '#8e6d94',
  horizonMistGoldenDeep: '#6a4b73',
  horizonMistTwilight: '#2a2d5a',
  horizonMistTwilightDeep: '#1a1c3f',
  horizonVeilMorning: '#dceef8',
  horizonVeilGolden: '#f8d2b8',
  horizonVeilTwilight: '#59588f',
  horizonBeaconMorning: '#fff7d6',
  horizonBeaconGolden: '#ffd88a',
  horizonBeaconTwilight: '#c7f0ff',
  glideRibbon: '#ffd9ec',
  glideRibbonGold: '#ffe9a8',
  ocean: '#2f9bd6',
  oceanDeep: '#1f6ea8',
  oceanShallow: '#63c4dd',
  oceanFoam: '#cdecf1',
  sand: '#f0dcab',
  // --- "sweet dream world" ground palette (reference sheet) --------------
  dreamVanilla: '#fff0d6', // creamy-vanilla ground base
  dreamBaked: '#fbe3c5', // baked-vanilla variation
  // reference-sheet pastels. Two tiers per hue: a SOFT tint for the big
  // feathered region + a VIVID core so the ground reads candy-bright, not
  // washed out.
  dreamStrawberry: '#ffbdcf', // soft strawberry-frosting region
  dreamStrawberryCore: '#ff9dbb', // vivid pink core
  dreamMint: '#bde9cf', // mint-cream region
  dreamMintCore: '#93dcb5', // vivid mint core
  dreamLavender: '#cfbcef', // lavender-frosting region
  dreamLavenderCore: '#b79ae8', // vivid lavender core
  dreamPeach: '#ffcfa8', // warm apricot region
  dreamPeachCore: '#ffb87e', // vivid peach core
  /** Warm golden baked-cookie for the trail deck — the reference "Main Path
   * (Cookie + Frosting)": a rich golden biscuit, matte, clearly warmer/darker
   * than the candy-pink ground so it reads without going full chocolate. */
  pathCookie: '#d69340',
  pathCookieEdge: '#b9772f',
} as const

export type CandyColorName = keyof typeof candy

// -------------------------------------------------------------------------
// Terrain colours as pre-built THREE.Color objects (terrainHeight.ts mixes
// them per vertex, cheaper to keep instances than parse hex each call).
// -------------------------------------------------------------------------
export const terrainColors = {
  riverbed: new Color('#6b4327'),
  /** Laid cookie-road nougat — a warm biscuit brown, clearly darker than the
   * pink-tan meadow so the trail reads as a paved path, not a colour wash. */
  path: new Color('#c9a066'),
  pathEdge: new Color(candy.gingerbread),
  meadow: new Color('#f2d0b0'),
  meadowCream: new Color('#fdf0d6'),
  meadowMint: new Color('#a9e3c8'),
  meadowStrawberry: new Color('#f2a0c4'),
  // --- "sweet dream world" ground (reference sheet): a creamy vanilla base
  // with a few LARGE, soft pastel frosting regions, no small noisy patches ---
  dreamVanilla: new Color(candy.dreamVanilla),
  dreamBaked: new Color(candy.dreamBaked),
  dreamStrawberry: new Color(candy.dreamStrawberry),
  dreamStrawberryCore: new Color(candy.dreamStrawberryCore),
  dreamMint: new Color(candy.dreamMint),
  dreamMintCore: new Color(candy.dreamMintCore),
  dreamLavender: new Color(candy.dreamLavender),
  dreamLavenderCore: new Color(candy.dreamLavenderCore),
  dreamPeach: new Color(candy.dreamPeach),
  dreamPeachCore: new Color(candy.dreamPeachCore),
  /** Soft candy-green lawn — the reference shows real grass on the mountain
   * approach; blended in strongest there, tapering to cream/caramel elsewhere. */
  meadowGrass: new Color('#a7cf72'),
  meadowGrassDeep: new Color('#7bb04f'),
  hillCaramel: new Color(candy.caramel),
  sand: new Color(candy.sand),
  seabed: new Color(candy.oceanDeep),
  mtnStrawberry: new Color(candy.strawberry),
  mtnStrawberryDeep: new Color(candy.strawberryDeep),
  mtnVanilla: new Color(candy.vanilla),
  mtnCream: new Color(candy.cream),
  mtnCocoa: new Color(candy.chocolateMilk),
  mtnCocoaDeep: new Color(candy.chocolate),
  /** Pale sponge-cake crumb — the thin horizontal strata line between the
   * cake layers on the mountain's lower tiers. */
  mtnCakeStrata: new Color('#f7dfc8'),
  // --- creamy-cake mountain + slope-aware terrain ---
  /** Warm golden vanilla sponge — the body of the cake mountain. */
  spongeWarm: new Color('#f2d9a8'),
  /** Strawberry cake layer, a touch deeper than the sponge for the strata. */
  spongePink: new Color('#eeb2c4'),
  /** Bold piped-buttercream strawberry — the reference mountain's tier RISERS
   * are a saturated rose frosting, not exposed crumb. */
  spongePinkRich: new Color('#db6198'),
  /** Deep rose in the shadowed base of a piped riser rosette. */
  spongePinkDeep: new Color('#bd4a7e'),
  /** Warm pink-tinted cream for the tier tops — not a stark white. */
  mtnTierCream: new Color('#fbe3d6'),
  /** Rich poured-chocolate coat down the mountain's cascade face. */
  mtnChocFall: new Color('#3f2109'),
  /** The moist cocoa-marble crumb exposed on a cut cake edge / steep riser. */
  crumbCocoa: new Color('#a9713f'),
  /** Glossy butterscotch/caramel — the tributary creek + the slow lower river. */
  caramelFlow: new Color('#c9873c'),
  caramelFlowDeep: new Color('#a5651f'),
  /** A cool icy-blue-white — the chilled shadow in a soft-serve bank's troughs. */
  bankFrost: new Color('#d9eef2'),
} as const

export function mixColor(a: Color, b: Color, t: number): Color {
  return a.clone().lerp(b, Math.min(1, Math.max(0, t)))
}

// -------------------------------------------------------------------------
// Shared bump textures — one object per material CATEGORY, reused under any
// colour. bumpScale is always set at the call site.
// -------------------------------------------------------------------------
export const ICING_BUMP = createBumpTexture('icing', 3)
export const COOKIE_BUMP = createBumpTexture('cookie', 3)
export const CANDY_SHELL_BUMP = createBumpTexture('candyShell', 3)
export const FROSTY_BUMP = createBumpTexture('frosty', 4)
export const WAFFLE_BUMP = createBumpTexture('waffle', 3)
export const SUGAR_BUMP = createBumpTexture('sugar', 4)

/** Glossy icing / wet-sugar glaze — high sheen, low roughness. */
export function icingMaterialProps(color: string) {
  return { color, roughness: 0.3, metalness: 0.04, envMapIntensity: 1.15, bumpMap: ICING_BUMP, bumpScale: 0.45 }
}

/** Matte cookie / gingerbread / graham — dry, crumb-textured. Carries a
 * stronger bumpScale than glossy presets because a matte surface does not
 * amplify bump noise into stray specular highlights. */
export function cookieMaterialProps(color: string) {
  return { color, roughness: 0.82, metalness: 0, bumpMap: COOKIE_BUMP, bumpScale: 0.7 }
}

/** Polished hard-candy shell (gumdrops, hard-candy accents) — glossiest,
 * so the smallest bumpScale of the set. */
export function candyShellMaterialProps(color: string) {
  return { color, roughness: 0.15, metalness: 0.06, envMapIntensity: 1.4, bumpMap: CANDY_SHELL_BUMP, bumpScale: 0.14 }
}

/** Thick whipped / soft-serve frosting — matte enough to read as ice cream
 * rather than glossy jelly (roughness is the lever for that, not the bump). */
export function frostyMaterialProps(color: string) {
  return { color, roughness: 0.74, metalness: 0, bumpMap: FROSTY_BUMP, bumpScale: 1.1 }
}

/** Waffle-cone / biscuit lattice. */
export function waffleMaterialProps(color: string) {
  return { color, roughness: 0.78, metalness: 0, bumpMap: WAFFLE_BUMP, bumpScale: 0.9 }
}

/** Glossy poured caramel / toffee — sits between icing and candy shell. */
export function caramelMaterialProps(color: string) {
  return { color, roughness: 0.24, metalness: 0.05, envMapIntensity: 1.3, bumpMap: ICING_BUMP, bumpScale: 0.3 }
}

const stripeCache = new Map<string, ReturnType<typeof createStripeTexture>>()

/** Candy-cane barber-pole material, cached per colour pair + repeat.
 * `repeat` should roughly match how many times the mesh UV wraps its
 * circumference. Explicit white `color` is required — without it the
 * material can render solid black on some meshes. */
export function candyStripeMaterialProps(colorA: string, colorB: string, repeat = 4) {
  const key = `${colorA}|${colorB}|${repeat}`
  let texture = stripeCache.get(key)
  if (!texture) {
    texture = createStripeTexture(colorA, colorB, 10)
    texture.repeat.set(1, repeat)
    stripeCache.set(key, texture)
  }
  return { color: '#ffffff', map: texture, roughness: 0.32, metalness: 0.05 }
}
