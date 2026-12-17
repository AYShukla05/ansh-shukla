import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type AmbientLight, type DirectionalLight, type HemisphereLight } from 'three'
import { COAST_MAX_RADIUS } from './terrainHeight'
import { ice } from './palette'
import { useIceShowcaseStore } from './iceShowcaseState'

const SHADOW_EXTENT = COAST_MAX_RADIUS * 0.85 + 40

const NIGHT_HEMI_SKY = new Color(ice.hemiSky)
const NIGHT_HEMI_GND = new Color(ice.hemiGround)
const NIGHT_AMBIENT = new Color('#93c5fd')
const NIGHT_KEY = new Color(ice.moonKey)
const NIGHT_AURORA = new Color(ice.auroraFill)
const NIGHT_RIM = new Color('#cbd5e1')

const ALPEN_HEMI_SKY = new Color('#f9b497')
const ALPEN_HEMI_GND = new Color('#4d587c')
const ALPEN_AMBIENT = new Color('#e9b5c8')
const ALPEN_KEY = new Color('#ffd9b3')
const ALPEN_AURORA = new Color('#f472b6')
const ALPEN_RIM = new Color('#fb923c')

/** Dynamic polar lighting: blends smoothly between crisp Aurora Midnight and luminous Southern Alps Alpenglow. */
export function Lighting() {
  const hemiRef = useRef<HemisphereLight>(null)
  const ambRef = useRef<AmbientLight>(null)
  const keyRef = useRef<DirectionalLight>(null)
  const auroraRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  const blendRef = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = useIceShowcaseStore.getState().skyMood === 'alpenglow' ? 1 : 0
    blendRef.current += (target - blendRef.current) * Math.min(1, dt * 1.8)
    const b = blendRef.current

    if (hemiRef.current) {
      hemiRef.current.color.copy(NIGHT_HEMI_SKY).lerp(ALPEN_HEMI_SKY, b)
      hemiRef.current.groundColor.copy(NIGHT_HEMI_GND).lerp(ALPEN_HEMI_GND, b)
      hemiRef.current.intensity = 0.72 + b * 0.16
    }
    if (ambRef.current) {
      ambRef.current.color.copy(NIGHT_AMBIENT).lerp(ALPEN_AMBIENT, b)
      ambRef.current.intensity = 0.28 + b * 0.08
    }
    if (keyRef.current) {
      keyRef.current.color.copy(NIGHT_KEY).lerp(ALPEN_KEY, b)
      keyRef.current.intensity = 1.75 + b * 0.42
    }
    if (auroraRef.current) {
      auroraRef.current.color.copy(NIGHT_AURORA).lerp(ALPEN_AURORA, b)
      auroraRef.current.intensity = 0.48 - b * 0.12
    }
    if (rimRef.current) {
      rimRef.current.color.copy(NIGHT_RIM).lerp(ALPEN_RIM, b)
      rimRef.current.intensity = 0.34 + b * 0.24
    }
  })

  return (
    <>
      <hemisphereLight ref={hemiRef} args={[ice.hemiSky, ice.hemiGround, 0.72]} />
      <ambientLight ref={ambRef} intensity={0.28} color="#93c5fd" />
      <directionalLight
        ref={keyRef}
        position={[-140, 185, 160]}
        intensity={1.75}
        color={ice.moonKey}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={10}
        shadow-camera-far={650}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />
      {/* Aurora emerald-cyan fill from the north */}
      <directionalLight ref={auroraRef} position={[40, 90, 210]} intensity={0.48} color={ice.auroraFill} />
      {/* Subtle warm horizon rim from the south-east */}
      <directionalLight ref={rimRef} position={[160, 60, -160]} intensity={0.34} color="#cbd5e1" />
    </>
  )
}
