import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type Fog, type Group } from 'three'
import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { StructuresSentinel } from '../../scene/WorldReadySignal'
import { ProximityManager, type ProximityStop } from '../../ui/shared/ProximityManager'
import { AmbientPalaceDressing } from './AmbientPalaceDressing'
import { CameraRig } from './CameraRig'
import { cameraModeState } from './cameraMode'
import { districts } from './districtLayout'
import { ElephantCharacter } from './ElephantCharacter'
import { elephantState } from './elephantState'
import { GrandIndiaHero } from './GrandIndiaHero'
import { GrandIndiaWonders } from './GrandIndiaWonders'
import { IndianWeatherFX } from './IndianWeatherFX'
import { IndigenousBharatShowcase } from './IndigenousBharatShowcase'
import { ChronicleMinar } from './landmarks/ChronicleMinar'
import { DiwanPavilion } from './landmarks/DiwanPavilion'
import { HawaSignalGate } from './landmarks/HawaSignalGate'
import { JantarObservatory } from './landmarks/JantarObservatory'
import { RoyalDarbarGallery } from './landmarks/RoyalDarbarGallery'
import { ScholarsStepwell } from './landmarks/ScholarsStepwell'
import { Lighting } from './Lighting'
import { LotusPoolAndFountains } from './LotusPoolAndFountains'
import { PalaceGround } from './PalaceGround'
import { royal } from './palette'
import { PortfolioBeacons } from './PortfolioBeacons'
import { ReadySignal } from './ReadySignal'
import { RegionalLifeAndSignposts } from './RegionalLifeAndSignposts'
import { disposeRoyalAudio, updateRoyalAudio } from './royalAudio'
import { RoyalLotuses } from './RoyalLotuses'
import { RoyalSky } from './RoyalSky'
import { useRoyalStore, type WeatherMood } from './royalStore'
import { WalkTargetRing } from './WalkTargetRing'

const FOG_PRESETS: Record<WeatherMood, { color: Color; near: number; far: number }> = {
  morning: { color: new Color('#d4e3f0'), near: 88, far: 375 },
  sunset: { color: new Color('#e6a076'), near: 78, far: 345 },
  monsoon: { color: new Color(royal.fogMonsoon), near: 68, far: 295 },
  holi: { color: new Color('#f5dce8'), near: 94, far: 390 },
  diwali: { color: new Color('#090c1f'), near: 64, far: 315 },
}

const ENV_INTENSITY: Record<WeatherMood, number> = {
  morning: 0.6,
  sunset: 0.5,
  monsoon: 0.34,
  holi: 0.66,
  diwali: 0.14,
}

const REGION_FOG_TINTS = {
  thar: new Color('#f0cfa0'),
  himalaya: new Color('#bed5ea'),
  coast: new Color('#b9e4e8'),
  east: new Color('#c9decb'),
}
const tempFogColor = new Color()

function RoyalAtmosphereRig({ fogRef }: { fogRef: React.RefObject<Fog | null> }) {
  useEffect(() => () => disposeRoyalAudio(), [])
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const k = Math.min(1, dt * 1.6)
    updateRoyalAudio(clock.elapsedTime)
    const mood = useRoyalStore.getState().weatherMood
    const preset = FOG_PRESETS[mood]
    if (fogRef.current) {
      tempFogColor.copy(preset.color)
      let targetNear = preset.near
      let targetFar = preset.far
      if (mood === 'morning' || mood === 'holi') {
        const { x, z } = elephantState.position
        // Subtle regional aerial haze so India feels vast and horizons melt organically by biome
        if (x < -30 && z < 16 && z > -108) {
          tempFogColor.lerp(REGION_FOG_TINTS.thar, 0.56)
          targetNear = Math.min(targetNear, 86)
          targetFar = Math.min(targetFar, 355)
        } else if (z < -58) {
          tempFogColor.lerp(REGION_FOG_TINTS.himalaya, 0.52)
          targetNear = Math.min(targetNear, 92)
          targetFar = Math.min(targetFar, 380)
        } else if (z > 88 || Math.abs(x) > 85) {
          tempFogColor.lerp(REGION_FOG_TINTS.coast, 0.48)
          targetNear = Math.min(targetNear, 96)
          targetFar = Math.min(targetFar, 390)
        } else if (x > 42 && z > -24 && z < 56) {
          tempFogColor.lerp(REGION_FOG_TINTS.east, 0.36)
        }
      }
      if (cameraModeState.mode === 'birdseye') {
        targetNear = 460
        targetFar = 1220
      }
      fogRef.current.color.lerp(tempFogColor, k)
      fogRef.current.near += (targetNear - fogRef.current.near) * k
      fogRef.current.far += (targetFar - fogRef.current.far) * k
    }
  })
  return null
}

function RoyalBloomEffect() {
  const weatherMood = useRoyalStore((s) => s.weatherMood)
  const aartiActive = useRoyalStore((s) => s.aartiActive)
  const intensity =
    weatherMood === 'diwali'
      ? 0.78
      : aartiActive
        ? 0.4
        : weatherMood === 'sunset'
          ? 0.34
          : weatherMood === 'holi'
            ? 0.22
            : 0.14
  return (
    <EffectComposer multisampling={0} frameBufferType={undefined}>
      <Bloom mipmapBlur luminanceThreshold={1.04} intensity={intensity} radius={0.65} />
    </EffectComposer>
  )
}

export function Experience({ isEco = false }: { isEco?: boolean }) {
  const weatherMood = useRoyalStore((s) => s.weatherMood)
  const fogRef = useRef<Fog>(null)
  const structuresRef = useRef<Group>(null)
  const [structuresMounted, setStructuresMounted] = useState(false)
  const handleStructuresMounted = useCallback(() => setStructuresMounted(true), [])

  const proximityStops = useMemo<ProximityStop[]>(
    () =>
      districts.map((d) => ({
        id: d.id,
        position: [d.position[0], 0, d.position[1]],
        triggerRadius: d.triggerRadius,
      })),
    [],
  )

  return (
    <>
      <fog ref={fogRef} attach="fog" args={['#c9e0f2', 112, 455]} />
      <RoyalSky />
      <Lighting isEco={isEco} />

      <Environment
        frames={1}
        resolution={isEco ? 64 : 128}
        environmentIntensity={ENV_INTENSITY[weatherMood]}
      >
        <Lightformer color="#fff3d6" intensity={2.6} position={[12, 14, -12]} scale={[20, 10, 1]} />
        <Lightformer color="#7bc0f2" intensity={1.35} position={[-12, 16, 8]} scale={[22, 14, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer color="#f6aa5b" intensity={1.1} position={[0, 5, 18]} scale={[24, 6, 1]} />
        <Lightformer color="#ffe4a3" intensity={0.85} position={[16, 8, 6]} scale={[12, 12, 1]} rotation={[0, -Math.PI / 2, 0]} />
        <Lightformer color="#c9956b" intensity={0.5} position={[0, -6, 0]} scale={[26, 26, 1]} rotation={[-Math.PI / 2, 0, 0]} />
      </Environment>

      <group ref={structuresRef} name="world-structures">
        <PalaceGround />
        <GrandIndiaHero />
        <GrandIndiaWonders />
        <IndigenousBharatShowcase />
        <LotusPoolAndFountains />
        <AmbientPalaceDressing isEco={isEco} />

        <DiwanPavilion />
        <JantarObservatory />
        <RoyalDarbarGallery />
        <ChronicleMinar />
        <ScholarsStepwell />
        <HawaSignalGate />
        <PortfolioBeacons />
        <RegionalLifeAndSignposts />
        <RoyalLotuses />
        <StructuresSentinel onMounted={handleStructuresMounted} />
      </group>

      <IndianWeatherFX isEco={isEco} />
      <WalkTargetRing />
      <ElephantCharacter />
      <CameraRig />
      <RoyalAtmosphereRig fogRef={fogRef} />
      {!isEco && <RoyalBloomEffect />}
      <ProximityManager stops={proximityStops} getPosition={() => elephantState.position} />
      <ReadySignal
        structuresRef={structuresRef}
        structuresMounted={structuresMounted}
        minMeshes={26}
        sceneVersion={isEco}
      />
    </>
  )
}
