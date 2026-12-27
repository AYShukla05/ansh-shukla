import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Vector3, type AmbientLight, type DirectionalLight, type HemisphereLight } from 'three'
import { useRoyalStore, type WeatherMood } from './royalStore'

interface LightPreset {
  keyColor: Color
  keyIntensity: number
  keyPos: Vector3
  hemiSky: Color
  hemiGround: Color
  hemiIntensity: number
  ambientColor: Color
  ambientIntensity: number
  fillColor: Color
  fillIntensity: number
}

const LIGHT_PRESETS: Record<WeatherMood, LightPreset> = {
  morning: {
    keyColor: new Color('#ffdfb0'),
    keyIntensity: 3.15,
    keyPos: new Vector3(128, 86, -64),
    hemiSky: new Color('#85c4f8'),
    hemiGround: new Color('#8c6142'),
    hemiIntensity: 0.62,
    ambientColor: new Color('#eef4ff'),
    ambientIntensity: 0.16,
    fillColor: new Color('#9ec4e8'),
    fillIntensity: 0.32,
  },
  sunset: {
    keyColor: new Color('#ff8a3d'),
    keyIntensity: 3.35,
    keyPos: new Vector3(138, 36, -88),
    hemiSky: new Color('#eb6e52'),
    hemiGround: new Color('#4a242c'),
    hemiIntensity: 0.48,
    ambientColor: new Color('#ffcfa8'),
    ambientIntensity: 0.14,
    fillColor: new Color('#f59e0b'),
    fillIntensity: 0.56,
  },
  monsoon: {
    keyColor: new Color('#8cb2cc'),
    keyIntensity: 1.15,
    keyPos: new Vector3(72, 142, -58),
    hemiSky: new Color('#4a6a82'),
    hemiGround: new Color('#1f2e2d'),
    hemiIntensity: 0.62,
    ambientColor: new Color('#6d8ca3'),
    ambientIntensity: 0.24,
    fillColor: new Color('#486b86'),
    fillIntensity: 0.34,
  },
  holi: {
    keyColor: new Color('#fff0cc'),
    keyIntensity: 3.25,
    keyPos: new Vector3(115, 110, -70),
    hemiSky: new Color('#95ceff'),
    hemiGround: new Color('#c97da4'),
    hemiIntensity: 0.72,
    ambientColor: new Color('#fff0f6'),
    ambientIntensity: 0.2,
    fillColor: new Color('#f7d07a'),
    fillIntensity: 0.38,
  },
  diwali: {
    keyColor: new Color('#627ac9'),
    keyIntensity: 0.46,
    keyPos: new Vector3(-85, 118, -90),
    hemiSky: new Color('#1c2658'),
    hemiGround: new Color('#362116'),
    hemiIntensity: 0.36,
    ambientColor: new Color('#212548'),
    ambientIntensity: 0.18,
    fillColor: new Color('#e89a4c'),
    fillIntensity: 0.38,
  },
}

const tempSunPos = new Vector3()
const tempTargetPos = new Vector3()

function DiwaliWarmPools({ isEco }: { isEco: boolean }) {
  const poolRefs = useRef<(import('three').PointLight | null)[]>([])

  // Keep lights permanently mounted (zero shader recompile hitch when toggling Diwali!)
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useRoyalStore.getState().weatherMood
    const isDiwali = mood === 'diwali'
    const isSunset = mood === 'sunset'
    const t = clock.elapsedTime
    poolRefs.current.forEach((light, i) => {
      if (!light) return
      const flicker = 0.88 + Math.sin(t * 7.2 + i * 2.1) * 0.08 + Math.sin(t * 14.3 + i) * 0.05
      const base = isDiwali ? (i < 2 ? 68 : 48) : isSunset ? (i < 2 ? 26 : 16) : 0
      const target = base * flicker
      light.intensity += (target - light.intensity) * Math.min(1, dt * 4.5)
    })
  })

  const spots: [number, number, number, string][] = isEco
    ? [
        [0, 7.5, 56, '#ff9f43'],
        [0, 8.5, 10, '#fbbf24'],
      ]
    : [
        [0, 6.8, 56, '#ff9b3d'], // Arrival rangoli plaza warm diya pool
        [0, 8.5, 22, '#fbbf24'], // Sanchi Torana & lotus pool south
        [0, 6.8, -34, '#f59e0b'], // North rangoli plaza
        [22, 9.5, 76, '#ff9436'], // Brihadeeswarar sanctum glow
        [-38, 8.0, -68, '#ffb347'], // Jaipur Heritage Plaza
      ]

  return (
    <group name="diwali-warm-light-pools">
      {spots.map(([x, y, z, col], i) => (
        <pointLight
          key={i}
          ref={(l) => {
            poolRefs.current[i] = l
          }}
          position={[x, y, z]}
          color={col}
          intensity={0}
          distance={58}
          decay={1.45}
        />
      ))}
    </group>
  )
}

export function Lighting({ isEco = false }: { isEco?: boolean }) {
  const sunRef = useRef<DirectionalLight>(null)
  const hemiRef = useRef<HemisphereLight>(null)
  const ambRef = useRef<AmbientLight>(null)
  const fillRef = useRef<DirectionalLight>(null)
  const lightningRef = useRef({ nextAt: 6.5, flash: 0 })

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const k = Math.min(1, dt * 2.8)
    const t = state.clock.elapsedTime
    const store = useRoyalStore.getState()
    const preset = LIGHT_PRESETS[store.weatherMood]

    // Occasional soft Monsoon sheet lightning illuminating the Himalayan clouds & wet marble
    let boltBoost = 0
    if (store.weatherMood === 'monsoon') {
      const l = lightningRef.current
      if (t >= l.nextAt) {
        l.flash = 1
        l.nextAt = t + 7.5 + ((Math.sin(t * 17.3) * 0.5 + 0.5) * 8.5)
      }
      if (l.flash > 0.01) {
        boltBoost = l.flash * 2.1
        l.flash = Math.max(0, l.flash - dt * 3.8)
      }
    } else {
      lightningRef.current.flash = 0
    }

    if (sunRef.current) {
      sunRef.current.color.lerp(preset.keyColor, k)
      sunRef.current.intensity += (preset.keyIntensity - sunRef.current.intensity) * k
      if (boltBoost > 0.05) {
        sunRef.current.intensity = Math.max(sunRef.current.intensity, preset.keyIntensity + boltBoost)
      }
      if (store.sunHour !== null) {
        const u = (store.sunHour - 6) / 12 // 0 (6 AM east) -> 0.5 (noon) -> 1 (6 PM west)
        const angle = u * Math.PI
        // Aim shadows squarely at Jantar Mantar in Jaipur Heritage Plaza so hour ticks read razor-sharp
        tempTargetPos.set(-38, 0, -68)
        sunRef.current.target.position.lerp(tempTargetPos, Math.min(1, dt * 4.5))
        sunRef.current.target.updateMatrixWorld()
        tempSunPos.set(
          -38 + Math.cos(angle) * 145,
          Math.max(24, Math.sin(angle) * 145),
          -68 - 58,
        )
        sunRef.current.position.lerp(tempSunPos, Math.min(1, dt * 4.5))
      } else {
        tempTargetPos.set(0, 0, 0)
        sunRef.current.target.position.lerp(tempTargetPos, k)
        sunRef.current.target.updateMatrixWorld()
        sunRef.current.position.lerp(preset.keyPos, k)
      }
    }
    if (hemiRef.current) {
      hemiRef.current.color.lerp(preset.hemiSky, k)
      hemiRef.current.groundColor.lerp(preset.hemiGround, k)
      hemiRef.current.intensity += (preset.hemiIntensity + boltBoost * 0.4 - hemiRef.current.intensity) * k
    }
    if (ambRef.current) {
      ambRef.current.color.lerp(preset.ambientColor, k)
      ambRef.current.intensity += (preset.ambientIntensity - ambRef.current.intensity) * k
    }
    if (fillRef.current) {
      fillRef.current.color.lerp(preset.fillColor, k)
      fillRef.current.intensity += (preset.fillIntensity - fillRef.current.intensity) * k
    }
  })

  return (
    <>
      <ambientLight ref={ambRef} intensity={0.36} color="#fff1dc" />
      <hemisphereLight ref={hemiRef} args={['#ffd79c', '#8c6142', 0.96]} />
      <directionalLight
        ref={sunRef}
        position={[118, 108, -82]}
        intensity={2.75}
        color="#ffe6bd"
        castShadow={!isEco}
        shadow-mapSize={[isEco ? 1024 : 2048, isEco ? 1024 : 2048]}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-camera-left={-96}
        shadow-camera-right={96}
        shadow-camera-top={96}
        shadow-camera-bottom={-96}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight ref={fillRef} position={[-90, 48, 80]} intensity={0.68} color="#f5d2a4" />
      <DiwaliWarmPools isEco={isEco} />
    </>
  )
}
