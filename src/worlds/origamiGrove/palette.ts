export type OrigamiMood = 'morning' | 'golden' | 'dusk'

export interface OrigamiMoodPalette {
  id: OrigamiMood
  label: string
  skyTop: string
  skyMid: string
  skyHorizon: string
  fogColor: string
  fogNear: number
  fogFar: number
  sunColor: string
  sunIntensity: number
  sunPosition: [number, number, number]
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  rimColor: string
  rimIntensity: number
  envIntensity: number
  lanternGlow: number
  waterDeep: string
  waterShallow: string
  waterHighlight: string
  paperTint: string
}

/** Rich Ukiyo-e woodblock & lacquer palette — bold darks, jewel accents, crisp ivory highlights. */
export const orig = {
  // Architectural paper & warm highlights (used as accents, NEVER flat wash)
  washiCream: '#e8d7b9',
  washiWarm: '#d4be98',
  washiIvory: '#f3e9d2',
  washiShadow: '#a69274',

  // Rich moss & pine greens
  mossBright: '#477654',
  mossMid: '#2e5540',
  mossDeep: '#1d3a2c',
  pineDeep: '#18382c',
  pineMid: '#24503d',
  pineLight: '#356b50',
  bambooGreen: '#4e7a48',
  bambooBright: '#6e9b5c',

  // Sculpted cliff basalt / sumi slate
  cliffDark: '#232c3b',
  cliffMid: '#344154',
  cliffLight: '#4e5d73',

  // Warm cedar paths & yakisugi dark timber
  cedarPath: '#876042',
  cedarLight: '#ab7e58',
  cedar: '#6a442d',
  yakisugi: '#2c211f',
  hinoki: '#c48f56',

  // Iconic jewel lacquer accents
  vermilion: '#c93828',
  vermilionBright: '#df4a36',
  vermilionDark: '#8c2218',
  crimsonMaple: '#9e2330',
  crimsonBright: '#c93b32',
  mapleGold: '#d87b2d',

  // Vibrant cherry blossom (richer than chalky pastel!)
  sakuraLight: '#eb9eb8',
  sakuraMid: '#cf5b82',
  sakuraDeep: '#9e355a',

  // Deep Prussian & indigo woodblock tones
  indigoInk: '#162440',
  indigoDeep: '#1f335c',
  indigoMid: '#2c4c80',
  indigoLight: '#4373a8',

  // Ink & antique metallic gold
  ink: '#1a1e28',
  inkMuted: '#42495a',
  gold: '#cc922c',
  goldBright: '#f0bd4f',
  bronze: '#856028',

  // Dynamic jewel accents cycled across any number of future projects
  projectAccents: ['#c93828', '#295d94', '#2f7a58', '#c87e22', '#873d72', '#2d7d8c'],
} as const

export const MOOD_PALETTES: Record<OrigamiMood, OrigamiMoodPalette> = {
  morning: {
    id: 'morning',
    label: 'Autumn Sun',
    skyTop: '#19406b',
    skyMid: '#558cb0',
    skyHorizon: '#f0c495',
    fogColor: '#8ba4ba',
    fogNear: 92,
    fogFar: 320,
    sunColor: '#ffdfb0',
    sunIntensity: 3.1,
    sunPosition: [108, 86, 64],
    hemiSky: '#78add6',
    hemiGround: '#2b201a',
    hemiIntensity: 0.64,
    rimColor: '#98c4eb',
    rimIntensity: 0.88,
    envIntensity: 0.4,
    lanternGlow: 1.1,
    waterDeep: '#0b2647',
    waterShallow: '#1b5078',
    waterHighlight: '#f5e2ba',
    paperTint: '#ffffff',
  },
  golden: {
    id: 'golden',
    label: 'Crimson Dusk',
    skyTop: '#21163c',
    skyMid: '#8a324b',
    skyHorizon: '#f2904e',
    fogColor: '#6b3b4c',
    fogNear: 82,
    fogFar: 285,
    sunColor: '#ffaa5e',
    sunIntensity: 2.85,
    sunPosition: [125, 32, 46],
    hemiSky: '#b5687a',
    hemiGround: '#201312',
    hemiIntensity: 0.5,
    rimColor: '#8ca6e0',
    rimIntensity: 0.82,
    envIntensity: 0.28,
    lanternGlow: 3.2,
    waterDeep: '#111a38',
    waterShallow: '#35426d',
    waterHighlight: '#ffc885',
    paperTint: '#ffe8d4',
  },
  dusk: {
    id: 'dusk',
    label: 'Lantern Night',
    skyTop: '#050b1c',
    skyMid: '#101f40',
    skyHorizon: '#2a3862',
    fogColor: '#101930',
    fogNear: 72,
    fogFar: 265,
    sunColor: '#9fb8f2',
    sunIntensity: 0.9,
    sunPosition: [-75, 92, -52],
    hemiSky: '#2e4678',
    hemiGround: '#0c111d',
    hemiIntensity: 0.38,
    rimColor: '#f5a269',
    rimIntensity: 0.78,
    envIntensity: 0.14,
    lanternGlow: 5.8,
    waterDeep: '#061428',
    waterShallow: '#143054',
    waterHighlight: '#ffcf86',
    paperTint: '#9fb0d8',
  },
}

export const MOOD_ORDER: OrigamiMood[] = ['morning', 'golden', 'dusk']
