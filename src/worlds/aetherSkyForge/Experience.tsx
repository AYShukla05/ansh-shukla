import { useCallback, useRef, useState } from 'react'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import type { Group } from 'three'
import { StructuresSentinel } from '../../scene/WorldReadySignal'
import { DirigibleAirship } from './DirigibleAirship'
import { EnchantedHorizon } from './EnchantedHorizon'
import { EtherealMagicLayer } from './EtherealMagicLayer'
import { FloatingCitadel } from './FloatingCitadel'
import { GrandMagicLayer } from './GrandMagicLayer'
import { HogwartsExpansion } from './HogwartsExpansion'
import { Lighting } from './Lighting'
import { LivingWorldLayer } from './LivingWorldLayer'
import { MagicInteractions } from './MagicInteractions'
import { ReadySignal } from './ReadySignal'
import { SkyAtmosphereFX } from './SkyAtmosphereFX'
import { SkyForgeSky } from './SkyForgeSky'
import { SkyLandmarks } from './SkyLandmarks'
import { useSkyForgeStore } from './skyForgeStore'

function SkyForgeBloomEffect() {
  const mood = useSkyForgeStore((s) => s.mood)
  const intensity = mood === 'night' ? 0.78 : mood === 'sunset' ? 0.48 : 0.18
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur luminanceThreshold={1.0} intensity={intensity} radius={0.68} />
    </EffectComposer>
  )
}

export function Experience({ isEco }: { isEco: boolean }) {
  const structuresRef = useRef<Group>(null)
  const [structuresMounted, setStructuresMounted] = useState(false)
  const handleStructuresMounted = useCallback(() => setStructuresMounted(true), [])

  return (
    <>
      <SkyForgeSky />
      <EnchantedHorizon />
      <Lighting isEco={isEco} />
      <group ref={structuresRef} name="skyforge-structures">
        <FloatingCitadel />
        <HogwartsExpansion />
        <SkyLandmarks />
        <StructuresSentinel onMounted={handleStructuresMounted} />
      </group>
      <SkyAtmosphereFX />
      <EtherealMagicLayer />
      <LivingWorldLayer />
      <MagicInteractions />
      <GrandMagicLayer />
      <DirigibleAirship />
      {!isEco && <SkyForgeBloomEffect />}
      <ReadySignal
        structuresRef={structuresRef}
        structuresMounted={structuresMounted}
        minMeshes={20}
        sceneVersion={isEco}
      />
    </>
  )
}
