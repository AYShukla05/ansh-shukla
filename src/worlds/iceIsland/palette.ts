import { Color } from 'three'

// Sub-Antarctic, New Zealand Southern Alps (Aoraki / Milford Sound),
// & Aurora Australis palette — dark volcanic basalt & schist, wind-scoured snow,
// golden-olive sub-alpine tussock, glacial flour turquoise, and warm backcountry timber.
export const ice = {
  // Sky & Fog (Aurora Australis Twilight)
  skyZenith: '#040a18',
  skyMid: '#0a1b36',
  skyHorizon: '#143354',
  fogSky: '#0f2847',

  // Aurora Australis (Emerald, Glacial Teal, & Magenta-Violet tips)
  auroraEmerald: '#34f5c5',
  auroraCyan: '#38bdf8',
  auroraViolet: '#c084fc',
  auroraMagenta: '#e879f9',

  // Lighting
  moonKey: '#dbeafe',
  auroraFill: '#2dd4bf',
  warmHearth: '#fbbf24',
  warmEmber: '#f97316',
  hemiSky: '#7dd3fc',
  hemiGround: '#1a2f4d',

  // Snow, Glacial Ice, & Southern Alps Rock
  snowBright: '#f1f7ff',
  snowSoft: '#dbeafe',
  snowShadow: '#93c5fd',
  trailPacked: '#c4d8f0',
  trailEdge: '#9cbde3',
  glacierIce: '#7dd3fc',
  glacierDeep: '#0284c7',
  lagoonIce: '#a5f3fc',
  lagoonCore: '#5eead4',
  meltwater: '#14b8a6',
  meltwaterEdge: '#0f766e',
  basaltDark: '#17202e',
  basaltMid: '#293548',
  schistLight: '#475569',
  graniteFrost: '#64748b',
  tussockGold: '#9a8446',
  tussockOlive: '#5c6638',

  // Southern Ocean
  oceanDeep: '#041224',
  oceanSurface: '#0b2542',
  oceanFoam: '#bae6fd',

  // Backcountry Timber, Metals & Expedition Fabrics
  timberWarm: '#6e4726',
  timberWeathered: '#574636',
  timberDark: '#3d2614',
  brass: '#d4a34f',
  copper: '#b4693e',
  copperVerdigris: '#3b8c80',
  pineDark: '#134e4a',
  pineMid: '#0f766e',
  scarfRed: '#ef4444',
  expeditionOrange: '#ea580c',
  beaconRed: '#dc2626',

  // Character (Emperor Penguin & Explorer)
  penguinCoat: '#162033',
  penguinBelly: '#f8fafc',
  penguinBeak: '#f59e0b',
  parkaTeal: '#0d9488',
  goggleCyan: '#38bdf8',
} as const

export const terrainPalette = {
  snowBright: new Color(ice.snowBright),
  snowSoft: new Color(ice.snowSoft),
  snowShadow: new Color(ice.snowShadow),
  glacierIce: new Color(ice.glacierIce),
  glacierDeep: new Color(ice.glacierDeep),
  lagoonIce: new Color(ice.lagoonIce),
  lagoonCore: new Color(ice.lagoonCore),
  meltwater: new Color(ice.meltwater),
  trailPacked: new Color(ice.trailPacked),
  trailEdge: new Color(ice.trailEdge),
  basaltDark: new Color(ice.basaltDark),
  basaltMid: new Color(ice.basaltMid),
  tussockGold: new Color(ice.tussockGold),
  tussockOlive: new Color(ice.tussockOlive),
  oceanBed: new Color('#071a30'),
}

export function mixColor(a: Color, b: Color, t: number): Color {
  return a.clone().lerp(b, Math.min(1, Math.max(0, t)))
}
