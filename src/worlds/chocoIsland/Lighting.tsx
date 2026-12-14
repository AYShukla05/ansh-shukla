import { COAST_MAX_RADIUS } from './terrainHeight'
import { candy } from './materials/candyPalette'

const SHADOW_EXTENT = COAST_MAX_RADIUS * 0.85 + 70

/** One BRIGHT LATE-MORNING preset — a high warm-white key for a vivid,
 * wide-awake candy world (golden hour muddied the cool hues and read
 * "end of day"); a cool sky term on the hemisphere/ambient sets the overall
 * cast blue; a warm ground-bounce keeps it from going clinical; a dim cool
 * counter-fill and a cool sky back-rim shape the rounded forms. No day/night
 * cycle. All scene-level, so it reads identically in every camera mode. */
export function Lighting() {
  return (
    <>
      <hemisphereLight args={[candy.hemiSky, candy.groundBounce, 0.62]} />
      <ambientLight intensity={0.32} color={candy.hemiSky} />
      {/* high warm-white key — ~48° elevation for a bright midday feel with
          still-readable directional shadows */}
      <directionalLight
        position={[185, 205, -55]}
        intensity={2.25}
        color={candy.sunGold}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={10}
        shadow-camera-far={720}
        shadow-bias={-0.0003}
      />
      {/* cool fill from the opposite side keeps shadowed faces off flat black */}
      <directionalLight position={[-150, 96, -140]} intensity={0.4} color={candy.fill} />
      {/* cool sky back-rim: a blue edge on every rounded candy form, silhouettes
          lift cleanly off the sky */}
      <directionalLight position={[-70, 48, 205]} intensity={0.5} color={candy.skyRim} />
    </>
  )
}
