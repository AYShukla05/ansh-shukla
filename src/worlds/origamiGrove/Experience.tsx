import { useEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { createWashiTextures } from './origamiTextures'
import { Lighting } from './Lighting'
import { OrigamiSky } from './OrigamiSky'
import { OrigamiTerrain } from './OrigamiTerrain'
import { OrigamiRiver } from './OrigamiRiver'
import {
  GoldenCraneCollectibles,
  OrigamiGroveFoliage,
  SummitMonument,
  UnfoldingBridges,
} from './OrigamiKit'
import { OrigamiDistricts } from './OrigamiDistricts'
import { OrigamiTraveler } from './OrigamiTraveler'
import { CameraRig } from './CameraRig'
import { ReadySignal } from './ReadySignal'
import { StructuresSentinel } from '../../scene/WorldReadySignal'

export function Experience({ isEco }: { isEco: boolean }) {
  const { gl } = useThree()
  const structuresRef = useRef<Group | null>(null)
  const [structuresMounted, setStructuresMounted] = useState(false)
  const textures = useMemo(
    () => createWashiTextures(gl.capabilities.getMaxAnisotropy()),
    [gl],
  )

  useEffect(() => {
    return () => {
      textures.dispose()
    }
  }, [textures])

  return (
    <>
      <Lighting isEco={isEco} />
      <OrigamiSky />
      <group ref={structuresRef}>
        <OrigamiTerrain textures={textures} />
        <OrigamiRiver />
        <UnfoldingBridges textures={textures} />
        <OrigamiGroveFoliage />
        <OrigamiDistricts textures={textures} />
        <GoldenCraneCollectibles />
        <SummitMonument />
        <OrigamiTraveler />
        <StructuresSentinel onMounted={() => setStructuresMounted(true)} />
      </group>
      <CameraRig />
      <ReadySignal structuresRef={structuresRef} structuresMounted={structuresMounted} />
    </>
  )
}
