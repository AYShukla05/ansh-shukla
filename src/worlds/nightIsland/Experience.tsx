import { Environment, Grid, Lightformer } from '@react-three/drei'
import { Car } from './Car'
import { CameraRig } from './CameraRig'
import { EngineSound } from './EngineSound'
import { Building } from './buildings/Building'
import { ProximityManager } from '../../ui/shared/ProximityManager'
import { buildings } from './buildings/buildingLayout'
import { carState } from './carState'
import { RoadLoop } from './RoadLoop'
import { Plaza } from './Plaza'
import { Sky } from './Sky'
import { Ambience } from './Ambience'
import { Signpost } from './Signpost'
import { AchievementsPlaque } from './AchievementsPlaque'
import { CompletionBurst } from './CompletionBurst'
import { TireTrails } from './TireTrails'
import { AutoPilotController } from './AutoPilotController'
import { DistantSkyline } from './DistantSkyline'
import { ReadySignal } from './ReadySignal'

export function Experience({ isEco = false }: { isEco?: boolean }) {
  return (
    <>
      {/* Cool, low ambient so nothing goes pure black in shadow, plus a
          "moonlight" directional key light for the primary shadow-casting.
          On their own these two were nearly always front-lighting whatever
          face the camera happened to be looking at evenly — flat-shaded
          low-poly faces only read as *faceted* (distinct brightness per
          face) when there's a light angled enough to catch some faces and
          miss others, which is what the colored point lights below add. */}
      <ambientLight intensity={0.42} color="#3d5a99" />
      <directionalLight
        position={[6, 11, 4]}
        intensity={0.9}
        color="#cfe0ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />

      {/* Colored accent lights, positioned to rake across building faces
          from angles the key light doesn't reach, tying the lighting back
          to the palette already used for the road/accent stripes. */}
      <pointLight position={[6, 4, -6]} intensity={22} color="#3b82f6" distance={20} decay={2} />
      <pointLight position={[-7, 4, 5]} intensity={22} color="#8b7cf6" distance={20} decay={2} />
      <pointLight position={[0, 5, 8]} intensity={16} color="#f59e0b" distance={18} decay={2} />

      <Sky />
      <Ambience />
      <DistantSkyline />

      {/* A handful of colored panels baked into a small offscreen cubemap
          once, rather than a real-time planar reflection (MeshReflector-
          Material) — that needs an extra full-scene render every frame
          from a mirrored camera, and didn't produce any visible result in
          this project's test environment even at an exaggerated strength,
          for reasons that weren't worth chasing further given this is
          pure polish. A baked environment map is much cheaper (one-time
          render, not per-frame) and gives every low-roughness surface —
          the ground, the car body — a plausible colored sheen tying back
          to the scene's own palette, which is really what "premium wet
          asphalt" reads as at a glance anyway. */}
      <Environment resolution={isEco ? 64 : 128} environmentIntensity={0.5}>
        <Lightformer color="#3b82f6" intensity={3} position={[6, 5, -6]} scale={[8, 4, 1]} />
        <Lightformer color="#8b7cf6" intensity={3} position={[-7, 5, 5]} scale={[8, 4, 1]} />
        <Lightformer color="#22d3c8" intensity={2} position={[0, 6, 9]} scale={[10, 3, 1]} />
      </Environment>

      {/* Sized well past anything the camera can actually reach (see the
          note on DistantSkyline's radius for the math — chase distance
          times max zoom-out trailing a car already at the drivable edge
          adds up to a camera radius of ~24) so its own edge can never be
          the thing that turns up as a flat wall in the background. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial color="#1a2340" roughness={0.55} metalness={0.35} />
      </mesh>
      {/* Thin grid lines over the solid ground plane (kept as the shadow-
          receiving surface) instead of a flat, textureless disc — the
          faint sectioned pattern gives the ground a sense of scale and
          material instead of reading as a flat UI backdrop. Its own
          fadeDistance already hides the grid lines themselves well before
          the mesh's edge, but the edge is sized the same way as the
          ground plane above just so neither can ever be the visible one. */}
      <Grid
        position={[0, 0.015, 0]}
        args={[300, 300]}
        cellSize={1}
        cellThickness={0.3}
        cellColor="#2a3a6b"
        sectionSize={5}
        sectionThickness={0.7}
        sectionColor="#3f5fa8"
        fadeDistance={30}
        fadeStrength={1.4}
        followCamera={false}
        infiniteGrid={false}
      />

      <RoadLoop />
      <Plaza />
      <Signpost />
      <AchievementsPlaque />
      <CompletionBurst />
      <TireTrails />

      {buildings.map((b) => (
        <Building key={b.id} config={b} />
      ))}

      <Car />
      <CameraRig />
      <EngineSound />
      <AutoPilotController />
      <ProximityManager stops={buildings} getPosition={() => carState.position} />
      <ReadySignal />
    </>
  )
}
