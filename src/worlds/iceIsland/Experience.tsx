import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type Fog, type Group } from 'three'
import { Environment, Lightformer } from '@react-three/drei'
import { AuroraSky } from './AuroraSky'
import { AuroraAtmosphere } from './AuroraAtmosphere'
import { LagoonSlalom } from './LagoonSlalom'
import { LandmarkBeacons } from './LandmarkBeacons'
import { Lighting } from './Lighting'
import { PolarOcean } from './PolarOcean'
import { ShorelineFjord } from './ShorelineFjord'
import { GroundMesh } from './GroundMesh'
import { GlacierMountain } from './GlacierMountain'
import { Snowfall } from './Snowfall'
import { ArcticDressing } from './ArcticDressing'
import { HotSpringCamp } from './landmarks/HotSpringCamp'
import { IglooVillage } from './landmarks/IglooVillage'
import { AuroraObservatory } from './landmarks/AuroraObservatory'
import { GlacierGallery } from './landmarks/GlacierGallery'
import { AlpineChalet } from './landmarks/AlpineChalet'
import { StoneCircle } from './landmarks/StoneCircle'
import { PolarRadioOutpost } from './landmarks/PolarRadioOutpost'
import { PenguinCharacter } from './PenguinCharacter'
import { IceWakeTrail } from './IceWakeTrail'
import { IceTracks } from './IceTracks'
import { SwimAndSteamFX } from './SwimAndSteamFX'
import { AuroraCrystals } from './AuroraCrystals'
import { WalkTargetRing } from './WalkTargetRing'
import { CameraRig } from './CameraRig'
import { ReadySignal } from './ReadySignal'
import { StructuresSentinel } from '../../scene/WorldReadySignal'
import { PipCompanion3D } from '../../scene/PipCompanion3D'
import { ProximityManager, type ProximityStop } from '../../ui/shared/ProximityManager'
import { districts } from './districtLayout'
import { penguinState } from './penguinState'
import { disposePolarAudio, updatePolarAudio } from './polarAudio'
import { ice } from './palette'
import { useIceShowcaseStore } from './iceShowcaseState'

const NIGHT_FOG = new Color(ice.fogSky)
const ALPEN_FOG = new Color('#583d5e')

function PolarAudioRig({ fogRef }: { fogRef: React.RefObject<Fog | null> }) {
  const blendRef = useRef(0)
  useEffect(() => () => disposePolarAudio(), [])
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    updatePolarAudio(clock.elapsedTime, dt)
    const target = useIceShowcaseStore.getState().skyMood === 'alpenglow' ? 1 : 0
    blendRef.current += (target - blendRef.current) * Math.min(1, dt * 1.8)
    if (fogRef.current) {
      fogRef.current.color.copy(NIGHT_FOG).lerp(ALPEN_FOG, blendRef.current)
    }
  })
  return null
}

export function Experience({ isEco = false }: { isEco?: boolean }) {
  const fogRef = useRef<Fog>(null)
  const structuresRef = useRef<Group>(null)
  const [structuresMounted, setStructuresMounted] = useState(false)
  const handleStructuresMounted = useCallback(() => setStructuresMounted(true), [])
  const getPipTarget = useCallback(
    () => ({
      position: penguinState.position,
      yaw: penguinState.yaw,
      heightOffset: 2.9,
      sideOffset: -2.1,
      backOffset: -0.6,
    }),
    [],
  )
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
      <fog ref={fogRef} attach="fog" args={[ice.fogSky, 430, 1660]} />
      <AuroraSky />
      <Lighting />

      {/* Baked arctic sky/aurora reflection cubemap for glossy lagoon ice, brass astrolabe & crystal spires */}
      <Environment frames={1} resolution={isEco ? 64 : 128} environmentIntensity={0.38}>
        <Lightformer color="#7dd3fc" intensity={1.35} position={[0, 14, 10]} scale={[22, 10, 1]} />
        <Lightformer color="#c084fc" intensity={0.95} position={[-8, 12, -2]} scale={[16, 16, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer color="#f472b6" intensity={0.75} position={[8, 10, 8]} scale={[14, 8, 1]} />
        <Lightformer color="#34f5c5" intensity={0.55} position={[0, 6, 14]} scale={[16, 6, 1]} />
        <Lightformer color={ice.warmHearth} intensity={0.4} position={[6, 4, -10]} scale={[8, 6, 1]} />
      </Environment>

      <group ref={structuresRef} name="world-structures">
        <PolarOcean />
        <ShorelineFjord />
        <GroundMesh />
        <GlacierMountain />
        <AuroraAtmosphere />
        {!isEco && <Snowfall />}
        <ArcticDressing />

        <HotSpringCamp />
        <IglooVillage />
        <AuroraObservatory />
        <GlacierGallery />
        <AlpineChalet />
        <StoneCircle />
        <PolarRadioOutpost />
        <LagoonSlalom />
        <LandmarkBeacons />
        <AuroraCrystals />
        <StructuresSentinel onMounted={handleStructuresMounted} />
      </group>
      <WalkTargetRing />

      <PenguinCharacter />
      <PipCompanion3D theme="ice" lowPerf={isEco} getTarget={getPipTarget} />
      <IceTracks />
      <IceWakeTrail />
      <SwimAndSteamFX />
      <CameraRig />
      <PolarAudioRig fogRef={fogRef} />
      <ProximityManager stops={proximityStops} getPosition={() => penguinState.position} />
      <ReadySignal
        structuresRef={structuresRef}
        structuresMounted={structuresMounted}
        minMeshes={28}
        sceneVersion={isEco}
      />
    </>
  )
}
