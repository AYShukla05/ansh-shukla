import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import type { Group, Mesh, MeshStandardMaterial } from 'three'
import type { BuildingConfig } from './buildingLayout'
import { HoloIcosahedron } from './HoloIcosahedron'
import { GraffitiDecal } from '../decals/GraffitiDecal'
import {
  SPRAY_BLUE,
  SPRAY_CYAN,
  SPRAY_GOLD,
  SPRAY_GREEN,
  SPRAY_HIGHLIGHT,
  SPRAY_LIME,
  SPRAY_MAGENTA,
  SPRAY_MINT,
  SPRAY_ORANGE,
  SPRAY_PURPLE,
  SPRAY_SKY,
  SPRAY_TEAL,
  SPRAY_YELLOW,
} from '../decals/graffitiTexture'
import { useGameStore } from '../../../store/useGameStore'
import { DistanceFadeLabel } from '../DistanceFadeLabel'
import { carState } from '../carState'
import { isTouchDevice } from '../../../input/touchState'
import { GARAGE_BACK_Z, GARAGE_DEPTH, GARAGE_FRONT_Z, GARAGE_HALF_WIDTH, GARAGE_MID_Z, GARAGE_WALL_THICKNESS } from './garageGeometry'
import { garageShutterState, tickGarageShutter } from './garageShutter'

// Same two phrasings as the HUD's own control hint (ProximityPrompt.tsx /
// OnboardingHint.tsx) — the wall art is atmospheric reinforcement of that
// same instruction, not a second, independently-worded source of it.
// Module-level constants so identity stays stable across renders (see
// GraffitiDecal's `text` prop comment — a fresh array literal every render
// would rebuild the canvas texture every render too).
const DRIVE_LINES_KEYBOARD = ['WASD', 'TO DRIVE']
const DRIVE_LINES_TOUCH = ['DRAG', 'TO DRIVE']
const ENTER_LINES_KEYBOARD = ['PRESS E', 'TO ENTER']
const ENTER_LINES_TOUCH = ['TAP', 'TO ENTER']

// Chasing the true rooftop on tall buildings (the tower, the lighthouse)
// doesn't work: the chase camera looks down at the car, not up, so an
// elevated label projects off the top of the frame long before it's ever
// "far enough back" to be in view. Capping the height to roughly what
// already works for the shorter buildings keeps it reliably on-screen.
const LABEL_HEIGHT_CAP = 4.2

// Measured from the car, not the camera: the chase camera trails the car
// by a roughly constant ~5-6 unit offset that doesn't track any specific
// building, so parked anywhere near the plaza every building read as
// "about the same, fairly far" camera-distance regardless of which one
// was actually nearby.
//
// fadeEnd used to sit at 8 — inside a 13-unit-radius island that's barely
// past "just arrived," so the label was already fading out again almost
// as soon as it faded in, on top of the distanceFactor shrink that used
// to make it small in the first place. The actual goal (per direct
// feedback: identify the building whenever it's plausibly on screen, not
// only in a narrow "close enough" band) means this should stay fully
// opaque across nearly the whole island — 20 units is close to the
// farthest two points on it can be from each other, so this only fades at
// all once you're on roughly the opposite side from a building, i.e.
// genuinely too far for it to matter.
const LABEL_FADE_START = 12
const LABEL_FADE_END = 20

function BuildingNameLabel({ config }: { config: BuildingConfig }) {
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  // The "ENTER" prompt already shows the name once you're this close.
  if (nearBuildingId === config.id) return null

  const labelHeight = Math.min(config.height + 1.7, LABEL_HEIGHT_CAP)

  return (
    <DistanceFadeLabel
      position={[0, labelHeight, 0]}
      // No distanceFactor: that's what made this shrink with distance like
      // a real object (drei's Html perspective-scale). On a phone screen
      // that meant it was often too small to actually read well before it
      // was close enough to matter — dropping it keeps the label a fixed,
      // legible on-screen size regardless of how far or close the camera
      // is, so it identifies the building the moment it's visible at all
      // rather than only once you're right on top of it.
      fadeStart={LABEL_FADE_START}
      fadeEnd={LABEL_FADE_END}
      measureFromCar
      className="building-label"
      style={{ borderColor: config.color }}
    >
      {config.label}
    </DistanceFadeLabel>
  )
}

function RotatingBeacon({
  color,
  speed = 0.8,
  phase = 0,
}: {
  color: string
  speed?: number
  phase?: number
}) {
  const ref = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = phase + clock.elapsedTime * speed
  })

  return (
    <group ref={ref}>
      <mesh position={[1, 0, 0]}>
        <boxGeometry args={[2, 0.05, 0.05]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.5}
          transparent
          opacity={0.7}
        />
      </mesh>
    </group>
  )
}

function WindowStrip({
  y,
  color,
  z = 1.51,
  width = 2,
}: {
  y: number
  color: string
  z?: number
  width?: number
}) {
  return (
    <mesh position={[0, y, z]}>
      <boxGeometry args={[width, 0.22, 0.02]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.8}
        metalness={0.4}
        roughness={0.3}
      />
    </mesh>
  )
}

// A dark brown reads as "a different, roof-like material" up close, but
// at the low ambient light this scene runs at, and further muted by fog
// at any real distance, its luminance was low enough to nearly disappear
// against the night sky — the body's much brighter color stayed visible
// under the same conditions while the roof silently lost all contrast.
// Lightened while keeping the same warm, distinctly-not-wall hue.
const ROOF_COLOR = '#9c6234'

const SMOKE_COUNT = 4
const SMOKE_RISE = 1.3
const SMOKE_CYCLE = 4.5

// A handful of reused puffs cycling through the same rise-and-fade rather
// than a real particle system — cheap, and this is the kind of detail
// meant to reward someone idling nearby, not carry the scene.
function ChimneySmoke({ position }: { position: [number, number, number] }) {
  const puffRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const mesh = puffRefs.current[i]
      if (!mesh) continue
      const phase = ((clock.elapsedTime + (i * SMOKE_CYCLE) / SMOKE_COUNT) % SMOKE_CYCLE) / SMOKE_CYCLE
      mesh.position.y = phase * SMOKE_RISE
      mesh.position.x = Math.sin(phase * Math.PI * 2.5 + i * 1.7) * 0.12
      mesh.scale.setScalar(0.12 + phase * 0.3)
      const material = mesh.material as MeshStandardMaterial
      material.opacity = phase < 0.15 ? (phase / 0.15) * 0.32 : (1 - phase) * 0.38
    }
  })

  return (
    <group position={position}>
      {Array.from({ length: SMOKE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[1, 6, 6]} />
          <meshStandardMaterial color="#c7cde0" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

// A pyramid roof in the *same* color as the walls reads as one continuous
// tilted blob, not "a roof sitting on a house" — real roofs are a
// different material from the walls beneath them. A contrasting roof
// color plus a chimney are what actually make this silhouette parse as a
// house from any angle, not just the one facing the door.
//
// Dominant-contrast colors per building (here and in every other building
// function below), pulled from the same buildingLayout.ts config.color
// every other part of this file already reads from — never a separately
// hardcoded theme value (see graffitiTexture.ts's SPRAY_YELLOW block for
// the rule). About's amber is already warm/bright on its own, so unlike the
// cool-toned buildings (Garage/Skills/Experience, which pair with warm
// yellow/orange/lime) it pairs with a genuinely contrasting cool/bright
// tone instead of defaulting to yellow-on-everything.
function HouseBuilding({ config }: { config: BuildingConfig }) {
  const frontColors = useMemo(() => [SPRAY_SKY, config.color, SPRAY_CYAN, SPRAY_HIGHLIGHT], [config.color])
  const leftColors = useMemo(() => [SPRAY_PURPLE, config.color, SPRAY_SKY, SPRAY_HIGHLIGHT], [config.color])
  const backColors = useMemo(() => [SPRAY_CYAN, config.color, SPRAY_PURPLE, SPRAY_HIGHLIGHT], [config.color])
  const rightColors = useMemo(() => [SPRAY_MINT, config.color, SPRAY_PURPLE, SPRAY_HIGHLIGHT], [config.color])

  return (
    <>
      <mesh position={[0, config.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3, config.height, 3]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={config.height * 0.7} color={config.color} />
      {/* Front-wall graffiti — a single-subject stencil piece (see
          graffitiTexture.ts's drawIconTag), not another copy of the
          Garage's own "ANSH" signature tag, so the island doesn't read as
          one tag pasted on every building. Sized to the wall's own bounds
          and offset just enough in front of it (z=1.505) to sit ahead of
          the box's own 1.5 face while staying behind the door/window strip
          (both z=1.51) so those keep reading as solid objects mounted on
          the painted wall rather than floating in front of a blank one. */}
      <GraffitiDecal
        kind="icon"
        variant="bird"
        colors={frontColors}
        seed={61}
        size={512}
        position={[0, config.height * 0.52, 1.505]}
        rotation={[0, 0, 0]}
        width={2.7}
        height={config.height * 0.85}
      />
      {/* Every wall gets its own (different) piece — left, back, and right,
          none repeating a variant the others (or any other building) use. */}
      <GraffitiDecal
        kind="icon"
        variant="moon"
        colors={leftColors}
        seed={161}
        size={512}
        position={[-1.505, config.height * 0.5, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={2.7}
        height={config.height * 0.8}
      />
      <GraffitiDecal
        kind="icon"
        variant="heart"
        colors={backColors}
        seed={261}
        size={512}
        position={[0, config.height * 0.5, -1.505]}
        rotation={[0, Math.PI, 0]}
        width={2.7}
        height={config.height * 0.8}
      />
      <GraffitiDecal
        kind="icon"
        variant="sun"
        colors={rightColors}
        seed={461}
        size={512}
        position={[1.505, config.height * 0.5, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={2.7}
        height={config.height * 0.8}
      />
      <mesh position={[0, 0.55, 1.51]}>
        <boxGeometry args={[0.7, 1.1, 0.03]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      {/* A 4-sided cone's vertices land on the cardinal axes (0°, 90°...),
          while the box's corners are on the diagonals — left unrotated,
          the roof's face-centers (its widest points) lined up with the
          box's flat walls but its narrower face-midpoints landed over the
          box's corners, so the corners poked out past the roof instead of
          the roof overhanging evenly all the way round. Rotating 45° puts
          the roof's vertices over the box's corners instead, so it
          overhangs the walls uniformly like an actual roof. */}
      <mesh position={[0, config.height + 0.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.3, 0.9, 4]} />
        <meshStandardMaterial color={ROOF_COLOR} flatShading roughness={0.8} metalness={0.05} />
      </mesh>
      <mesh position={[0.7, config.height + 0.5, 0.4]} castShadow>
        <boxGeometry args={[0.32, 1.0, 0.32]} />
        <meshStandardMaterial color={ROOF_COLOR} flatShading roughness={0.8} metalness={0.05} />
      </mesh>
      <ChimneySmoke position={[0.7, config.height + 1.05, 0.4]} />
    </>
  )
}

// A geodesic dome roof instead of the house's pyramid — reads as
// "observatory," and gives the rotating icosahedron something to visibly
// sit inside instead of floating disconnected off to the side.
function WorkshopBuilding({ config }: { config: BuildingConfig }) {
  // The box body is 3x3, so its corners sit 2.12 units out from center
  // (half the diagonal) — a dome radius of 2.0 was actually *smaller*
  // than that, so the box's own corners poked out past the dome's edge
  // instead of the dome covering the whole footprint. 2.3 matches the
  // margin the house's roof already uses over the same 3x3 box.
  const domeRadius = 2.3
  const frontColors = useMemo(() => [SPRAY_ORANGE, config.color, SPRAY_YELLOW, SPRAY_HIGHLIGHT], [config.color])
  const rightColors = useMemo(() => [SPRAY_YELLOW, config.color, SPRAY_GOLD, SPRAY_HIGHLIGHT], [config.color])
  const backColors = useMemo(() => [SPRAY_GOLD, config.color, SPRAY_ORANGE, SPRAY_HIGHLIGHT], [config.color])
  const leftColors = useMemo(() => [SPRAY_LIME, config.color, SPRAY_YELLOW, SPRAY_HIGHLIGHT], [config.color])

  return (
    <>
      <mesh position={[0, config.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[3, config.height, 3]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={config.height * 0.55} color={config.color} />
      {/* Front-wall graffiti — see HouseBuilding's own comment for the
          icon/z-offset/coverage reasoning; teal is a cool base like the
          Garage's violet, so orange leads here instead of yellow purely for
          variety across buildings (both are valid warm contrasts per
          graffitiTexture.ts). */}
      <GraffitiDecal
        kind="icon"
        variant="bolt"
        colors={frontColors}
        seed={62}
        size={512}
        position={[0, config.height * 0.5, 1.505]}
        rotation={[0, 0, 0]}
        width={2.7}
        height={config.height * 0.85}
      />
      {/* Right, back, and left walls, each their own piece. */}
      <GraffitiDecal
        kind="icon"
        variant="paw"
        colors={rightColors}
        seed={162}
        size={512}
        position={[1.505, config.height * 0.48, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={2.7}
        height={config.height * 0.8}
      />
      <GraffitiDecal
        kind="icon"
        variant="diamond"
        colors={backColors}
        seed={262}
        size={512}
        position={[0, config.height * 0.5, -1.505]}
        rotation={[0, Math.PI, 0]}
        width={2.7}
        height={config.height * 0.8}
      />
      <GraffitiDecal
        kind="icon"
        variant="cloud"
        colors={leftColors}
        seed={462}
        size={512}
        position={[-1.505, config.height * 0.48, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={2.7}
        height={config.height * 0.8}
      />

      {/* Dome ring the glass shell sits in, so the transition from box to
          dome doesn't look like the roof is just floating on top */}
      <mesh position={[0, config.height + 0.05, 0]}>
        <cylinderGeometry args={[domeRadius, domeRadius, 0.15, 10]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, config.height + 0.1, 0]} castShadow>
        <sphereGeometry args={[domeRadius, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={0.3}
          transparent
          opacity={0.4}
          flatShading
        />
      </mesh>

      <HoloIcosahedron
        position={[0, config.height + 0.1 + domeRadius * 0.45, 0]}
        color={config.color}
      />
    </>
  )
}

// An open market stall — flat canopy on corner posts with a signboard
// hanging underneath — instead of a solid slab, so the single project
// building doesn't read as just a smaller, unrelated version of the
// others.
function Pavilion({ config }: { config: BuildingConfig }) {
  const postHeight = config.height
  const postOffset = 0.48
  const backColors = useMemo(() => [SPRAY_TEAL, config.color, SPRAY_MINT, SPRAY_HIGHLIGHT], [config.color])
  const leftColors = useMemo(() => [SPRAY_MINT, config.color, SPRAY_TEAL, SPRAY_HIGHLIGHT], [config.color])
  const rightColors = useMemo(() => [SPRAY_GREEN, config.color, SPRAY_MINT, SPRAY_HIGHLIGHT], [config.color])
  const frontColors = useMemo(() => [SPRAY_CYAN, config.color, SPRAY_TEAL, SPRAY_HIGHLIGHT], [config.color])

  const postPositions: [number, number][] = [
    [postOffset, postOffset],
    [postOffset, -postOffset],
    [-postOffset, postOffset],
    [-postOffset, -postOffset],
  ]

  return (
    <>
      {/* Pavilion is an open stall — no solid wall for graffiti the way the
          other 4 buildings have, so small backing boards go on the sides
          opposite/beside the hanging signboard (which otherwise sits
          directly in front of, and would occlude, anything painted on the
          front face). Rose is already a warm/bright tone, so teal (its
          wheel-opposite) leads instead of yellow/orange. */}
      <mesh position={[0, postHeight * 0.42, -0.55]} castShadow receiveShadow>
        <boxGeometry args={[0.92, postHeight * 0.8, 0.05]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <GraffitiDecal
        kind="icon"
        variant="flower"
        colors={backColors}
        seed={63}
        size={512}
        position={[0, postHeight * 0.42, -0.58]}
        rotation={[0, Math.PI, 0]}
        width={0.82}
        height={postHeight * 0.74}
      />
      {/* Second and third, smaller boards on the left/right sides — each a
          different piece from the back panel above and from each other. */}
      <mesh position={[-0.55, postHeight * 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.05, postHeight * 0.72, 0.85]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <GraffitiDecal
        kind="icon"
        variant="wave"
        colors={leftColors}
        seed={163}
        size={512}
        position={[-0.58, postHeight * 0.4, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={0.75}
        height={postHeight * 0.66}
      />
      <mesh position={[0.55, postHeight * 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.05, postHeight * 0.72, 0.85]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <GraffitiDecal
        kind="icon"
        variant="skull"
        colors={rightColors}
        seed={363}
        size={512}
        position={[0.58, postHeight * 0.4, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={0.75}
        height={postHeight * 0.66}
      />
      {/* Fourth board, mirroring the back one — sits just behind the
          hanging signboard (which floats further out at z=0.72-0.76), the
          same "object mounted in front of painted wall" layering the other
          buildings' doors/window strips already use. */}
      <mesh position={[0, postHeight * 0.42, 0.55]} castShadow receiveShadow>
        <boxGeometry args={[0.92, postHeight * 0.8, 0.05]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <GraffitiDecal
        kind="icon"
        variant="shell"
        colors={frontColors}
        seed={563}
        size={512}
        position={[0, postHeight * 0.42, 0.58]}
        rotation={[0, 0, 0]}
        width={0.82}
        height={postHeight * 0.74}
      />

      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 0.24, 1.4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {postPositions.map(([px, pz]) => (
        <mesh key={`${px}-${pz}`} position={[px, postHeight / 2, pz]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, postHeight, 6]} />
          <meshStandardMaterial color="#3b4664" flatShading roughness={0.55} metalness={0.25} />
        </mesh>
      ))}

      {/* Flat canopy roof — kept small (this building sits unusually close
          to the spawn camera's default trailing arc, and a wider canopy,
          or a peaked cap on top of it, clipped straight through the camera
          there) */}
      <mesh position={[0, postHeight + 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.18, 1.6]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {/* Signboard hanging under the canopy's front edge */}
      <mesh position={[0, postHeight * 0.62, 0.72]} castShadow>
        <boxGeometry args={[1.0, 0.4, 0.06]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      <mesh position={[0, postHeight * 0.62, 0.76]}>
        <boxGeometry args={[0.84, 0.28, 0.02]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={1.6}
        />
      </mesh>
    </>
  )
}

// Two distinct lit tiers rather than one uniform shaft — Experience now
// carries two full roles' worth of timeline detail (previously split
// across two separate project pavilions), so the tower reads as "two
// chapters stacked" rather than a single undifferentiated block.
function Tower({ config }: { config: BuildingConfig }) {
  const tier1Height = config.height * 0.52
  const tier2Height = config.height * 0.48
  const beltY = tier1Height
  const frontColors = useMemo(() => [SPRAY_LIME, config.color, SPRAY_CYAN, SPRAY_HIGHLIGHT], [config.color])
  const tier1SideColors = useMemo(() => [SPRAY_CYAN, config.color, SPRAY_LIME, SPRAY_HIGHLIGHT], [config.color])
  const tier1BackColors = useMemo(() => [SPRAY_MINT, config.color, SPRAY_CYAN, SPRAY_HIGHLIGHT], [config.color])
  const tier1Side2Colors = useMemo(() => [SPRAY_GOLD, config.color, SPRAY_LIME, SPRAY_HIGHLIGHT], [config.color])
  const upperColors = useMemo(() => [SPRAY_GOLD, config.color, SPRAY_LIME, SPRAY_HIGHLIGHT], [config.color])
  const tier2BackColors = useMemo(() => [SPRAY_ORANGE, config.color, SPRAY_GOLD, SPRAY_HIGHLIGHT], [config.color])
  const tier2Side1Colors = useMemo(() => [SPRAY_CYAN, config.color, SPRAY_ORANGE, SPRAY_HIGHLIGHT], [config.color])
  const tier2Side2Colors = useMemo(() => [SPRAY_LIME, config.color, SPRAY_GOLD, SPRAY_HIGHLIGHT], [config.color])

  return (
    <>
      {/* Lower tier */}
      <mesh position={[0, tier1Height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.8, tier1Height, 2.8]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={tier1Height * 0.32} color={config.color} z={1.41} />
      <WindowStrip y={tier1Height * 0.68} color={config.color} z={1.41} />
      {/* Lower-tier front graffiti — see HouseBuilding's comment for the
          icon/z-offset reasoning (here matched to this tier's own 1.4
          face); lime leads against Experience's blue base so the tower
          doesn't just repeat the Garage/Skills yellow-orange pairing a
          third time. */}
      <GraffitiDecal
        kind="icon"
        variant="crown"
        colors={frontColors}
        seed={64}
        size={512}
        position={[0, tier1Height * 0.5, 1.405]}
        rotation={[0, 0, 0]}
        width={2.5}
        height={tier1Height * 0.8}
      />
      {/* Lower tier's other 3 walls, each their own piece. */}
      <GraffitiDecal
        kind="icon"
        variant="star"
        colors={tier1SideColors}
        seed={164}
        size={512}
        position={[1.405, tier1Height * 0.48, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={2.5}
        height={tier1Height * 0.75}
      />
      <GraffitiDecal
        kind="icon"
        variant="rocket"
        colors={tier1BackColors}
        seed={464}
        size={512}
        position={[0, tier1Height * 0.48, -1.405]}
        rotation={[0, Math.PI, 0]}
        width={2.5}
        height={tier1Height * 0.75}
      />
      <GraffitiDecal
        kind="icon"
        variant="anchor"
        colors={tier1Side2Colors}
        seed={564}
        size={512}
        position={[-1.405, tier1Height * 0.48, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={2.5}
        height={tier1Height * 0.75}
      />

      {/* Belt marking the division between the two tiers */}
      <mesh position={[0, beltY, 0]} castShadow>
        <boxGeometry args={[3.0, 0.15, 3.0]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={1}
          flatShading
        />
      </mesh>

      {/* Upper tier, slightly narrower */}
      <mesh position={[0, beltY + tier2Height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, tier2Height, 2.4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <WindowStrip y={beltY + tier2Height * 0.35} color={config.color} z={1.21} width={1.7} />
      <WindowStrip y={beltY + tier2Height * 0.72} color={config.color} z={1.21} width={1.7} />
      {/* Upper-tier front graffiti — a third piece, on the narrower tier's
          own 1.2 face. */}
      <GraffitiDecal
        kind="icon"
        variant="musicNote"
        colors={upperColors}
        seed={364}
        size={512}
        position={[0, beltY + tier2Height * 0.5, 1.205]}
        rotation={[0, 0, 0]}
        width={2.1}
        height={tier2Height * 0.8}
      />
      {/* Upper tier's other 3 walls, each their own piece. */}
      <GraffitiDecal
        kind="icon"
        variant="ghost"
        colors={tier2BackColors}
        seed={664}
        size={512}
        position={[0, beltY + tier2Height * 0.48, -1.205]}
        rotation={[0, Math.PI, 0]}
        width={2.1}
        height={tier2Height * 0.75}
      />
      <GraffitiDecal
        kind="icon"
        variant="planet"
        colors={tier2Side1Colors}
        seed={764}
        size={512}
        position={[1.205, beltY + tier2Height * 0.48, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={2.1}
        height={tier2Height * 0.75}
      />
      <GraffitiDecal
        kind="icon"
        variant="speechBubble"
        colors={tier2Side2Colors}
        seed={864}
        size={512}
        position={[-1.205, beltY + tier2Height * 0.48, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={2.1}
        height={tier2Height * 0.75}
      />

      <mesh position={[0, config.height + 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.6, 6]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, config.height + 0.65, 0]}>
        <sphereGeometry args={[0.18, 8, 8]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={2}
        />
      </mesh>
      <group position={[0, config.height + 0.65, 0]}>
        <RotatingBeacon color={config.color} speed={0.8} phase={0} />
      </group>
    </>
  )
}

// The cylindrical "lantern room" used the same primitive (cylinder) as the
// tapering shaft beneath it, so from most angles the whole thing read as
// one continuous leaning obelisk with no distinct feature at the top. A
// boxy glass room breaks that continuity and is unambiguously "the light."
function Lighthouse({ config }: { config: BuildingConfig }) {
  const shaftHeight = config.height * 0.82
  const lanternY = shaftHeight + 0.3
  const frontColors = useMemo(() => [SPRAY_GREEN, config.color, SPRAY_CYAN, SPRAY_HIGHLIGHT], [config.color])
  const rightColors = useMemo(() => [SPRAY_CYAN, config.color, SPRAY_GREEN, SPRAY_HIGHLIGHT], [config.color])
  const backColors = useMemo(() => [SPRAY_GOLD, config.color, SPRAY_MINT, SPRAY_HIGHLIGHT], [config.color])
  const leftColors = useMemo(() => [SPRAY_SKY, config.color, SPRAY_CYAN, SPRAY_HIGHLIGHT], [config.color])
  // The shaft is a true taper (0.85 top / 1.4 base radius, see the
  // cylinderGeometry below), so a flat plane decal visibly floated off the
  // curve — gaps at the edges instead of reading as paint on the surface.
  // GraffitiDecal's `curve` prop bends the decal into a partial cylinder
  // instead, matching the shaft's own local radius at the top/bottom of
  // whatever height band the decal spans (radius(y) interpolates the same
  // 0.85/1.4 the shaft mesh uses). All 4 pieces here share one band
  // (y: 0.04-0.44 of shaftHeight) so they use the same radiusTop/Bottom;
  // `rotation`'s Y becomes the arc's center angle around the shaft's axis
  // (0 = plaza-facing, matching the flat decals' own theta=0 convention).
  // 4 evenly-spaced quarter-turns (0/90/180/270°) wrap the whole shaft
  // instead of leaving one big unpainted gap — each arc is sized to ~75°
  // wide (see GraffitiDecal's thetaLength math), leaving a small ~15° seam
  // between pieces rather than overlapping.
  const bandRadiusBottom = 1.4 - 0.55 * 0.04
  const bandRadiusTop = 1.4 - 0.55 * 0.44

  return (
    <>
      <mesh position={[0, shaftHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 1.4, shaftHeight, 10]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      {/* Placed low, near the base, where the taper is at its widest —
          keeps the arc's own vertical curvature gentle over this band.
          Green leads against the lighthouse's red, its strongest available
          complement. */}
      <GraffitiDecal
        kind="icon"
        variant="fish"
        colors={frontColors}
        seed={65}
        size={512}
        position={[0, shaftHeight * 0.24, 0]}
        rotation={[0, 0, 0]}
        width={1.6}
        height={shaftHeight * 0.4}
        curve={{ radiusTop: bandRadiusTop, radiusBottom: bandRadiusBottom }}
      />
      <GraffitiDecal
        kind="icon"
        variant="camera"
        colors={rightColors}
        seed={165}
        size={512}
        position={[0, shaftHeight * 0.24, 0]}
        rotation={[0, Math.PI / 2, 0]}
        width={1.6}
        height={shaftHeight * 0.4}
        curve={{ radiusTop: bandRadiusTop, radiusBottom: bandRadiusBottom }}
      />
      <GraffitiDecal
        kind="icon"
        variant="peace"
        colors={backColors}
        seed={365}
        size={512}
        position={[0, shaftHeight * 0.24, 0]}
        rotation={[0, Math.PI, 0]}
        width={1.6}
        height={shaftHeight * 0.4}
        curve={{ radiusTop: bandRadiusTop, radiusBottom: bandRadiusBottom }}
      />
      <GraffitiDecal
        kind="icon"
        variant="cassette"
        colors={leftColors}
        seed={965}
        size={512}
        position={[0, shaftHeight * 0.24, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        width={1.6}
        height={shaftHeight * 0.4}
        curve={{ radiusTop: bandRadiusTop, radiusBottom: bandRadiusBottom }}
      />
      {/* Stripe bands, a lighthouse's most recognizable trait */}
      <mesh position={[0, shaftHeight * 0.35, 0]}>
        <cylinderGeometry args={[1.08, 1.14, shaftHeight * 0.16, 10]} />
        <meshStandardMaterial color="#eafcff" flatShading roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, shaftHeight * 0.68, 0]}>
        <cylinderGeometry args={[0.94, 1.0, shaftHeight * 0.16, 10]} />
        <meshStandardMaterial color="#eafcff" flatShading roughness={0.4} metalness={0.2} />
      </mesh>

      {/* Gallery deck the lantern room sits on */}
      <mesh position={[0, shaftHeight + 0.05, 0]} castShadow>
        <cylinderGeometry args={[1.0, 1.0, 0.1, 10]} />
        <meshStandardMaterial color="#3b4664" flatShading roughness={0.55} metalness={0.25} />
      </mesh>

      {/* Lantern room — boxy, distinct from the round shaft below it */}
      <mesh position={[0, lanternY, 0]} castShadow>
        <boxGeometry args={[1.3, 0.6, 1.3]} />
        <meshStandardMaterial
          color="#eafcff"
          emissive={config.color}
          emissiveIntensity={2.2}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh position={[0, lanternY, 0]}>
        <boxGeometry args={[1.34, 0.64, 1.34]} />
        <meshStandardMaterial color="#3b4664" wireframe />
      </mesh>

      <mesh position={[0, lanternY + 0.5, 0]} castShadow>
        <coneGeometry args={[1.0, 0.6, 4]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, lanternY + 0.95, 0]}>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={2.5} />
      </mesh>

      {/* The lamp room previously just sat there lit — a real lighthouse
          beacon sweeps. Reuses the tower's rotating beacon bar, sized to
          clear the lantern room's glass walls. Different speed and phase
          from the tower's beacon so the two don't turn in lockstep — two
          buildings visibly sharing one rotation read as a bug, not two
          independent ambient details. */}
      <group position={[0, lanternY, 0]}>
        <RotatingBeacon color="#eafcff" speed={1.35} phase={Math.PI * 0.6} />
      </group>
    </>
  )
}

// A fully enclosed box — three solid walls plus a shutter door (see
// GarageShutterDoor below) filling what used to be an open hub-facing end.
// It used to be an open-ended carport (two side walls, no back wall, open
// at both ends). The car spawns facing the back wall (see carState.ts's
// computeGarageSpawn) so the mural there is what the driver actually sees
// once the shutter opens, with the shutter itself behind them. The
// shutter stays pinned at the door node (same spot every other building's
// door sits on the ring road, not pushed toward the plaza — see
// garageGeometry.ts's GARAGE_FRONT_Z), so the chase camera — which needs
// room behind the car on that side — ends up resting just outside the
// building while the shutter's closed, rather than the garage being
// stretched out to fit the camera inside it. See garageGeometry.ts for
// the full reasoning.
// A paneled roller door filling the hub-facing opening — starts fully
// lowered (spanning floor to lintel) and rolls up into the lintel as
// garageShutterState.openness climbs to 1. Pinned at the TOP: the group
// sits at a fixed world height (just under the lintel) and scales its
// slats down toward that same local origin, so the door's top edge never
// moves and only the visible height shrinks — the same read as a real
// roller shutter retracting into its housing, rather than the whole door
// sliding upward through the roof. Owns the shutter animation tick itself
// (see garageShutter.ts's tickGarageShutter comment for why nothing else
// needs to call it) — Car.tsx only reads the resulting state.
const SHUTTER_SLAT_COUNT = 6

function GarageShutterDoor({ color, h }: { color: string; h: number }) {
  const groupRef = useRef<Group>(null)
  const doorWidth = GARAGE_HALF_WIDTH * 2 - 0.14
  const slatHeight = h / SHUTTER_SLAT_COUNT

  useFrame((_, delta) => {
    tickGarageShutter(delta)
    const group = groupRef.current
    if (!group) return
    group.scale.y = Math.max(1 - garageShutterState.openness, 0.001)
  })

  return (
    <group ref={groupRef} position={[0, h - 0.02, GARAGE_FRONT_Z]}>
      {Array.from({ length: SHUTTER_SLAT_COUNT }, (_, i) => (
        <mesh key={i} position={[0, -slatHeight / 2 - i * slatHeight, 0]} castShadow receiveShadow>
          <boxGeometry args={[doorWidth, slatHeight * 0.86, 0.1]} />
          <meshStandardMaterial color="#161a26" flatShading roughness={0.55} metalness={0.35} />
        </mesh>
      ))}
      {/* Leading-edge trim in the building's own color, echoing the lintel
          it rolls up into. */}
      <mesh position={[0, -h + 0.05, 0.03]}>
        <boxGeometry args={[doorWidth, 0.08, 0.04]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} flatShading />
      </mesh>
    </group>
  )
}

function GarageBuilding({ config }: { config: BuildingConfig }) {
  const h = config.height

  // Same detection ProximityPrompt/OnboardingHint already use for the HUD's
  // own control hint — starts false and flips after mount (see
  // isTouchDevice's callers elsewhere) rather than reading it straight in
  // render, so this matches their behavior instead of introducing a second,
  // differently-timed way of answering the same question.
  const [touch, setTouch] = useState(false)
  useEffect(() => {
    setTouch(isTouchDevice())
  }, [])
  const driveLines = touch ? DRIVE_LINES_TOUCH : DRIVE_LINES_KEYBOARD
  const enterLines = touch ? ENTER_LINES_TOUCH : ENTER_LINES_KEYBOARD

  // Centered on the wall's own geometric middle (not the doorway-adjacent
  // spot the single small tag used to sit at) — now that each side decal
  // spans ~90% of the full wall depth for coverage, centering on
  // GARAGE_MID_Z is what keeps it symmetric and inside the wall's actual
  // physical bounds; the old off-center position (biased toward the
  // doorway, for visibility from the chase camera resting just outside the
  // closed shutter) would run the now much-wider plane past GARAGE_FRONT_Z
  // and out past the doorway into open air.
  const SIDE_DECAL_Z = GARAGE_MID_Z

  // Dominant-contrast convention (see graffitiTexture.ts's SPRAY_YELLOW/
  // SPRAY_ORANGE block): `colors[0]` (primary) is the color that should
  // DOMINATE the paint — main lettering fill, major icon fills, the bulk of
  // the splatter/fill layer — and `colors[1]` (secondary) is the wall's own
  // base tone, painted in as the shadow/outline layer underneath rather than
  // the star of the piece. The Garage's own violet (config.color) is a cool
  // tone close to the scene's ambient purple backdrop, so yellow/orange
  // lead here (per direct feedback that treating warm tones as a minor
  // accent against a cool base read as washed out); config.color anchors
  // each piece as the shadow layer instead. `accent`/`highlight` stay
  // teal/blue/magenta/white for variety in the fill and gloss, same as
  // before. Memoized (not an inline literal) so GraffitiDecal's texture
  // memo, which depends on array identity, doesn't rebuild the canvas every
  // render.
  const driveTagColors = useMemo(() => [SPRAY_YELLOW, config.color, SPRAY_TEAL, SPRAY_HIGHLIGHT], [config.color])
  const enterTagColors = useMemo(() => [SPRAY_ORANGE, config.color, SPRAY_BLUE, SPRAY_HIGHLIGHT], [config.color])
  const muralColors = useMemo(() => [SPRAY_YELLOW, config.color, SPRAY_MAGENTA, SPRAY_HIGHLIGHT], [config.color])
  // The 3 interior walls above are the ones the driver actually sees once
  // inside — but approaching from the ring road before the shutter ever
  // opens, all that's visible is the building's own OUTER faces, which had
  // no art at all. Same dominant-contrast convention, just their outward-
  // facing sides. All 3 walls, including the back one: the Garage's depth
  // (GARAGE_DEPTH, ~7.7 — far deeper than any other building's footprint)
  // puts its back wall's exterior face at ~19.9 units from the island's
  // center, which used to sit just past ISLAND_RADIUS (then 19) — the one
  // spot on the island a car could never quite reach. Car.tsx's
  // ISLAND_RADIUS is now 22 specifically so this wall is reachable (see
  // that file's comment), so the back exterior gets its own piece too.
  const exteriorLeftColors = useMemo(() => [SPRAY_GOLD, config.color, SPRAY_ORANGE, SPRAY_HIGHLIGHT], [config.color])
  const exteriorRightColors = useMemo(() => [SPRAY_ORANGE, config.color, SPRAY_GOLD, SPRAY_HIGHLIGHT], [config.color])
  const exteriorBackColors = useMemo(() => [SPRAY_LIME, config.color, SPRAY_YELLOW, SPRAY_HIGHLIGHT], [config.color])

  return (
    <>
      {/* Interior floor glow spanning the whole footprint — the shared
          LandingPad ring (see Building() below) is centered on this
          building's own position, well short of where the car actually
          spawns under the front canopy. */}
      <mesh position={[0, 0.025, GARAGE_MID_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[GARAGE_HALF_WIDTH * 2 - 0.1, GARAGE_DEPTH - 0.1]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={0.35}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>

      {/* Side walls, spanning the full enclosed length */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * GARAGE_HALF_WIDTH, h / 2, GARAGE_MID_Z]} castShadow receiveShadow>
          <boxGeometry args={[GARAGE_WALL_THICKNESS, h, GARAGE_DEPTH]} />
          <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
        </mesh>
      ))}

      {/* Back wall — the third solid wall that closes the box off on the
          end away from the hub. The mural decal (below) goes here. */}
      <mesh position={[0, h / 2, GARAGE_BACK_Z]} castShadow receiveShadow>
        <boxGeometry args={[GARAGE_HALF_WIDTH * 2, h, GARAGE_WALL_THICKNESS]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {/* Roof, overhanging the walls on every side like the house/pavilion's
          own roofs do */}
      <mesh position={[0, h + 0.1, GARAGE_MID_Z]} castShadow receiveShadow>
        <boxGeometry args={[GARAGE_HALF_WIDTH * 2 + 0.6, 0.2, GARAGE_DEPTH + 0.6]} />
        <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
      </mesh>

      {/* Ceiling strip light down the centerline — a real garage's own
          interior light, and the thing that's still lit even in the corner
          of the frame once the car has driven a little past the doorway. */}
      <mesh position={[0, h - 0.06, GARAGE_MID_Z]}>
        <boxGeometry args={[0.14, 0.05, GARAGE_DEPTH * 0.65]} />
        <meshStandardMaterial color="#eafcff" emissive="#eafcff" emissiveIntensity={1.6} />
      </mesh>

      {/* Corner posts at both open ends, holding the roof up the same way
          Pavilion's four corner posts do */}
      {[GARAGE_BACK_Z, GARAGE_FRONT_Z].map((z) =>
        [-1, 1].map((side) => (
          <mesh key={`${z}-${side}`} position={[side * GARAGE_HALF_WIDTH, h / 2, z]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, h, 8]} />
            <meshStandardMaterial color={config.color} flatShading roughness={0.65} metalness={0.12} />
          </mesh>
        )),
      )}

      {/* Glowing lintel framing the hub-facing opening — the housing the
          shutter door (below) rolls up into once it opens. */}
      <mesh position={[0, h - 0.15, GARAGE_FRONT_Z]} castShadow>
        <boxGeometry args={[GARAGE_HALF_WIDTH * 2, 0.3, 0.15]} />
        <meshStandardMaterial color={config.color} emissive={config.color} emissiveIntensity={1.6} flatShading />
      </mesh>

      {/* The shutter door itself — closed on spawn, auto-lifts a beat later
          (see garageShutter.ts) with sound, then keeps reacting to the
          car's distance from the doorway afterward: it closes again once
          the car is parked deeper inside or has driven off, and reopens
          when the car comes back near the threshold. Car.tsx separately
          blocks the car from driving through it whenever it isn't fully
          open. */}
      <GarageShutterDoor color={config.color} h={h} />

      {/* Instructional wall art, in place of literal text (see
          decals/GraffitiDecal.tsx) — a full "WASD TO DRIVE"/"DRAG TO
          DRIVE" phrase tag on the left wall, a full "PRESS E TO ENTER"/
          "TAP TO ENTER" phrase tag on the right (device-aware, matching
          whichever phrasing the HUD's own control hint — ProximityPrompt/
          OnboardingHint — is showing), and the bigger "ANSH" burner on the
          wall opposite the doorway tying the two together into one
          composition. Each plane now spans most of its wall (not just a
          small centered pocket) and the generation functions themselves
          scatter a dense secondary layer of smaller tags/splatter/stencil
          marks across the rest of the canvas (see graffitiTexture.ts's
          scatterSecondaryFill), so all three read as one continuously
          "bombed" wall rather than a few isolated pieces on empty
          wall — while staying clear of the primary word/logo itself so
          the hierarchy (logo > phrase > fill texture) survives the added
          density. The functional HUD control hint is still the actual
          accessibility fallback — this is atmosphere on top of it. */}
      <GraffitiDecal
        kind="arrow"
        colors={driveTagColors}
        seed={11}
        text={driveLines}
        size={512}
        position={[-GARAGE_HALF_WIDTH + 0.09, h * 0.5, SIDE_DECAL_Z]}
        rotation={[0, Math.PI / 2, 0]}
        width={GARAGE_DEPTH * 0.9}
        height={h * 0.9}
      />
      <GraffitiDecal
        kind="portal"
        colors={enterTagColors}
        seed={27}
        text={enterLines}
        size={512}
        position={[GARAGE_HALF_WIDTH - 0.09, h * 0.5, SIDE_DECAL_Z]}
        rotation={[0, -Math.PI / 2, 0]}
        width={GARAGE_DEPTH * 0.9}
        height={h * 0.9}
      />
      {/* The floating GaragePortal panel (see ui/GaragePortal.tsx) is a
          fixed-position 2D overlay with its own opaque background, not a
          3D object anchored to this wall's UV space — it fully occludes
          whatever's behind it on open regardless of camera angle, so
          there's no wall-texture "footprint" to specifically carve out
          for it here the way the ANSH clear zone is carved out for the
          logo. Its own legibility comes from that opaque background, not
          from this texture staying sparse underneath it. */}
      <GraffitiDecal
        kind="mural"
        colors={muralColors}
        seed={43}
        size={512}
        position={[0, h * 0.52, GARAGE_BACK_Z + 0.09]}
        rotation={[0, 0, 0]}
        width={GARAGE_HALF_WIDTH * 2 * 0.9}
        height={h * 0.9}
      />

      {/* Exterior graffiti — all 3 solid walls' OUTWARD faces, seen by a
          car approaching on the ring road before the shutter ever opens.
          Each sits just outside its wall (mirroring the +0.09 inset the
          interior decals use inward) with a unique icon, distinct from
          every interior piece and every other building's. */}
      <GraffitiDecal
        kind="icon"
        variant="umbrella"
        colors={exteriorLeftColors}
        seed={1011}
        size={512}
        position={[-GARAGE_HALF_WIDTH - 0.09, h * 0.5, SIDE_DECAL_Z]}
        rotation={[0, -Math.PI / 2, 0]}
        width={GARAGE_DEPTH * 0.9}
        height={h * 0.9}
      />
      <GraffitiDecal
        kind="icon"
        variant="mushroom"
        colors={exteriorRightColors}
        seed={1027}
        size={512}
        position={[GARAGE_HALF_WIDTH + 0.09, h * 0.5, SIDE_DECAL_Z]}
        rotation={[0, Math.PI / 2, 0]}
        width={GARAGE_DEPTH * 0.9}
        height={h * 0.9}
      />
      <GraffitiDecal
        kind="icon"
        variant="palmTree"
        colors={exteriorBackColors}
        seed={1043}
        size={512}
        position={[0, h * 0.52, GARAGE_BACK_Z - 0.09]}
        rotation={[0, Math.PI, 0]}
        width={GARAGE_HALF_WIDTH * 2 * 0.9}
        height={h * 0.9}
      />
    </>
  )
}

// How close the car needs to be for a building's own lights to sit at
// full brightness, and how far out they've fully dimmed back down. Used
// to deliberately mirror the name label's fade range so the two read as
// one coordinated "it notices you" moment — now intentionally decoupled:
// the label's own range widened to prioritize staying legible from much
// farther away (see LABEL_FADE_START/END above), but the lights
// brightening only this close is still the right "you've actually arrived"
// signal on its own.
const GLOW_NEAR = 4
const GLOW_FAR = 9
const GLOW_DIM = 0.35
const GLOW_DAMP = 3

// Dims every emissive accent (window strips, belts, signboards, the
// lantern room, beacon bars) to a fraction of its usual brightness by
// default, then eases back up to full as the car approaches — walked via
// a plain scene traversal rather than plumbing a ref through every
// individual light-bearing mesh in every building variant above. Each
// material's own starting emissiveIntensity is read once and cached, so
// this works uniformly regardless of which kind of building it's on.
function useApproachGlow(position: [number, number, number]) {
  const groupRef = useRef<Group>(null)
  const initialized = useRef(false)
  const factor = useRef(GLOW_DIM)

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return

    if (!initialized.current) {
      group.traverse((obj) => {
        const mesh = obj as Mesh
        const material = mesh.material as MeshStandardMaterial | undefined
        if (material?.emissiveIntensity) {
          material.userData.baseEmissive = material.emissiveIntensity
        }
      })
      initialized.current = true
    }

    const dx = carState.position.x - position[0]
    const dz = carState.position.z - position[2]
    const dist = Math.hypot(dx, dz)
    const t = MathUtils.clamp((dist - GLOW_NEAR) / (GLOW_FAR - GLOW_NEAR), 0, 1)
    const target = MathUtils.lerp(1, GLOW_DIM, t)
    factor.current = MathUtils.damp(factor.current, target, GLOW_DAMP, delta)

    group.traverse((obj) => {
      const mesh = obj as Mesh
      const material = mesh.material as MeshStandardMaterial | undefined
      const base = material?.userData.baseEmissive
      if (material && base !== undefined) {
        material.emissiveIntensity = base * factor.current
      }
    })
  })

  return groupRef
}

// A thin glowing ring at each building's base, echoing the plaza's own
// pedestal ring — the same "landing pad" language repeated at every stop
// instead of just the center, so the ground itself ties the whole loop
// together rather than only the road surface.
function LandingPad({ color, radius }: { color: string; radius: number }) {
  const ref = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const material = ref.current?.material as MeshStandardMaterial | undefined
    if (material) {
      material.emissiveIntensity = 0.55 + Math.sin(clock.elapsedTime * 1.4) * 0.2
    }
  })

  return (
    <mesh ref={ref} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius, radius + 0.12, 32]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.55}
        transparent
        opacity={0.85}
        depthWrite={false}
      />
    </mesh>
  )
}

export function Building({ config }: { config: BuildingConfig }) {
  const [x, , z] = config.position
  const glowRef = useApproachGlow(config.position)
  // Every building's lit face (window strips, signboards, lantern rooms —
  // all authored on the local +Z side) used to sit at world-Z-forward
  // regardless of where the building actually stood on the ring, so
  // whichever ones didn't happen to face the road showed only their plain
  // back/side walls to a passing car. Facing local +Z toward the origin
  // instead means the lit side always faces the plaza/road, which is
  // where the car actually drives past from.
  const facing = Math.atan2(-x, -z)
  return (
    <group position={[x, 0, z]} rotation={[0, facing, 0]}>
      <LandingPad color={config.color} radius={config.collisionRadius + 0.4} />
      <group ref={glowRef}>
        {config.kind === 'house' && <HouseBuilding config={config} />}
        {config.kind === 'workshop' && <WorkshopBuilding config={config} />}
        {config.kind === 'pavilion' && <Pavilion config={config} />}
        {config.kind === 'tower' && <Tower config={config} />}
        {config.kind === 'lighthouse' && <Lighthouse config={config} />}
        {config.kind === 'garage' && <GarageBuilding config={config} />}
      </group>
      <BuildingNameLabel config={config} />
    </group>
  )
}
