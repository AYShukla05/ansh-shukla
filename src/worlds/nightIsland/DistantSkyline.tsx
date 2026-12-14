import { useMemo } from 'react'

const SKYLINE_COUNT = 26
// This previously sat at radius 23-31 from the world's origin, reasoning
// only about the fog's own falloff (17-29 from the *camera*) and missing
// that the camera itself can end up much farther from the origin than the
// car ever does — chase distance (5) times max zoom-out (2.2) trailing
// behind a car already out at the drivable edge adds up to a real margin
// past that edge. At skyline radius 23, the camera could end up almost on
// top of these boxes: unfogged, flat-faced, and looming — exactly the
// "wall enclosing the scene" bug this was supposed to avoid. Pushed out
// so that even in the worst case the closest box is still a good way into
// the fog's falloff band, softened rather than crisp.
//
// Raised again from 48 to 54 alongside Car.tsx's ISLAND_RADIUS going from
// 19 to 22 (see that file's comment) — worst-case camera radius from the
// origin is ISLAND_RADIUS + CAM_DISTANCE*MAX_ZOOM (22 + 5*2.2 = 33), and
// the fog needs to fully engage (near-plane 17, see Sky.tsx) before
// reaching this radius: 54 - 33 = 21, comfortably past 17 with margin to
// spare — a bit more than the previous pairing (48/19) had, not just
// matching it.
const SKYLINE_RADIUS = 54
const SKYLINE_SPREAD = 12

// A stable pseudo-random sequence rather than Math.random() at render
// time — this only needs to look scattered once, not reshuffle on every
// re-render.
function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Flat, unlit silhouettes past the fog line — cheap depth cue that reads
 * as "the island sits in front of a real skyline," not a disc floating in
 * a void. Unlit on purpose: at this distance the fog dominates whatever
 * lighting would otherwise hit them anyway. */
export function DistantSkyline() {
  const towers = useMemo(
    () =>
      Array.from({ length: SKYLINE_COUNT }, (_, i) => {
        const angle = (i / SKYLINE_COUNT) * Math.PI * 2 + seeded(i) * 0.2
        const radius = SKYLINE_RADIUS + seeded(i + 50) * SKYLINE_SPREAD
        const height = 7 + seeded(i + 100) * 18
        // Slimmer than before, on top of standing much farther out — a
        // wide flat box reads as a wall even partially fogged, but a
        // slender spire reads as a silhouette at any distance.
        const width = 1 + seeded(i + 200) * 1.4
        return {
          position: [Math.sin(angle) * radius, height / 2, Math.cos(angle) * radius] as [
            number,
            number,
            number,
          ],
          height,
          width,
        }
      }),
    [],
  )

  return (
    <group>
      {towers.map((tower, i) => (
        <mesh key={i} position={tower.position}>
          <boxGeometry args={[tower.width, tower.height, tower.width]} />
          <meshBasicMaterial color="#1c2d4d" />
        </mesh>
      ))}
    </group>
  )
}
