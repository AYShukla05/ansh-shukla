import type { LightingMode } from './chocoStore'

export interface BarHarmony {
  bass: number
  bassAlt: number
  walk?: readonly [number, number, number, number]
  chord: readonly number[]
}

export interface MoodTheme {
  bpm: number
  stepSec: number
  swing: number
  stepsPerBar: number
  totalSteps: number
  bars: readonly BarHarmony[]
  melody: readonly (number | null)[]
  counter: readonly (number | null)[]
  kind: LightingMode
}

/** "Sunlit Sugar Parade" — 132 BPM, straight 4/4, F Major (16-bar A/B loop, 128 eighth-note steps). */
export const MORNING_THEME: MoodTheme = {
  bpm: 132,
  stepSec: 60 / 132 / 2,
  swing: 0.03,
  stepsPerBar: 8,
  totalSteps: 128,
  kind: 'morning',
  bars: [
    // A section: bright tropical island hook
    { bass: 53, bassAlt: 48, chord: [65, 69, 72] },
    { bass: 48, bassAlt: 43, chord: [64, 67, 72] },
    { bass: 50, bassAlt: 45, chord: [62, 65, 69, 72] },
    { bass: 46, bassAlt: 53, chord: [62, 65, 70] },
    { bass: 45, bassAlt: 53, chord: [65, 69, 72] },
    { bass: 46, bassAlt: 53, chord: [62, 65, 70] },
    { bass: 43, bassAlt: 50, chord: [62, 65, 67, 70] },
    { bass: 48, bassAlt: 43, chord: [64, 67, 70, 72] },
    // B section: soaring sunny lift with fresh progression
    { bass: 46, bassAlt: 53, chord: [62, 65, 69, 70] },
    { bass: 48, bassAlt: 43, chord: [64, 67, 69, 72] },
    { bass: 45, bassAlt: 52, chord: [64, 67, 69, 72] },
    { bass: 50, bassAlt: 45, chord: [62, 65, 69, 72] },
    { bass: 43, bassAlt: 50, chord: [62, 65, 67, 70] },
    { bass: 48, bassAlt: 43, chord: [64, 67, 70, 72] },
    { bass: 53, bassAlt: 48, chord: [62, 65, 69, 72] },
    { bass: 48, bassAlt: 43, chord: [62, 65, 67, 70] },
  ],
  melody: [
    72, 74, 77, null, 81, null, 77, 74,
    76, null, 79, 76, 72, null, 67, null,
    69, 72, 74, null, 77, null, 76, 74,
    74, null, 77, 74, 70, null, null, null,
    77, 79, 81, null, 84, null, 81, 77,
    79, null, 77, 74, 70, null, 74, 77,
    79, null, 77, 74, 79, null, 81, 82,
    81, 79, 76, null, 72, null, 76, null,
    82, null, 81, 77, 74, null, 77, 81,
    84, null, 81, 79, 76, null, 79, null,
    81, null, 79, 76, 72, null, 76, 79,
    77, null, 74, 72, 74, null, null, null,
    79, 81, 82, null, 81, null, 79, 77,
    79, null, 82, 81, 79, null, 76, 72,
    77, null, 81, 84, 86, null, 84, 81,
    79, null, 77, 74, 72, null, null, null,
  ],
  counter: [
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 79, 81, 84,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 74, 77, 81,
    null, null, null, null, 84, null, null, null,
    null, null, null, null, null, 77, null, null,
    null, null, null, 79, null, 81, null, null,
    null, null, null, 84, null, 82, 79, 76,
    null, null, null, null, 86, null, 84, null,
    null, null, null, null, 84, null, 81, null,
    null, null, null, null, 84, null, null, null,
    null, null, null, null, null, 81, 84, 86,
    null, null, null, 86, null, 84, null, null,
    null, null, null, null, null, 84, 82, 79,
    null, null, null, null, 89, null, 86, 84,
    null, null, null, null, null, 76, 79, 84,
  ],
}

/** "Caramel Bistro Swing" — 120 BPM, swung 4/4, D Major (16-bar A/B loop, 128 eighth-note steps). */
export const GOLDEN_THEME: MoodTheme = {
  bpm: 120,
  stepSec: 60 / 120 / 2,
  swing: 0.14,
  stepsPerBar: 8,
  totalSteps: 128,
  kind: 'golden',
  bars: [
    // A section: warm sunset promenade with walking upright bass
    { bass: 50, bassAlt: 57, walk: [50, 54, 57, 56], chord: [62, 66, 69, 73] },
    { bass: 54, bassAlt: 49, walk: [54, 52, 49, 48], chord: [61, 64, 66, 69] },
    { bass: 47, bassAlt: 54, walk: [47, 50, 47, 45], chord: [62, 66, 69, 71] },
    { bass: 43, bassAlt: 50, walk: [43, 47, 50, 49], chord: [62, 66, 67, 71] },
    { bass: 50, bassAlt: 45, walk: [50, 49, 47, 45], chord: [62, 66, 69, 71] },
    { bass: 43, bassAlt: 47, walk: [43, 47, 50, 51], chord: [62, 64, 67, 71] },
    { bass: 52, bassAlt: 47, walk: [52, 50, 47, 46], chord: [64, 67, 71, 74] },
    { bass: 45, bassAlt: 52, walk: [45, 47, 45, 44], chord: [64, 67, 69, 73] },
    // B section: sunlit terrace chorus with cheeky B7 turn
    { bass: 43, bassAlt: 50, walk: [43, 47, 50, 55], chord: [62, 66, 67, 71] },
    { bass: 45, bassAlt: 52, walk: [45, 49, 52, 55], chord: [64, 67, 69, 73] },
    { bass: 54, bassAlt: 49, walk: [54, 52, 49, 48], chord: [61, 64, 66, 69] },
    { bass: 47, bassAlt: 54, walk: [47, 51, 54, 53], chord: [63, 66, 69, 71] },
    { bass: 52, bassAlt: 47, walk: [52, 50, 47, 46], chord: [64, 67, 71, 74] },
    { bass: 45, bassAlt: 52, walk: [45, 47, 49, 52], chord: [64, 67, 69, 73] },
    { bass: 50, bassAlt: 45, walk: [50, 54, 57, 50], chord: [62, 66, 69, 73] },
    { bass: 45, bassAlt: 52, walk: [45, 49, 52, 49], chord: [64, 67, 69, 73] },
  ],
  melody: [
    78, null, null, 74, 76, null, 78, 81,
    76, null, 73, null, 69, null, 73, null,
    74, null, 78, 76, 74, null, 71, null,
    79, null, null, 78, 74, null, 71, null,
    78, null, 81, 83, 81, null, 78, 74,
    79, null, 76, null, 74, null, 71, 74,
    76, null, 79, 81, 83, null, 79, 76,
    73, null, 76, null, 79, null, null, null,
    83, null, 81, 79, 78, null, 74, null,
    81, null, 79, 76, 73, null, 76, 79,
    78, null, 81, 76, 73, null, 69, null,
    75, null, 78, 81, 83, null, 81, 78,
    79, null, 83, 81, 79, null, 76, 74,
    76, null, 79, 76, 73, null, 76, null,
    78, null, null, 81, 78, null, 74, null,
    73, null, 76, 73, null, null, null, null,
  ],
  counter: [
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 78, 76, null,
    null, null, null, null, null, null, null, 74,
    null, null, null, null, null, null, null, 74,
    null, null, null, null, null, null, null, null,
    null, null, null, 79, null, null, null, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 81, 79, 78,
    null, null, null, null, null, null, 78, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 76, 78, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, 79, 81, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, 76, 78, 81, 79,
  ],
}

/** "Starlight Lantern Waltz" — 124 BPM, buoyant 3/4, C Lydian → Fmaj7 modal lift
 *  (16-bar A/B loop, 96 eighth-note steps at 6 steps/bar). */
export const TWILIGHT_THEME: MoodTheme = {
  bpm: 124,
  stepSec: 60 / 124 / 2,
  swing: 0.0,
  stepsPerBar: 6,
  totalSteps: 96,
  kind: 'twilight',
  bars: [
    // A section: sparkling C Lydian waltz (D/C raised-#4 glow)
    { bass: 48, bassAlt: 55, chord: [60, 64, 67, 71] },
    { bass: 48, bassAlt: 54, chord: [62, 66, 69, 74] },
    { bass: 52, bassAlt: 47, chord: [62, 64, 67, 71] },
    { bass: 47, bassAlt: 54, chord: [62, 66, 69, 71] },
    { bass: 48, bassAlt: 55, chord: [60, 64, 67, 71] },
    { bass: 50, bassAlt: 57, chord: [62, 66, 69, 71] },
    { bass: 43, bassAlt: 50, chord: [62, 66, 67, 71] },
    { bass: 54, bassAlt: 50, chord: [62, 66, 69, 74] },
    // B section: warm dreamy modal lift into Fmaj7 → Am9 → D7 sparkle
    { bass: 53, bassAlt: 48, chord: [60, 64, 65, 69] },
    { bass: 55, bassAlt: 50, chord: [62, 64, 67, 71] },
    { bass: 52, bassAlt: 47, chord: [62, 64, 67, 71] },
    { bass: 45, bassAlt: 52, chord: [60, 64, 67, 71] },
    { bass: 50, bassAlt: 45, chord: [60, 64, 65, 69] },
    { bass: 50, bassAlt: 54, chord: [60, 62, 66, 69] },
    { bass: 43, bassAlt: 50, chord: [62, 66, 67, 71] },
    { bass: 43, bassAlt: 50, chord: [60, 62, 65, 69] },
  ],
  melody: [
    76, null, 79, null, 83, null,
    78, null, null, 81, 78, null,
    79, null, 76, null, 71, 74,
    78, null, null, 74, null, null,
    72, null, 76, null, 79, 83,
    81, null, 78, null, 74, null,
    79, null, 83, 81, 79, null,
    78, null, null, null, 74, null,
    81, null, 84, null, 81, 77,
    79, null, null, 76, 74, null,
    76, null, 79, null, 83, 81,
    76, null, null, 72, null, null,
    77, null, 81, null, 79, 76,
    78, null, 81, null, 86, null,
    83, null, 79, null, 74, null,
    77, null, 74, null, 72, null,
  ],
  counter: [
    null, null, null, null, null, null,
    null, null, 86, null, null, null,
    null, null, null, null, null, null,
    null, null, null, null, 78, 81,
    null, null, null, null, null, null,
    null, null, null, null, 78, 81,
    null, null, null, null, null, 83,
    null, null, 81, 86, null, null,
    84, null, null, null, 84, null,
    83, null, null, null, null, null,
    79, null, null, null, 86, null,
    84, null, null, 79, 76, null,
    81, null, null, null, null, null,
    81, null, 84, null, 86, null,
    86, null, null, 83, null, null,
    81, null, 79, null, null, null,
  ],
}

export const THEMES: Record<LightingMode, MoodTheme> = {
  morning: MORNING_THEME,
  golden: GOLDEN_THEME,
  twilight: TWILIGHT_THEME,
}
