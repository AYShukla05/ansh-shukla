import { useCallback, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Color, Fog, type Group } from 'three'
import { Sky } from './Sky'
import { IslandClouds } from './Clouds'
import { DistantHorizonIsland } from './DistantHorizonIsland'
import { Lighting } from './Lighting'
import { Ocean } from './Ocean'
import { GroundMesh } from './GroundMesh'
import { PathRibbon } from './PathRibbon'
import { WaterRibbon } from './WaterRibbon'
import { Bridges } from './Bridges'
import { HeroMountain } from './HeroMountain'
import { ArrivalStation } from './ArrivalStation'
import { Balloons } from './Balloons'
import { RainbowArch } from './RainbowArch'
import { Character } from './Character'
import { CameraRig } from './CameraRig'
import { WalkTargetRing } from './WalkTargetRing'
import { ProximityManager, type ProximityStop } from '../../ui/shared/ProximityManager'
import { ReadySignal } from './ReadySignal'
import { StructuresSentinel } from '../../scene/WorldReadySignal'
import { PipCompanion3D } from '../../scene/PipCompanion3D'
import { districts } from './districtLayout'
import { HARBOUR_PROJECT_STOPS } from './harbourLayout'
import { characterState } from './characterState'
import { ISLAND_HALF_X, ISLAND_HALF_Z, MOUNTAIN_CENTER, MOUNTAIN_PEAK_HEIGHT } from './islandConfig'
import { getRiverChannelInfo, SHELF_LANDINGS } from './riverPath'
import { updateChocoAmbience } from './chocoAudio'
import { useChocoStore, type LightingMode } from './chocoStore'
import { useGameStore } from '../../store/useGameStore'
import { cameraModeState } from './cameraMode'
import { candy } from './materials/candyPalette'

import { GroundSprinkles } from './GroundSprinkles'
import { ShorelineSurf } from './ShorelineSurf'
import { RiverLevee } from './RiverLevee'
import { MountainIcing } from './MountainIcing'
import { MountainOrnaments } from './MountainOrnaments'
import { MountainTrail } from './MountainTrail'
import { GingerbreadVillage } from './GingerbreadVillage'
import { ToffeeTinkerWorkshop } from './ToffeeTinkerWorkshop'
import { ToffeeBeanstalk } from './ToffeeBeanstalk'
import { CupcakeAcademy } from './CupcakeAcademy'
import { CandyCastle } from './CandyCastle'
import { ProjectHarbour } from './ProjectHarbour'
import { Windmill } from './Windmill'
import { IslandDressing } from './IslandDressing'
import { AmbientScatter } from './AmbientScatter'
import { AmbientDecor } from './AmbientDecor'
import { NostalgicDesserts } from './NostalgicDesserts'
import { Bonbons } from './Bonbons'
import { CandyCritters } from './CandyCritters'
import { WaferRaft } from './WaferRaft'
import { SugarRushProps } from './SugarRushProps'

const M_FOG = new Color(candy.fogSky)
const G_FOG = new Color(candy.goldenFog)
const T_FOG = new Color(candy.twilightFog)
const M_BG = new Color(candy.skyHorizon)
const G_BG = new Color(candy.goldenSkyHorizon)
const T_BG = new Color(candy.twilightSkyHorizon)
const [FALLS_X, FALLS_Y, FALLS_Z] = SHELF_LANDINGS[SHELF_LANDINGS.length - 1]
const FALLS_CREST: [number, number, number] = [
  MOUNTAIN_CENTER[0] + 3,
  MOUNTAIN_PEAK_HEIGHT * 0.92,
  MOUNTAIN_CENTER[1] - 12,
]

function modeWeights(mode: LightingMode): [number, number, number] {
  if (mode === 'golden') return [0, 1, 0]
  if (mode === 'twilight') return [0, 0, 1]
  return [1, 0, 0]
}

function initialFogColor(mode: LightingMode): string {
  if (mode === 'golden') return candy.goldenFog
  if (mode === 'twilight') return candy.twilightFog
  return candy.fogSky
}

function AtmosphereController() {
  const { scene } = useThree()
  const initMode = useMemo(() => useChocoStore.getState().lightingMode, [])
  const weightsRef = useRef<[number, number, number]>(modeWeights(initMode))
  const audioAccRef = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    const choco = useChocoStore.getState()
    const target = modeWeights(choco.lightingMode)
    const w = weightsRef.current
    const alpha = 1 - Math.exp(-3.0 * dt)
    let changed = false
    for (let i = 0; i < 3; i++) {
      if (w[i] !== target[i]) {
        let next = w[i] + (target[i] - w[i]) * alpha
        if (Math.abs(target[i] - next) < 0.001) next = target[i]
        w[i] = next
        changed = true
      }
    }

    if (changed) {
      const [wm, wg, wt] = w
      if (scene.fog instanceof Fog) {
        scene.fog.color.setRGB(
          M_FOG.r * wm + G_FOG.r * wg + T_FOG.r * wt,
          M_FOG.g * wm + G_FOG.g * wg + T_FOG.g * wt,
          M_FOG.b * wm + G_FOG.b * wg + T_FOG.b * wt,
        )
      }
      if (scene.background instanceof Color) {
        scene.background.setRGB(
          M_BG.r * wm + G_BG.r * wg + T_BG.r * wt,
          M_BG.g * wm + G_BG.g * wg + T_BG.g * wt,
          M_BG.b * wm + G_BG.b * wg + T_BG.b * wt,
        )
      }
      scene.environmentIntensity = 0.36 * wm + 0.4 * wg + 0.24 * wt
    }

    if (scene.fog instanceof Fog) {
      const isClearVista =
        cameraModeState.mode === 'topdown' ||
        characterState.position.y > 54 ||
        choco.telescopeActive ||
        choco.gliding
      const targetNear = isClearVista ? 680 : 440
      const targetFar = isClearVista ? 2300 : 1750
      const fogAlpha = 1 - Math.exp(-3.6 * dt)
      if (Math.abs(scene.fog.near - targetNear) > 0.5) {
        scene.fog.near += (targetNear - scene.fog.near) * fogAlpha
      }
      if (Math.abs(scene.fog.far - targetFar) > 0.5) {
        scene.fog.far += (targetFar - scene.fog.far) * fogAlpha
      }
    }

    audioAccRef.current += dt
    if (audioAccRef.current >= 0.1) {
      audioAccRef.current = 0
      const { x, y, z } = characterState.position
      const ellipseDist = Math.hypot(x / ISLAND_HALF_X, z / ISLAND_HALF_Z)
      const coastFactor = (ellipseDist - 0.58) / 0.42
      const river = getRiverChannelInfo(x, z)
      const riverEdge = Math.max(0, river.distance - river.halfWidth)
      const riverFactor = 1 - riverEdge / 58
      const poolDist = Math.hypot(x - FALLS_X, y - FALLS_Y, z - FALLS_Z)
      const crestDist = Math.hypot(x - FALLS_CREST[0], y - FALLS_CREST[1], z - FALLS_CREST[2])
      const waterfallFactor = 1 - Math.min(poolDist, crestDist) / 115
      const altitudeFactor = Math.min(1, Math.max(0, (y - 12) / 88))
      updateChocoAmbience(
        coastFactor,
        riverFactor,
        waterfallFactor,
        altitudeFactor,
        choco.musicEnabled,
        choco.lightingMode,
        {
          focused: Boolean(useGameStore.getState().openSectionId),
          telescope: choco.telescopeActive,
          airborne: choco.gliding,
          sliding: choco.sliding,
        },
      )
    }
  })

  return null
}

/** Mounted once without remounting on lighting toggle (eliminates the G-key
 *  frame hitch). AtmosphereController smoothly adjusts scene.environmentIntensity. */
function ChocoEnvironment({ lowPerf }: { lowPerf: boolean }) {
  const initialIntensity = useMemo(() => {
    const mode = useChocoStore.getState().lightingMode
    return mode === 'golden' ? 0.4 : mode === 'twilight' ? 0.24 : 0.36
  }, [])
  return (
    <Environment frames={1} resolution={lowPerf ? 64 : 128} environmentIntensity={initialIntensity}>
      <Lightformer color={candy.cream} intensity={1.65} position={[9, 10, -3]} scale={[9, 9, 1]} />
      <Lightformer
        color={candy.skyMid}
        intensity={1.05}
        position={[0, 14, 2]}
        scale={[24, 24, 1]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <Lightformer color={candy.skyPink} intensity={0.72} position={[-6, -4, 6]} scale={[22, 14, 1]} />
      <Lightformer color={candy.goldenSun} intensity={0.7} position={[-10, 6, -8]} scale={[10, 6, 1]} />
    </Environment>
  )
}

export function Experience({ lowPerf = false, isMobile = false }: { lowPerf?: boolean; isMobile?: boolean }) {
  const useSoftShadows = lowPerf || isMobile
  const structuresRef = useRef<Group>(null)
  const [structuresMounted, setStructuresMounted] = useState(false)
  const handleStructuresMounted = useCallback(() => setStructuresMounted(true), [])
  const getPipTarget = useCallback(
    () => ({
      position: characterState.position,
      yaw: characterState.yaw,
      heightOffset: 3.4,
      sideOffset: -2.25,
      backOffset: -0.65,
    }),
    [],
  )
  const proximityStops = useMemo<ProximityStop[]>(
    () => [
      ...districts.map((d) => ({
        id: d.id,
        position: [d.position[0], 0, d.position[1]] as [number, number, number],
        triggerRadius: d.triggerRadius,
      })),
      ...HARBOUR_PROJECT_STOPS.map((s) => ({
        id: s.id,
        position: [s.position[0], 0, s.position[1]] as [number, number, number],
        triggerRadius: s.triggerRadius,
      })),
    ],
    [],
  )

  return (
    <>
      <fog attach="fog" args={[initialFogColor(useChocoStore.getState().lightingMode), 440, 1750]} />
      <Sky />
      <IslandClouds />
      <DistantHorizonIsland />
      <RainbowArch />
      <Balloons />
      <Lighting lowPerf={lowPerf} isMobile={isMobile} />
      <AtmosphereController />
      <ChocoEnvironment lowPerf={lowPerf} />

      {/* Core island + full landmarks, nostalgic dessert props, and dressing (mounted
          atomically inside world-structures so ReadySignal never reveals a bare isle) */}
      <group ref={structuresRef} name="world-structures">
        <Ocean />
        <GroundMesh />
        <PathRibbon />
        <WaterRibbon />
        <Bridges />
        <HeroMountain />
        <ArrivalStation />

        <GroundSprinkles />
        <ShorelineSurf />
        <RiverLevee />
        <MountainIcing />
        <MountainOrnaments />
        <MountainTrail />
        <GingerbreadVillage />
        <ToffeeTinkerWorkshop />
        <ToffeeBeanstalk />
        <CupcakeAcademy />
        <CandyCastle />
        <ProjectHarbour />
        <Windmill />
        <IslandDressing />
        <AmbientScatter lowPerf={useSoftShadows} />
        <AmbientDecor />
        <NostalgicDesserts lowPerf={useSoftShadows} />
        <Bonbons />
        <CandyCritters />
        <WaferRaft />
        <SugarRushProps />
        <StructuresSentinel onMounted={handleStructuresMounted} />
      </group>

      <WalkTargetRing />
      <Character />
      <PipCompanion3D theme="choco" lowPerf={lowPerf} getTarget={getPipTarget} />
      <CameraRig />
      <ProximityManager stops={proximityStops} getPosition={() => characterState.position} />
      <ReadySignal
        structuresRef={structuresRef}
        structuresMounted={structuresMounted}
        minMeshes={40}
        sceneVersion={lowPerf}
      />
    </>
  )
}
