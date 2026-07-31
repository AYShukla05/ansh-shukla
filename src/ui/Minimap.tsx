import { useEffect, useRef, useState } from 'react'
import { carState, SPAWN_YAW } from '../scene/carState'
import { buildings, type BuildingConfig } from '../scene/buildings/buildingLayout'
import { startAutopilot } from '../scene/autopilot'
import { ISLAND_RADIUS } from '../scene/Car'
import { useGameStore } from '../store/useGameStore'
import { isTouchDevice } from '../input/touchState'
import { sections } from '../content/sections'

const MAP_SIZE = 300
const MAP_RADIUS = 82
const SCALE = MAP_RADIUS / ISLAND_RADIUS
const CENTER = MAP_SIZE / 2
const LABEL_BOX_WIDTH = 66
const LABEL_BOX_HEIGHT = 14
// The hand-tuned label layout below doesn't use a full 300x300 square —
// there's real unused margin above and below the content. Cropping the
// viewBox to the actual bounds (rather than a generic square built to fit
// the widest case) removes that dead space instead of just padding the
// panel out to a round number.
const VIEW_Y_MIN = 60
const VIEW_HEIGHT = 180

// World +z is "forward" at world-yaw 0, but the car doesn't spawn facing
// exactly world-yaw 0 (see carState.ts) — rotating by SPAWN_YAW here makes
// the direction the car actually starts facing read as "up" on the map,
// instead of a map where the spawn marker is already tilted before the
// player has done anything. Screen y also grows downward, so z is flipped.
const cosSpawn = Math.cos(SPAWN_YAW)
const sinSpawn = Math.sin(SPAWN_YAW)

function worldToMap(x: number, z: number) {
  const rx = x * cosSpawn - z * sinSpawn
  const rz = x * sinSpawn + z * cosSpawn
  // The chase camera treats world +x as screen-left (see CameraRig's
  // lookAt-derived right vector), not screen-right — so plotting rx
  // directly onto +screenX mirrored the map left/right relative to what
  // the player actually sees while driving. Negating it here is what
  // makes "steer left" and "move toward the left side of the minimap"
  // agree instead of fighting each other.
  return { x: CENTER - rx * SCALE, y: CENTER - rz * SCALE }
}

// Short label text only — position used to be a hand-tuned per-id table
// too, but that broke the moment a 6th building (Garage) showed up with no
// entry in it, and would have needed re-tuning anyway: SPAWN_YAW rotating
// this map's whole orientation to match wherever the car now actually
// starts facing (see carState.ts) moves every building's screen position
// regardless of any of this. Computed below instead, from each building's
// own rotated bearing, so it stays correct for however many buildings exist
// or however SPAWN_YAW is set.
const SHORT_LABELS: Record<string, string> = {
  about: 'About',
  skills: 'Skills',
  project: 'Projects',
  experience: 'Experience',
  contact: 'Contact',
  garage: 'Garage',
}

// Each label radiates outward from its own dot, in the direction that dot
// actually lands on screen post-rotation — not a fixed per-id offset.
const LABEL_RADIUS = 16

function labelLayoutFor(b: BuildingConfig): { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' } {
  const p = worldToMap(b.position[0], b.position[2])
  const ux = p.x - CENTER
  const uy = p.y - CENTER
  const len = Math.hypot(ux, uy) || 1
  const dx = (ux / len) * LABEL_RADIUS
  const dy = (uy / len) * LABEL_RADIUS
  const anchor: 'start' | 'middle' | 'end' = dx > 4 ? 'start' : dx < -4 ? 'end' : 'middle'
  return { dx, dy, anchor }
}

// A first pass tried to keep the minimap on touch by dropping its text
// labels and cropping tight to a small "radar" — but without labels the
// only thing left to identify a building was color, and the island is
// small enough to just drive around and read the in-world signposts
// instead of consulting a map at all. Touch drops the whole minimap now
// (including its own rAF loop below, not just its render output) rather
// than ship a map that no longer actually identifies anything.
export function Minimap() {
  const carMarkerRef = useRef<SVGGElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const nearBuilding = buildings.find((b) => b.id === nearBuildingId)
  const [touch, setTouch] = useState(false)

  useEffect(() => {
    setTouch(isTouchDevice())
  }, [])

  function handleBuildingClick(id: string) {
    // Blocked mid-panel or mid-intro (controlsEnabled false either way) —
    // the car wouldn't actually move, so starting a "trip" that silently
    // never departs would just be confusing rather than clicking through
    // to whatever's open.
    if (!useGameStore.getState().controlsEnabled) return
    startAutopilot(id)
  }

  useEffect(() => {
    if (touch) return
    let raf: number
    function tick() {
      if (carMarkerRef.current) {
        const p = worldToMap(carState.position.x, carState.position.z)
        // Negated to match worldToMap's mirrored x-axis above — otherwise
        // the marker's nose would swing the opposite way from the actual
        // direction the car (and its position) moves on this map.
        const angleDeg = (-(carState.yaw - SPAWN_YAW) * 180) / Math.PI
        carMarkerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angleDeg})`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [touch])

  if (touch) return null

  return (
    <div className="minimap">
      {/* This is a fixed 2D overlay, so unlike the in-world name label it
          stays legible no matter how close the camera gets or how tall the
          building is — the one place the current building's full name is
          guaranteed visible. Only rendered when it has something to say —
          reserving the space at all times left a permanent blank strip
          across the top of the panel for the (usual) case of not standing
          next to anything. */}
      {nearBuilding && (
        <div className="minimap-current" style={{ color: nearBuilding.color }}>
          {nearBuilding.label}
        </div>
      )}

      <svg width={MAP_SIZE} height={VIEW_HEIGHT} viewBox={`0 ${VIEW_Y_MIN} ${MAP_SIZE} ${VIEW_HEIGHT}`}>
        <circle cx={CENTER} cy={CENTER} r={MAP_RADIUS} className="minimap-bounds" />
        <circle cx={CENTER} cy={CENTER} r={MAP_RADIUS * 0.8} className="minimap-road" />
        <circle cx={CENTER} cy={CENTER} r={3} className="minimap-plaza" />

        {buildings.map((b) => {
          const p = worldToMap(b.position[0], b.position[2])
          const layout = labelLayoutFor(b)
          const labelX = p.x + layout.dx
          const labelY = p.y + layout.dy
          const isVisited = visited.includes(b.id)
          const isNear = b.id === nearBuildingId

          const boxX =
            layout.anchor === 'start'
              ? labelX
              : layout.anchor === 'end'
                ? labelX - LABEL_BOX_WIDTH
                : labelX - LABEL_BOX_WIDTH / 2

          return (
            <g key={b.id}>
              <line
                x1={p.x}
                y1={p.y}
                x2={labelX}
                y2={labelY}
                stroke={b.color}
                strokeWidth={0.75}
                opacity={0.45}
              />

              {isNear && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={8}
                  fill="none"
                  stroke={b.color}
                  strokeWidth={1.5}
                  className="minimap-near-ring"
                />
              )}
              {/* Several buildings share a color, so "visited" can't rely on
                  a subtle fill-vs-outline difference of that same color —
                  it needs to read clearly on its own. */}
              {isVisited ? (
                <>
                  <circle cx={p.x} cy={p.y} r={6} fill={b.color} opacity={0.35} />
                  <circle cx={p.x} cy={p.y} r={4.5} fill={b.color} stroke="#eafcff" strokeWidth={1} />
                  <circle cx={p.x} cy={p.y} r={1.4} fill="#eafcff" />
                </>
              ) : (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={3.5}
                  fill="none"
                  stroke={b.color}
                  strokeWidth={1.25}
                  opacity={0.55}
                />
              )}

              {/* An invisible hit target over the (visually much smaller)
                  dot — clicking it sends the car there on its own, a
                  shortcut for "I know where I want to go" without making
                  driving there yourself feel mandatory. r=14 (28px), not a
                  full 44px touch minimum: labelLayoutFor's offsets above
                  are only LABEL_RADIUS (16px), so a 44px-radius hit circle
                  would start swallowing where each building's own label
                  begins — this is as large as it gets without also
                  resizing MAP_SIZE/LABEL_RADIUS to make room. Desktop/
                  mouse only anyway (see the touch check above), so a 28px
                  target aimed by a cursor is plenty. */}
              <circle
                cx={p.x}
                cy={p.y}
                r={14}
                fill="transparent"
                className="minimap-dot-hit"
                onClick={() => handleBuildingClick(b.id)}
              >
                <title>Drive to {b.label}</title>
              </circle>

              <foreignObject
                x={boxX}
                y={labelY - LABEL_BOX_HEIGHT / 2}
                width={LABEL_BOX_WIDTH}
                height={LABEL_BOX_HEIGHT}
              >
                <div
                  className={`minimap-label${isNear ? ' minimap-label-near' : ''}`}
                  style={{
                    color: b.color,
                    textAlign: layout.anchor === 'middle' ? 'center' : layout.anchor,
                  }}
                  onClick={() => handleBuildingClick(b.id)}
                >
                  {SHORT_LABELS[b.id] ?? b.label}
                  {isVisited && <span className="minimap-label-check">✓</span>}
                </div>
              </foreignObject>
            </g>
          )
        })}

        <g ref={carMarkerRef}>
          <polygon points="0,-6 4,5 -4,5" className="minimap-car" />
        </g>
      </svg>

      <div className="minimap-progress">
        {/* Sections, not buildings.length — the Garage isn't a content
            stop (see buildingLayout.ts), so it never enters visited and
            would otherwise cap this at 5/6 forever. */}
        {visited.length}/{sections.length} visited
      </div>
    </div>
  )
}
