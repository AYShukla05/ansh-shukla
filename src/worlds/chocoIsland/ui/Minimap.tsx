import { useEffect, useMemo, useRef, useState } from 'react'
import { characterState } from '../characterState'
import { districts, ambientLandmarks, dressingAnchors } from '../districtLayout'
import { MOUNTAIN_CENTER, ISLAND_RADIUS, SPAWN_YAW, SPAWN_POINT } from '../islandConfig'
import { islandOutline, HILLS } from '../terrainHeight'
import { riverCurve } from '../riverPath'
import { mainPathCurve } from '../pathNetwork'
import { bridges } from '../bridgeLayout'
import { useGameStore } from '../../../store/useGameStore'
import { isTouchDevice } from '../../../input/touchState'
import { sections } from '../../../content/sections'

// Choco Island's minimap — a hand-drawn candy STORYBOOK map rather than a
// schematic. It still draws THIS island from real data (the lobed coastline,
// the chocolate river, the auto-placed bridges, the walkable cookie-trail
// loop, the Source Mountain and every landmark) plus visited progress, but
// dressed as a treasure map: sugar-sand shore, icing coastline, a peppermint
// compass rose, a ribbon cartouche and a little candy glyph for each stop.
// Read-only (no click-to-travel — this world has no autopilot).

const MAP_SIZE = 300
const MAP_RADIUS = 96
const SCALE = MAP_RADIUS / (ISLAND_RADIUS * 1.15)
const CENTER = MAP_SIZE / 2
const VIEW_Y_MIN = 44
const VIEW_HEIGHT = 222

const COMPASS = { x: 34, y: VIEW_Y_MIN + VIEW_HEIGHT - 27 }
const TITLE = { x: CENTER, y: VIEW_Y_MIN + 12 }

const cosSpawn = Math.cos(SPAWN_YAW)
const sinSpawn = Math.sin(SPAWN_YAW)

function worldToMap(x: number, z: number) {
  const rx = x * cosSpawn - z * sinSpawn
  const rz = x * sinSpawn + z * cosSpawn
  return { x: CENTER - rx * SCALE, y: CENTER - rz * SCALE }
}

const toPath = (pts: { x: number; y: number }[], close = true) =>
  'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L') + (close ? 'Z' : '')

const SHORT: Record<string, string> = {
  about: 'Village',
  skills: 'Workshop',
  project: 'Harbour',
  experience: 'Beanstalk',
  education: 'Academy',
  contact: 'Castle',
}
const DOT_COLOR: Record<string, string> = {
  about: '#e14a41',
  skills: '#c67f33',
  project: '#e0a52c',
  experience: '#8bc86b',
  education: '#9a63d1',
  contact: '#e2618e',
}
const LABEL_RADIUS = 15
const LABEL_W = 60
const LABEL_H = 14

// Per-landmark label-direction overrides (default is radial from the map
// centre). The three WEST landmarks still map roughly in a line, so fan their
// labels to clear each other and the nearby river-bridge marks.
const LABEL_DIR: Record<string, [number, number]> = {
  contact: [-0.6, -1], // Castle — up
  skills: [-1, 0], // Workshop — out to the (map) left
  about: [-0.4, 1], // Village — down
}

// --- little candy glyphs, each drawn to fit within ~r7 of its own origin ---
function Glyph({ id, fill, stroke }: { id: string; fill: string; stroke: string }) {
  switch (id) {
    case 'about': // Gingerbread Village — a cocoa cottage
      return (
        <g strokeLinejoin="round">
          <path d="M-6,-2 L0,-8 L6,-2 Z" fill={fill} stroke={stroke} strokeWidth={1.1} />
          <rect x={-5} y={-2} width={10} height={7.5} rx={1} fill={fill} stroke={stroke} strokeWidth={1.1} />
          <rect x={-1.4} y={1.5} width={2.8} height={4} rx={0.6} fill={stroke} />
        </g>
      )
    case 'skills': // Toffee Tinker's Workshop — a gear
      return (
        <g>
          {[0, 45, 90, 135].map((a) => (
            <rect key={a} x={-1.4} y={-7} width={2.8} height={14} rx={1} fill={stroke} transform={`rotate(${a})`} />
          ))}
          <circle r={4.4} fill={fill} stroke={stroke} strokeWidth={1.2} />
          <circle r={1.6} fill={stroke} />
        </g>
      )
    case 'project': // Project Harbour — a little cove with two candy ships
      return (
        <g strokeLinejoin="round">
          <path d="M-7,3 q3.5,2.6 7,0 t7,0" fill="none" stroke={stroke} strokeWidth={1} />
          <path d="M-7,6 q3.5,2.6 7,0 t7,0" fill="none" stroke={stroke} strokeWidth={1} opacity={0.6} />
          {[-3.2, 3].map((hx, i) => (
            <g key={i} transform={`translate(${hx} ${i ? -1 : 1})`}>
              <path d="M-2.4,0 L2.4,0 L1.5,2.4 L-1.5,2.4 Z" fill={fill} stroke={stroke} strokeWidth={1} />
              <line x1={0} y1={0} x2={0} y2={-3.6} stroke={stroke} strokeWidth={1} />
              <path d="M0,-3.6 L2.6,-1.4 L0,-0.6 Z" fill={fill} stroke={stroke} strokeWidth={0.9} />
            </g>
          ))}
        </g>
      )
    case 'experience': // Toffee Beanstalk — a curling vine
      return (
        <g fill="none" stroke={stroke} strokeWidth={1.7} strokeLinecap="round">
          <path d="M0,7.5 C-3.5,3.5 3.5,0.5 0,-3 C-2.4,-5.4 1.6,-7.6 0,-9.5" />
          <path d="M0,-1.5 q4.2,-1.2 5.4,-4.4" />
          <path d="M0,3 q-4.2,-1.2 -5.4,-4.4" />
        </g>
      )
    case 'education': // Cupcake Academy — a cupcake
      return (
        <g strokeLinejoin="round">
          <path d="M-4.5,0 L4.5,0 L3,6.5 L-3,6.5 Z" fill={fill} stroke={stroke} strokeWidth={1} />
          <path d="M-5,0 Q-5.4,-5.6 0,-5.6 Q5.4,-5.6 5,0 Z" fill={fill} stroke={stroke} strokeWidth={1} />
          <circle cx={0} cy={-6.6} r={1.6} fill={stroke} />
        </g>
      )
    case 'contact': // Candy Castle — a turret with a pennant
      return (
        <g strokeLinejoin="round">
          <path
            d="M-5,7 L-5,-3 L-3.2,-3 L-3.2,-5 L-1,-5 L-1,-3 L1,-3 L1,-5 L3.2,-5 L3.2,-3 L5,-3 L5,7 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={1.1}
          />
          <line x1={0} y1={-5} x2={0} y2={-10.5} stroke={stroke} strokeWidth={1} />
          <path d="M0,-10.5 L4.5,-8.8 L0,-7 Z" fill={stroke} />
          <rect x={-1.4} y={2} width={2.8} height={5} fill={stroke} />
        </g>
      )
    case 'windmill': // ambient — a pinwheel
      return (
        <g>
          <line x1={0} y1={0} x2={0} y2={7} stroke={stroke} strokeWidth={1.4} />
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M0,0 L3.6,-1.4 L4.8,-5 L1,-3.8 Z" fill={fill} stroke={stroke} strokeWidth={0.8} transform={`rotate(${a})`} />
          ))}
          <circle r={1.1} fill={stroke} />
        </g>
      )
    case 'trainyard': // ambient — a little engine
      return (
        <g strokeLinejoin="round">
          <rect x={-5} y={-3} width={9} height={6} rx={1} fill={fill} stroke={stroke} strokeWidth={1} />
          <rect x={-3.2} y={-6} width={2.4} height={3} fill={stroke} />
          <circle cx={-2.4} cy={4.3} r={1.6} fill={stroke} />
          <circle cx={2} cy={4.3} r={1.6} fill={stroke} />
        </g>
      )
    default:
      return <circle r={3.4} fill={fill} stroke={stroke} strokeWidth={1.3} />
  }
}

export function Minimap() {
  const markerRef = useRef<SVGGElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const [touch, setTouch] = useState(false)
  useEffect(() => setTouch(isTouchDevice()), [])

  const { coastPath, sandPath } = useMemo(() => {
    const raw = islandOutline(96).map(([x, z]) => worldToMap(x, z))
    const sand = raw.map((p) => ({ x: CENTER + (p.x - CENTER) * 1.055, y: CENTER + (p.y - CENTER) * 1.055 }))
    return { coastPath: toPath(raw), sandPath: toPath(sand) }
  }, [])
  const riverPath = useMemo(
    () => toPath(riverCurve.getSpacedPoints(64).map((p) => worldToMap(p.x, p.z)), false),
    [],
  )
  const trailPath = useMemo(
    () => toPath(mainPathCurve.getSpacedPoints(190).map((p) => worldToMap(p.x, p.z)), true),
    [],
  )
  const lollies = useMemo(() => {
    const cols = ['#e14a41', '#ef73a6', '#37b3a3', '#f4c944', '#9a63d1', '#8bc86b', '#f2963c']
    const pts = mainPathCurve.getSpacedPoints(64)
    const out: { x: number; y: number; c: string }[] = []
    for (let i = 0; i < pts.length; i += 3) {
      const a = pts[(i - 1 + pts.length) % pts.length]
      const b = pts[(i + 1) % pts.length]
      const tx = b.x - a.x
      const tz = b.z - a.z
      const tl = Math.hypot(tx, tz) || 1
      const side = (i / 3) % 2 ? 1 : -1
      const wx = pts[i].x + (-tz / tl) * side * 7
      const wz = pts[i].z + (tx / tl) * side * 7
      out.push({ ...worldToMap(wx, wz), c: cols[(i / 3) % cols.length] })
    }
    return out
  }, [])
  const mtn = worldToMap(MOUNTAIN_CENTER[0], MOUNTAIN_CENTER[1])
  const spawn = worldToMap(SPAWN_POINT[0], SPAWN_POINT[1])

  // Non-landmark filler (groves, flower beds, the arrival jetty) drawn as
  // little dot clusters so the map's outer quarters read as planted country,
  // not blank paper.
  const dressings = useMemo(
    () =>
      dressingAnchors.map((a) => {
        const c = worldToMap(a.x, a.z)
        const pink = a.id === 'garden' || a.id === 'well' || a.id === 'picnic'
        const dots = Array.from({ length: a.id === 'grove' ? 7 : 5 }, (_, i) => {
          const ang = (i / 5) * Math.PI * 2 + a.x
          const rr = (a.r * SCALE) * (0.3 + 0.5 * ((i % 3) / 2))
          return { x: c.x + Math.cos(ang) * rr, y: c.y + Math.sin(ang) * rr }
        })
        return { id: a.id, dots, pink }
      }),
    [],
  )

  // The rolling meadow hills, as soft shading, each ringed by a few "grove"
  // dots so the middle of the map reads as planted country, not blank paper.
  const hills = useMemo(
    () =>
      HILLS.map((h) => {
        const c = worldToMap(h.x, h.z)
        const rr = h.r * SCALE
        const trees = Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 + h.x
          return { x: c.x + Math.cos(a) * rr * 0.82, y: c.y + Math.sin(a) * rr * 0.82 }
        })
        return { x: c.x, y: c.y, rr, trees }
      }),
    [],
  )

  const compassWedges = useMemo(() => {
    const r = 11
    return Array.from({ length: 8 }, (_, i) => {
      const a0 = (i / 8) * Math.PI * 2 - Math.PI / 2
      const a1 = ((i + 1) / 8) * Math.PI * 2 - Math.PI / 2
      return {
        d: `M0,0 L${(Math.cos(a0) * r).toFixed(2)},${(Math.sin(a0) * r).toFixed(2)} A${r},${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(2)},${(Math.sin(a1) * r).toFixed(2)} Z`,
        fill: i % 2 === 0 ? '#e14a41' : '#fff8ec',
      }
    })
  }, [])

  useEffect(() => {
    if (touch) return
    let raf = 0
    const tick = () => {
      if (markerRef.current) {
        const p = worldToMap(characterState.position.x, characterState.position.z)
        const deg = (-(characterState.yaw - SPAWN_YAW) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${deg})`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [touch])

  if (touch) return null

  const near = districts.find((d) => d.id === nearId)

  return (
    <div className="minimap minimap--choco">
      {near && (
        <div className="minimap-current" style={{ color: DOT_COLOR[near.id] }}>
          {near.label}
        </div>
      )}
      <svg width={MAP_SIZE} height={VIEW_HEIGHT} viewBox={`0 ${VIEW_Y_MIN} ${MAP_SIZE} ${VIEW_HEIGHT}`}>
        <defs>
          <filter id="choco-map-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.1" floodColor="#8a6472" floodOpacity="0.26" />
          </filter>
          <filter id="choco-map-lift" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#8a6472" floodOpacity="0.3" />
          </filter>
          <filter id="choco-map-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.7" />
          </filter>
          <filter id="choco-map-blob" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <clipPath id="choco-map-island">
            <path d={coastPath} />
          </clipPath>
          <radialGradient id="choco-map-ocean" cx="50%" cy="42%" r="72%">
            <stop offset="0%" stopColor="#e3f5f8" />
            <stop offset="55%" stopColor="#a4e2ef" />
            <stop offset="100%" stopColor="#63c4dd" />
          </radialGradient>
          <radialGradient id="choco-map-land" cx="46%" cy="38%" r="78%">
            <stop offset="0%" stopColor="#fff4e2" />
            <stop offset="52%" stopColor="#ffe1e8" />
            <stop offset="100%" stopColor="#ecdff4" />
          </radialGradient>
        </defs>

        {/* candy-blue sea */}
        <rect x={0} y={VIEW_Y_MIN} width={MAP_SIZE} height={VIEW_HEIGHT} rx={6} fill="url(#choco-map-ocean)" />
        {[
          [250, 62], [272, 118], [256, 198], [30, 148], [40, 206], [52, 66],
        ].map(([x, y], i) => (
          <path
            key={`w${i}`}
            d={`M${x},${y} q3,-3.4 6,0 t6,0`}
            fill="none"
            stroke="#fff8ec"
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.4}
          />
        ))}
        {[
          [268, 88, '#ef73a6'], [26, 118, '#7fd3bd'], [262, 168, '#f4c944'], [42, 236, '#9a63d1'],
        ].map(([x, y, c], i) => (
          <circle key={`s${i}`} cx={x as number} cy={y as number} r={1.7} fill={c as string} opacity={0.55} />
        ))}

        {/* sugar-sand shore + island body with an icing coastline */}
        <path d={sandPath} fill="#ffe9d8" opacity={0.9} filter="url(#choco-map-blur)" />
        <path d={coastPath} fill="url(#choco-map-land)" stroke="#e79ab8" strokeWidth={2.2} strokeLinejoin="round" />
        <path d={coastPath} fill="none" stroke="#fff8ee" strokeWidth={1.2} strokeLinejoin="round" opacity={0.8} />

        {/* soft pastel frosting regions on the land, echoing the ground */}
        <g clipPath="url(#choco-map-island)">
          {[
            [95, -30, '#a9e2c4'], [8, 118, '#cbb8ee'], [150, 55, '#ffcaa0'], [-45, 15, '#ffb9c8'], [-95, -85, '#bfe8d2'], [55, 40, '#ffc9d8'],
          ].map(([wx, wz, c], i) => {
            const p = worldToMap(wx as number, wz as number)
            return <circle key={`fr${i}`} cx={p.x} cy={p.y} r={32} fill={c as string} opacity={0.42} filter="url(#choco-map-blob)" />
          })}
        </g>

        {/* rolling meadow hills — soft shading + little groves */}
        {hills.map((h, i) => (
          <g key={`h${i}`}>
            <circle cx={h.x} cy={h.y} r={h.rr} fill="#ffd7c6" opacity={0.24} />
            <circle cx={h.x - h.rr * 0.2} cy={h.y - h.rr * 0.2} r={h.rr * 0.5} fill="#fff8ee" opacity={0.32} />
            {h.trees.map((t, k) => (
              <circle key={k} cx={t.x} cy={t.y} r={1.5} fill="#9bd47a" stroke="#5a8a3c" strokeWidth={0.5} />
            ))}
          </g>
        ))}

        {/* filler groves / flower beds so the outer map isn't blank */}
        {dressings.map((g) => (
          <g key={`d${g.id}`}>
            {g.dots.map((t, k) => (
              <circle
                key={k}
                cx={t.x}
                cy={t.y}
                r={1.3}
                fill={g.pink ? '#f2a0c4' : '#8bc86b'}
                stroke={g.pink ? '#cf4f7d' : '#5a8a3c'}
                strokeWidth={0.45}
                opacity={0.85}
              />
            ))}
          </g>
        ))}

        {/* the walkable CANDY-CANE road — a pink-and-white striped ribbon with a
            soft frosting halo, mirroring the path you actually walk */}
        <path d={trailPath} fill="none" stroke="#fff6ec" strokeWidth={8.5} strokeLinejoin="round" strokeLinecap="round" opacity={0.45} />
        <path d={trailPath} fill="none" stroke="#ffffff" strokeWidth={5.4} strokeLinejoin="round" strokeLinecap="round" opacity={0.98} />
        <path
          d={trailPath}
          fill="none"
          stroke="#ef73a6"
          strokeWidth={5.4}
          strokeLinecap="butt"
          strokeDasharray="4 4"
          filter="url(#choco-map-soft)"
        />
        {/* lollipop dots hugging the route */}
        {lollies.map((l, i) => (
          <circle key={`lp${i}`} cx={l.x} cy={l.y} r={1.5} fill={l.c} stroke="#fff8ee" strokeWidth={0.6} />
        ))}

        {/* chocolate river with a caramel gloss line */}
        <path d={riverPath} fill="none" stroke="#2f1608" strokeWidth={5.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.3} filter="url(#choco-map-blur)" />
        <path d={riverPath} fill="none" stroke="#5a3018" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
        <path d={riverPath} fill="none" stroke="#c9873c" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />

        {/* gingerbread-plank bridges where the trail meets the river */}
        {bridges.map((b, i) => {
          const p = worldToMap(b.x, b.z)
          const deg = (-(b.yaw - SPAWN_YAW) * 180) / Math.PI
          return (
            <g key={`b${i}`} transform={`translate(${p.x} ${p.y}) rotate(${deg})`} filter="url(#choco-map-soft)">
              <rect x={-5.5} y={-2.4} width={11} height={4.8} rx={1.6} fill="#c69a63" stroke="#fff6ec" strokeWidth={1} />
              <line x1={-4.5} y1={0} x2={4.5} y2={0} stroke="#8a5a2e" strokeWidth={0.7} />
            </g>
          )
        })}

        {/* X marks the start */}
        <g transform={`translate(${spawn.x} ${spawn.y})`}>
          <circle r={6} fill="none" stroke="#e0688f" strokeWidth={1} strokeDasharray="2 2.4" />
          <path d="M-3.6,-3.6 L3.6,3.6 M-3.6,3.6 L3.6,-3.6" stroke="#cf4f7d" strokeWidth={2} strokeLinecap="round" />
        </g>

        {/* Source Mountain — a strawberry layer cake with a cherry */}
        <g transform={`translate(${mtn.x} ${mtn.y})`} filter="url(#choco-map-soft)">
          <circle r={11} fill="#f6b4cb" opacity={0.3} />
          <ellipse cy={3.4} rx={9.4} ry={5.6} fill="#ec8fb2" stroke="#fff6ec" strokeWidth={1} />
          <ellipse cy={0} rx={7.2} ry={4.3} fill="#f7b8cd" stroke="#fff6ec" strokeWidth={1} />
          <ellipse cy={-3} rx={4.6} ry={2.9} fill="#fff8ec" stroke="#e88bb0" strokeWidth={1} />
          {[-5, -1.7, 1.7, 5].map((x) => (
            <circle key={x} cx={x} cy={-0.8} r={1.2} fill="#fff8ec" />
          ))}
          <line x1={0} y1={-5.6} x2={1} y2={-8.6} stroke="#7a4a24" strokeWidth={1} strokeLinecap="round" />
          <circle cx={1.4} cy={-9.1} r={1.8} fill="#e14a41" stroke="#fff6ec" strokeWidth={0.8} />
          <circle className="choco-map-twinkle" cx={0.7} cy={-9.9} r={0.65} fill="#fff8ec" />
        </g>

        {/* ambient landmarks — small unlabelled glyphs */}
        {ambientLandmarks.map((a) => {
          const p = worldToMap(a.position[0], a.position[1])
          return (
            <g key={a.id} transform={`translate(${p.x} ${p.y}) scale(0.72)`} filter="url(#choco-map-soft)">
              <Glyph id={a.id} fill="#fff8ec" stroke="#b9782f" />
            </g>
          )
        })}

        {/* section landmarks */}
        {districts.map((d) => {
          const p = worldToMap(d.position[0], d.position[1])
          const dir = LABEL_DIR[d.id]
          const ux = dir ? dir[0] : p.x - CENTER
          const uy = dir ? dir[1] : p.y - CENTER
          const len = Math.hypot(ux, uy) || 1
          const lx = p.x + (ux / len) * LABEL_RADIUS
          const ly = p.y + (uy / len) * LABEL_RADIUS
          const anchor = (ux / len) * LABEL_RADIUS > 4 ? 'start' : (ux / len) * LABEL_RADIUS < -4 ? 'end' : 'middle'
          const boxX = anchor === 'start' ? lx : anchor === 'end' ? lx - LABEL_W : lx - LABEL_W / 2
          const isVisited = visited.includes(d.id)
          const isNear = d.id === nearId
          const c = DOT_COLOR[d.id]
          return (
            <g key={d.id}>
              <line x1={p.x} y1={p.y} x2={lx} y2={ly} stroke={c} strokeWidth={0.75} opacity={0.4} />
              {isNear && <circle cx={p.x} cy={p.y} r={10} fill="none" stroke={c} strokeWidth={1.5} className="minimap-near-ring" />}
              {isVisited && <circle cx={p.x} cy={p.y} r={9} fill={c} opacity={0.16} />}
              <g transform={`translate(${p.x} ${p.y}) scale(0.92)`} filter="url(#choco-map-soft)">
                <Glyph id={d.id} fill={isVisited ? c : '#fff8ec'} stroke={isVisited ? '#fff6ec' : c} />
              </g>
              <foreignObject x={boxX} y={ly - LABEL_H / 2} width={LABEL_W} height={LABEL_H}>
                <div className={`minimap-label${isNear ? ' minimap-label-near' : ''}`} style={{ color: c, textAlign: anchor === 'middle' ? 'center' : anchor }}>
                  {SHORT[d.id] ?? d.label}
                  {isVisited && <span className="minimap-label-check">✓</span>}
                </div>
              </foreignObject>
            </g>
          )
        })}

        {/* peppermint compass rose */}
        <g transform={`translate(${COMPASS.x} ${COMPASS.y})`} filter="url(#choco-map-soft)">
          <circle r={13} fill="#fff8ec" stroke="#d99a4e" strokeWidth={1.4} />
          {compassWedges.map((w, i) => (
            <path key={i} d={w.d} fill={w.fill} opacity={0.5} />
          ))}
          <path d="M0,-12 L2.6,-2 L0,0 L-2.6,-2 Z" fill="#e14a41" />
          <path d="M0,12 L2.6,2 L0,0 L-2.6,2 Z" fill="#5a3018" />
          <circle r={2.4} fill="#fff8ec" stroke="#e0688f" strokeWidth={1} />
          <text x={0} y={-15.5} textAnchor="middle" className="choco-map-compass-label">
            N
          </text>
        </g>

        {/* ribbon cartouche */}
        <g transform={`translate(${TITLE.x} ${TITLE.y})`} filter="url(#choco-map-lift)">
          <path
            d="M-60,-9 L60,-9 L66,0 L60,9 L-60,9 L-66,0 Z"
            fill="#e0688f"
            stroke="#fff8ec"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <text x={0} y={3.6} textAnchor="middle" className="choco-map-title">
            Bonbon Isle
          </text>
        </g>

        <g ref={markerRef}>
          <g filter="url(#choco-map-soft)">
            <polygon points="0,-7.5 5,6 0,3 -5,6" className="minimap-car" />
          </g>
        </g>
      </svg>
      <div className="minimap-progress">
        {visited.length}/{sections.length} landmarks explored
      </div>
    </div>
  )
}
