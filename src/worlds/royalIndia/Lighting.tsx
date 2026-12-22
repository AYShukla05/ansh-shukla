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
    keyColor: new Color('#ffe9c2'),
    keyIntensity: 2.85,
    keyPos: new Vector3(132, 92, -68),
    hemiSky: new Color('#9ad4ff'),
    hemiGround: new Color('#b28154'),
    hemiIntensity: 0.92,
    ambientColor: new Color('#fff4e3'),
    ambientIntensity: 0.32,
    fillColor: new Color('#b8d9f5'),
    fillIntensity: 0.62,
  },
  sunset: {
    keyColor: new Color('#ffab6b'),
    keyIntensity: 2.15,
    keyPos: new Vector3(135, 58, -95),
    hemiSky: new Color('#ff9275'),
    hemiGround: new Color('#6e3b38'),
    hemiIntensity: 0.72,
    ambientColor: new Color('#ffe0c2'),
    ambientIntensity: 0.28,
    fillColor: new Color('#8c6ec4'),
    fillIntensity: 0.52,
  },
  monsoon: {
    keyColor: new Color('#b4cbde'),
    keyIntensity: 1.25,
    keyPos: new Vector3(75, 140, -60),
    hemiSky: new Color('#7792a6'),
    hemiGround: new Color('#3c4d4a'),
    hemiIntensity: 0.85,
    ambientColor: new Color('#9eb4c4'),
    ambientIntensity: 0.42,
    fillColor: new Color('#6e8ea8'),
    fillIntensity: 0.55,
  },
  holi: {
    keyColor: new Color('#fff3d4'),
    keyIntensity: 3.0,
    keyPos: new Vector3(115, 118, -72),
    hemiSky: new Color('#a5d8ff'),
    hemiGround: new Color('#d98fb3'),
    hemiIntensity: 1.05,
    ambientColor: new Color('#fff0f6'),
    ambientIntensity: 0.36,
    fillColor: new Color('#fde08d'),
    fillIntensity: 0.68,
  },
  diwali: {
    keyColor: new Color('#5c73b8'),
    keyIntensity: 0.42,
    keyPos: new Vector3(-85, 118, -90),
    hemiSky: new Color('#1d2352'),
    hemiGround: new Color('#291815'),
    hemiIntensity: 0.34,
    ambientColor: new Color('#221d3b'),
    ambientIntensity: 0.16,
    fillColor: new Color('#d97706'),
    fillIntensity: 0.22,
  },
}

const tempSunPos = new Vector3()
const tempTargetPos = new Vector3()

function DiwaliWarmPools({ isEco }: { isEco: boolean }) {
  const weatherMood = useRoyalStore((s) => s.weatherMood)
  const poolRefs = useRef<(import('three').PointLight | null)[]>([])

  useFrame(({ clock }) => {
    if (weatherMood !== 'diwali') return
    const t = clock.elapsedTime
    poolRefs.current.forEach((light, i) => {
      if (!light) return
      const flicker = 0.88 + Math.sin(t * 6.5 + i * 2.1) * 0.08 + Math.sin(t * 13.7 + i) * 0.04
      light.intensity = (i < 2 ? 48 : 34) * flicker
    })
  })

  if (weatherMood !== 'diwali') return null
  const spots: [number, number, number, string][] = isEco
    ? [
        [0, 8, 56, '#ff9f43'],
        [0, 9, 10, '#fbbf24'],
      ]
    : [
        [0, 7.5, 56, '#ff9f43'], // Arrival rangoli plaza
        [0, 9.5, 22, '#fbbf24'], // Sanchi Torana & lotus pool south
        [0, 7.5, -34, '#f59e0b'], // North rangoli plaza
        [22, 10, 76, '#ff9838'], // Brihadeeswarar sanctum glow
        [-40, 8.5, -28, '#ffb347'], // Jaipur Heritage Plaza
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
          intensity={i < 2 ? 48 : 34}
          distance={54}
          decay={1.5}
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
    const k = Math.min(1, dt * 1.9)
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
        tempTargetPos.set(-40, 0, -28)
        sunRef.current.target.position.lerp(tempTargetPos, Math.min(1, dt * 4.5))
        sunRef.current.target.updateMatrixWorld()
        tempSunPos.set(
          -40 + Math.cos(angle) * 145,
          Math.max(24, Math.sin(angle) * 145),
          -28 - 58,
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
        shadow-camera-far={440}
        shadow-camera-left={-135}
        shadow-camera-right={135}
        shadow-camera-top={135}
        shadow-camera-bottom={-135}
        shadow-bias={-0.0005}
        shadow-normalBias={0.035}
      />
      <directionalLight ref={fillRef} position={[-90, 48, 80]} intensity={0.68} color="#f5d2a4" />
      <DiwaliWarmPools isEco={isEco} />
    </>
  )
}
