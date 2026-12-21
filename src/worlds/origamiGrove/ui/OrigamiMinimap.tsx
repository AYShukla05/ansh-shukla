import { useEffect, useState } from 'react'
import { allWalkwaySpans, districts, goldenCranes, projectPavilions } from '../districtLayout'
import { SUMMIT_POS } from '../islandConfig'
import { travelerState, teleportToSpot, teleportToSummit } from '../travelerState'
import { useOrigamiStore } from '../origamiStore'
import { stopOrigamiTour } from '../tour'

const MAP_VIEW = 220

function toSvg(x: number, z: number): [number, number] {
  return [MAP_VIEW / 2 + x * 1.12, MAP_VIEW / 2 + z * 1.15]
}

// Simplified visual silhouettes of the sculpted cliff mesas over the deep indigo lagoon
const CLIFF_BLOBS = [
  { x: -39, z: 44, rx: 14, rz: 12, color: '#2e5540' },   // SW Arrival
  { x: -47, z: 7, rx: 14, rz: 15, color: '#2e5540' },    // West Tea House
  { x: -28, z: -32, rx: 15, rz: 13, color: '#24503d' },  // NW Skills
  { x: 2, z: -45, rx: 19, rz: 14, color: '#344154' },    // N Experience Mesa
  { x: 21, z: -55, rx: 13, rz: 11, color: '#4e5d73' },   // Waterfall Summit
  { x: 20, z: 44, rx: 16, rz: 12, color: '#2e5540' },    // SE Contact Market
  { x: 5.5, z: -6.5, rx: 8, rz: 6.5, color: '#3a664b' }, // Mid-Canyon Viewing Terrace
  { x: -18, z: -26, rx: 7, rz: 6, color: '#345e46' },    // Lower Pagoda Landing
  { x: 58, z: 36, rx: 6.5, rz: 5.5, color: '#2c3d4f' },  // East sea-stack
  { x: 68, z: -4, rx: 6, rz: 5, color: '#2c3d4f' },      // Far-east sea-stack
  { x: 38, z: 62, rx: 6.5, rz: 5, color: '#2c3d4f' },    // SE sea-stack
  { x: -8, z: 62, rx: 6, rz: 5, color: '#2c3d4f' },      // South sea-stack
]

export function OrigamiMinimap() {
  const expanded = useOrigamiStore((s) => s.mapExpanded)
  const collected = useOrigamiStore((s) => s.collectedCranes)
  const [playerPos, setPlayerPos] = useState<[number, number, number]>([-36, 44, 0])

  useEffect(() => {
    const id = window.setInterval(() => {
      setPlayerPos([travelerState.x, travelerState.z, travelerState.yaw])
    }, 120)
    return () => window.clearInterval(id)
  }, [])

  const [px, py] = toSvg(playerPos[0], playerPos[1])
  const headingDeg = (-playerPos[2] * 180) / Math.PI + 180
  const [sx, sy] = toSvg(SUMMIT_POS[0], SUMMIT_POS[1])

  return (
    <div className={`orig-minimap${expanded ? ' is-expanded' : ''}`} aria-label="Grove map">
      <div className="orig-minimap-head">
        <span className="orig-minimap-title">Canyon Map</span>
        <button
          type="button"
          className="orig-minimap-toggle"
          onClick={() => useOrigamiStore.getState().setMapExpanded(!expanded)}
        >
          {expanded ? 'Min' : 'Max'}
        </button>
      </div>
      <svg viewBox={`0 0 ${MAP_VIEW} ${MAP_VIEW}`} role="img" aria-label="Map of Origami Grove archipelago">
        {/* Deep Prussian mirror lagoon background */}
        <rect x="6" y="6" width={MAP_VIEW - 12} height={MAP_VIEW - 12} rx="18" fill="#143354" stroke="#d4be98" strokeWidth="1.5" />

        {/* Asymmetric cliff mesa silhouettes */}
        {CLIFF_BLOBS.map((b, i) => {
          const [cx, cy] = toSvg(b.x, b.z)
          return <ellipse key={i} cx={cx} cy={cy} rx={b.rx * 1.12} ry={b.rz * 1.15} fill={b.color} stroke="#1a2433" strokeWidth="1" />
        })}

        {/* Zigzag Yatsuhashi boardwalks & connecting footbridges */}
        {allWalkwaySpans.map((s) => {
          const [x0, y0] = toSvg(s.x0, s.z0)
          const [x1, y1] = toSvg(s.x1, s.z1)
          return <line key={s.id} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#c48f56" strokeWidth="3.5" strokeLinecap="round" />
        })}

        {/* Waterfall Summit marker */}
        <g
          style={{ cursor: 'pointer' }}
          onClick={() => {
            stopOrigamiTour(false)
            teleportToSummit()
          }}
        >
          <polygon points={`${sx},${sy - 8} ${sx + 7},${sy + 6} ${sx - 7},${sy + 6}`} fill="#f0bd4f" stroke="#2c211f" strokeWidth="1.2" />
        </g>

        {/* Floating Project Barge icons in eastern lagoon */}
        {projectPavilions.map((p) => {
          const [dx, dy] = toSvg(p.position[0], p.position[1])
          return (
            <g
              key={p.title}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                stopOrigamiTour(false)
                teleportToSpot(p.approach[0], p.approach[1], p.position[0], p.position[1])
              }}
            >
              <circle cx={dx} cy={dy} r="6.5" fill={p.accent} stroke="#f3e9d2" strokeWidth="1.5" />
            </g>
          )
        })}

        {/* District clickable markers */}
        {districts.map((d) => {
          if (d.id === 'project') return null
          const [dx, dy] = toSvg(d.position[0], d.position[1])
          let lx = dx
          let ly = dy + 15
          let anchor: 'start' | 'end' | 'middle' = 'middle'
          if (d.id === 'about') {
            lx = dx + 10
            ly = dy + 4
            anchor = 'start'
          } else if (d.id === 'skills') {
            lx = dx + 9
            ly = dy + 13
            anchor = 'start'
          } else if (d.id === 'experience') {
            lx = dx - 4
            ly = dy - 10
            anchor = 'end'
          } else if (d.id === 'education') {
            lx = dx
            ly = dy - 12
          } else if (d.id === 'contact') {
            lx = dx
            ly = dy + 16
          }
          return (
            <g
              key={d.id}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                stopOrigamiTour(false)
                teleportToSpot(d.approach[0], d.approach[1], d.position[0], d.position[1])
              }}
            >
              <circle cx={dx} cy={dy} r={expanded ? 6 : 5} fill={d.accent} stroke="#f3e9d2" strokeWidth="1.6" />
              {expanded && (
                <text
                  x={lx}
                  y={ly}
                  textAnchor={anchor}
                  fontSize="10"
                  fontWeight="700"
                  fill="#f8eed6"
                  stroke="#0e1b2d"
                  strokeWidth="3.2"
                  style={{ paintOrder: 'stroke' }}
                >
                  {d.shortLabel}
                </text>
              )}
            </g>
          )
        })}
        {expanded && (
          <text
            x={toSvg(40, 2)[0]}
            y={toSvg(40, 2)[1] - 12}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#f8eed6"
            stroke="#0e1b2d"
            strokeWidth="3.2"
            style={{ paintOrder: 'stroke' }}
          >
            Projects
          </text>
        )}

        {/* Uncollected Golden Cranes */}
        {goldenCranes.map((c) => {
          if (collected.includes(c.id)) return null
          const [cx, cy] = toSvg(c.position[0], c.position[2])
          return <circle key={c.id} cx={cx} cy={cy} r="3" fill="#f0bd4f" stroke="#2c211f" strokeWidth="0.9" />
        })}

        {/* Directional Player Pointer Arrow (always shows exact heading!) */}
        <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
          <polygon points="0,-7.5 5.2,6 0,3.2 -5.2,6" fill="#df4a36" stroke="#ffffff" strokeWidth="1.4" />
        </g>
      </svg>
    </div>
  )
}
