export type SkyForgeMood = 'day' | 'sunset' | 'night'

export const SKYFORGE_MOOD_ORDER: SkyForgeMood[] = ['day', 'sunset', 'night']

export const SKYFORGE_MOOD_LABELS: Record<SkyForgeMood, string> = {
  day: 'Day',
  sunset: 'Sunset',
  night: 'Night',
}

export const SKYFORGE_MOOD_SUBTITLES: Record<SkyForgeMood, string> = {
  day: 'Clockwork Noon',
  sunset: 'Amber Dusk',
  night: 'Enchanted Academy',
}

export const skyPalette = {
  // Architecture & metals
  verdigris: '#2e8b82',
  verdigrisDark: '#1d5e58',
  verdigrisLight: '#4cb5ab',
  brass: '#c99238',
  brassBright: '#ecc165',
  brassDark: '#7a541d',
  copper: '#b8683a',
  stoneLight: '#dfd5c0',
  stoneMid: '#a19582',
  stoneDark: '#5b5247',
  slateRoof: '#354357',
  brickWarm: '#9a4f38',
  woodDeck: '#734b2e',
  woodTrim: '#422714',
  canvasCream: '#efe4c8',
  canvasStripe: '#c9a66b',
  foliageDeep: '#2e5e3e',
  foliageLight: '#4f8c54',
  crystalCyan: '#38bdf8',
  crystalViolet: '#a78bfa',
  lanternGold: '#ffd36b',
  amberWindow: '#ffb84d',
  glassTint: '#a8d9e2',

  // UI Surfaces (solid/rgba, never backdrop-filter)
  uiBg: 'rgba(19, 25, 36, 0.94)',
  uiBorder: 'rgba(201, 146, 56, 0.62)',
  uiText: '#f7f1e3',
  uiMuted: '#b8b0a0',
  uiAccent: '#38b2ac',
  uiGold: '#ecc165',
} as const

export interface MoodAtmosphere {
  bg: string
  fog: string
  fogNear: number
  fogFar: number
  skyZenith: string
  skyMid: string
  skyHorizon: string
  sunColor: string
  sunDir: [number, number, number]
  keyColor: string
  keyIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  rimColor: string
  rimIntensity: number
  envIntensity: number
  cloudTop: string
  cloudBottom: string
  windowGlow: number
  lanternAlpha: number
  starAlpha: number
  stardustAlpha: number
  exposure: number
}

export const MOOD_CONFIG: Record<SkyForgeMood, MoodAtmosphere> = {
  day: {
    bg: '#68a2dc',
    fog: '#d7e5f2',
    fogNear: 180,
    fogFar: 520,
    skyZenith: '#316fb8',
    skyMid: '#70aae0',
    skyHorizon: '#f8f2e4',
    sunColor: '#fff0c2',
    sunDir: [0.46, 0.36, -0.81],
    keyColor: '#fff1cc',
    keyIntensity: 2.75,
    hemiSky: '#a8d1f8',
    hemiGround: '#4a5c4c',
    hemiIntensity: 0.72,
    rimColor: '#86e8dc',
    rimIntensity: 0.68,
    envIntensity: 0.62,
    cloudTop: '#fffdf7',
    cloudBottom: '#bfd6ea',
    windowGlow: 0.85,
    lanternAlpha: 0.25,
    starAlpha: 0.0,
    stardustAlpha: 0.56,
    exposure: 1.01,
  },
  sunset: {
    bg: '#d98a5f',
    fog: '#e4ad82',
    fogNear: 185,
    fogFar: 520,
    skyZenith: '#344f8c',
    skyMid: '#c46c5c',
    skyHorizon: '#ffd58a',
    sunColor: '#ffe099',
    sunDir: [-0.48, 0.14, -0.86],
    keyColor: '#ffc275',
    keyIntensity: 2.95,
    hemiSky: '#f4b888',
    hemiGround: '#443248',
    hemiIntensity: 0.66,
    rimColor: '#80c8eb',
    rimIntensity: 0.78,
    envIntensity: 0.54,
    cloudTop: '#ffdfb8',
    cloudBottom: '#b088a8',
    windowGlow: 2.1,
    lanternAlpha: 0.8,
    starAlpha: 0.1,
    stardustAlpha: 0.84,
    exposure: 1.04,
  },
  night: {
    bg: '#060a1f',
    fog: '#171c47',
    fogNear: 205,
    fogFar: 520,
    skyZenith: '#05081a',
    skyMid: '#121a4a',
    skyHorizon: '#312b6e',
    sunColor: '#dcebff',
    sunDir: [-0.46, 0.42, -0.78],
    keyColor: '#91b9ff',
    keyIntensity: 1.08,
    hemiSky: '#3b4e9e',
    hemiGround: '#0b0e24',
    hemiIntensity: 0.34,
    rimColor: '#ffc466',
    rimIntensity: 0.95,
    envIntensity: 0.28,
    cloudTop: '#3e4480',
    cloudBottom: '#14193d',
    windowGlow: 3.25,
    lanternAlpha: 1.0,
    starAlpha: 1.0,
    stardustAlpha: 1.0,
    exposure: 1.08,
  },
}
