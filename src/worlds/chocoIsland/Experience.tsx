import { useMemo } from 'react'
import { Environment, Lightformer } from '@react-three/drei'
import { Sky } from './Sky'
import { IslandClouds } from './Clouds'
import { Lighting } from './Lighting'
import { Ocean } from './Ocean'
import { ShorelineSurf } from './ShorelineSurf'
import { GroundMesh } from './GroundMesh'
import { GroundSprinkles } from './GroundSprinkles'
import { PathRibbon } from './PathRibbon'
import { WaterRibbon } from './WaterRibbon'
import { RiverLevee } from './RiverLevee'
import { Bridges } from './Bridges'
import { HeroMountain } from './HeroMountain'
import { MountainIcing } from './MountainIcing'
import { MountainOrnaments } from './MountainOrnaments'
import { ArrivalStation } from './ArrivalStation'
import { IslandDressing } from './IslandDressing'
import { AmbientScatter } from './AmbientScatter'
import { AmbientDecor } from './AmbientDecor'
import { Bonbons } from './Bonbons'
import { Balloons } from './Balloons'
import { GingerbreadVillage } from './GingerbreadVillage'
import { ToffeeTinkerWorkshop } from './ToffeeTinkerWorkshop'
import { ToffeeBeanstalk } from './ToffeeBeanstalk'
import { CupcakeAcademy } from './CupcakeAcademy'
import { CandyCastle } from './CandyCastle'
import { ProjectHarbour } from './ProjectHarbour'
import { Windmill } from './Windmill'
import { Character } from './Character'
import { CameraRig } from './CameraRig'
import { SugarRushProps } from './SugarRushProps'
import { WaferRaft } from './WaferRaft'
import { CandyCritters } from './CandyCritters'
import { RainbowArch } from './RainbowArch'
import { ProximityManager, type ProximityStop } from '../../ui/shared/ProximityManager'
import { ReadySignal } from './ReadySignal'
import { districts } from './districtLayout'
import { characterState } from './characterState'
import { candy } from './materials/candyPalette'

export function Experience() {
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
      {/* Three.js fog is straight-line distance FROM THE CAMERA, so the very
          high top-down camera would wash the whole map in haze if near/far
          were tuned only for walking height. An airy pale-blue haze on the far
          hills + a softened ocean/sky seam, kept well out so the near/mid
          world stays crisp and colourful and the top-down view (camera ~230u
          up) only hazes the true horizon. */}
      <fog attach="fog" args={[candy.fogSky, 440, 1750]} />
      <Sky />
      <IslandClouds />
      <RainbowArch />
      <Balloons />
      <Lighting />

      {/* No real-time reflections — a one-time baked cubemap of a few warm
          pastel panels so every low-roughness surface (the chocolate river +
          cascade, poured-icing drips, gold rails, gumball candy) picks up a
          plausible glazed sheen instead of reading as flat matte diffuse.
          Without this the "glossy chocolate" materials have nothing to
          reflect and render as dark mud. Kept subtle so it lifts speculars
          without washing out the directional key light's shaping. */}
      <Environment resolution={128} environmentIntensity={0.34}>
        <Lightformer color={candy.cream} intensity={1.6} position={[9, 10, -3]} scale={[8, 8, 1]} />
        <Lightformer color={candy.skyMid} intensity={1.1} position={[0, 14, 2]} scale={[24, 24, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer color={candy.skyPink} intensity={0.6} position={[-6, -4, 6]} scale={[22, 14, 1]} />
        <Lightformer color={candy.candyYellow} intensity={0.6} position={[-10, 6, -8]} scale={[10, 6, 1]} />
      </Environment>

      <Ocean />
      <GroundMesh />
      <GroundSprinkles />
      <ShorelineSurf />
      <PathRibbon />
      <WaterRibbon />
      <RiverLevee />
      <Bridges />
      <HeroMountain />
      <MountainIcing />
      <MountainOrnaments />
      <ArrivalStation />
      <GingerbreadVillage />
      <ToffeeTinkerWorkshop />
      <ToffeeBeanstalk />
      <CupcakeAcademy />
      <CandyCastle />
      <ProjectHarbour />
      <Windmill />
      <IslandDressing />
      <AmbientScatter />
      <AmbientDecor />
      <Bonbons />
      <CandyCritters />
      <WaferRaft />
      <SugarRushProps />
      <Character />
      <CameraRig />
      <ProximityManager stops={proximityStops} getPosition={() => characterState.position} />
      <ReadySignal />
    </>
  )
}
