import { useEffect, useMemo, useRef, useState } from 'react'
import { glideToLandmark, glideToSummit, penguinState, resetPenguinSpawn } from '../penguinState'
import { cameraModeState, cancelArrivalIntro } from '../cameraMode'
import { useIceShowcaseStore } from '../iceShowcaseState'
import { AURORA_SHARDS } from '../AuroraCrystals'
import { districts } from '../districtLayout'
import {
  GALLERY_CENTER,
  ISLAND_RADIUS,
  LAGOON_CENTER,
  LAGOON_RX,
  LAGOON_RZ,
  MOUNTAIN_CENTER,
  SPAWN_POINT,
  SPAWN_YAW,
  SUMMIT_POINT,
} from '../islandConfig'
import { MELTWATER_CURVE, SUMMIT_TRAIL_NODES, islandOutline } from '../terrainHeight'
import { SUMMIT_CHUTE_POINTS } from '../iceZones'
import { useGameStore } from '../../../store/useGameStore'
import { isTouchDevice } from '../../../input/touchState'
import { sections } from '../../../content/sections'

const MAP_SIZE = 300
const MAP_RADIUS = 96
const SCALE = MAP_RADIUS / (ISLAND_RADIUS * 1.15)
const CENTER = MAP_SIZE / 2

// Tighter viewBox crop around the island so features & labels render ~20% larger inside the same box
const VIEW_X_MIN = 22
const VIEW_Y_MIN = 36
const VIEW_WIDTH = 256
const VIEW_HEIGHT = 216

const COMPASS = { x: VIEW_X_MIN + 24, y: VIEW_Y_MIN + VIEW_HEIGHT - 22 }
const TITLE = { x: CENTER, y: VIEW_Y_MIN + 14 }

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
  about: 'About',
  skills: 'Skills',
  project: 'Projects',
  experience: 'Experience',
  education: 'Education',
  contact: 'Contact',
}

const DOT_COLOR: Record<string, string> = {
  about: '#fbbf24',
  skills: '#38bdf8',
  project: '#34f5c5',
  experience: '#fb923c',
  education: '#c084fc',
  contact: '#f87171',
}

const TRAIL_POINTS: [number, number][] = [
  SPAWN_POINT,
  [142, 68],
  [58, 86],
  [-68, 72],
  [-128, 12],
  [-118, -105],
  GALLERY_CENTER,
  SPAWN_POINT,
]

const CHUTE_POINTS: [number, number][] = [
  [54, 72],
  [44, 48],
  [30, 26],
  [18, 8],
]

const LABEL_RADIUS = 13

function PolarGlyph({ id, fill, stroke }: { id: string; fill: string; stroke: string }) {
  switch (id) {
    case 'about': // Hearthfire Igloo dome
      return (
        <g strokeLinejoin="round">
          <path d="M-6,4 A6,6 0 0 1 6,4 Z" fill={fill} stroke={stroke} strokeWidth={1.2} />
          <rect x={-1.8} y={0.5} width={3.6} height={3.5} rx={1} fill={stroke} />
        </g>
      )
    case 'skills': // Aurora Prism diamond
      return (
        <g strokeLinejoin="round">
          <polygon points="0,-7 4.8,0 0,7 -4.8,0" fill={fill} stroke={stroke} strokeWidth={1.2} />
          <line x1={0} y1={-7} x2={0} y2={7} stroke={stroke} strokeWidth={0.8} />
        </g>
      )
    case 'project': // Glacier Gallery archway
      return (
        <g strokeLinejoin="round">
          <rect x={-6} y={-2} width={12} height={6} rx={1} fill={fill} stroke={stroke} strokeWidth={1.2} />
          <path d="M-6,-2 L0,-6.5 L6,-2" fill="none" stroke={stroke} strokeWidth={1.3} />
          <circle cx={0} cy={1} r={1.6} fill={stroke} />
        </g>
      )
    case 'experience': // Alpine Chalet A-frame
      return (
        <g strokeLinejoin="round">
          <polygon points="0,-7 6.2,4.5 -6.2,4.5" fill={fill} stroke={stroke} strokeWidth={1.2} />
          <rect x={-1.5} y={1} width={3} height={3.5} fill={stroke} />
        </g>
      )
    case 'education': // Boreal Stone Circle
      return (
        <g>
          <circle r={5.4} fill="none" stroke={stroke} strokeWidth={1.3} strokeDasharray="2.4 1.6" />
          <circle r={2.4} fill={fill} stroke={stroke} strokeWidth={1.1} />
        </g>
      )
    case 'contact': // Polar Radio Dish
      return (
        <g strokeLinejoin="round">
          <path d="M-4.8,-2.5 A5.5,5.5 0 0 0 4.8,-2.5 Z" fill={fill} stroke={stroke} strokeWidth={1.2} />
          <line x1={0} y1={0} x2={0} y2={5.5} stroke={stroke} strokeWidth={1.3} />
          <circle cx={0} cy={-4.6} r={1.2} fill={stroke} />
        </g>
      )
    default:
      return <circle r={3.6} fill={fill} stroke={stroke} strokeWidth={1.2} />
  }
}

export function Minimap() {
  const markerRef = useRef<SVGGElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const summitReached = useIceShowcaseStore((s) => s.summitReached)
  const collectedCrystals = useIceShowcaseStore((s) => s.collectedCrystals)
  const totalCrystals = useIceShowcaseStore((s) => s.totalCrystals)
  const mapExpanded = useIceShowcaseStore((s) => s.mapExpanded)
  const setMapExpanded = useIceShowcaseStore((s) => s.setMapExpanded)
  const portalOpen = useIceShowcaseStore((s) => s.portalOpen)
  const logbookOpen = useIceShowcaseStore((s) => s.logbookOpen)
  const telescopeOpen = useIceShowcaseStore((s) => s.telescopeOpen)
  const [collapsed, setCollapsed] = useState(
    () => isTouchDevice() || (typeof window !== 'undefined' && window.innerWidth <= 768),
  )

  useEffect(() => {
    if (mapExpanded) setCollapsed(false)
  }, [mapExpanded])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return
      }
      if (openSectionId || portalOpen || logbookOpen || telescopeOpen) return
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        setCollapsed(false)
        setMapExpanded(!useIceShowcaseStore.getState().mapExpanded)
      } else if (e.key === 'Escape' && mapExpanded) {
        e.preventDefault()
        setMapExpanded(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mapExpanded, openSectionId, portalOpen, logbookOpen, telescopeOpen, setMapExpanded])

  const { coastPath, iceShelfPath } = useMemo(() => {
    const raw = islandOutline(90).map(([x, z]) => worldToMap(x, z))
    const shelf = raw.map((p) => ({
      x: CENTER + (p.x - CENTER) * 1.05,
      y: CENTER + (p.y - CENTER) * 1.05,
    }))
    return { coastPath: toPath(raw), iceShelfPath: toPath(shelf) }
  }, [])

  const trailPath = useMemo(
    () => toPath(TRAIL_POINTS.map(([x, z]) => worldToMap(x, z)), false),
    [],
  )
  const summitTrailPath = useMemo(
    () => toPath(SUMMIT_TRAIL_NODES.map(([x, z]) => worldToMap(x, z)), false),
    [],
  )
  const chutePath = useMemo(
    () => toPath(CHUTE_POINTS.map(([x, z]) => worldToMap(x, z)), false),
    [],
  )
  const summitChutePath = useMemo(
    () => toPath(SUMMIT_CHUTE_POINTS.map(([x, z]) => worldToMap(x, z)), false),
    [],
  )
  const meltPath = useMemo(
    () => toPath(MELTWATER_CURVE.getSpacedPoints(24).map((p) => worldToMap(p.x, p.z)), false),
    [],
  )

  const lagoonPos = worldToMap(LAGOON_CENTER[0], LAGOON_CENTER[1])
  const mtnPos = worldToMap(MOUNTAIN_CENTER[0], MOUNTAIN_CENTER[1])
  const summitPos = worldToMap(SUMMIT_POINT[0], SUMMIT_POINT[1])
  const spawnPos = worldToMap(SPAWN_POINT[0], SPAWN_POINT[1])

  useEffect(() => {
    if (collapsed && !mapExpanded) return
    let raf = 0
    const tick = () => {
      if (markerRef.current) {
        const p = worldToMap(penguinState.position.x, penguinState.position.z)
        const deg = (-(penguinState.yaw - SPAWN_YAW) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${deg})`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [collapsed, mapExpanded])

  const near = districts.find((d) => d.id === nearId)
  const allExplored = visited.length >= sections.length
  const lagoonRx = LAGOON_RX * SCALE
  const lagoonRz = LAGOON_RZ * SCALE

  const jumpToDistrict = (x: number, z: number) => {
    cancelArrivalIntro()
    glideToLandmark(x, z, LAGOON_CENTER[0], LAGOON_CENTER[1])
    cameraModeState.snapPending = true
    setMapExpanded(false)
  }

  if (collapsed && !mapExpanded) {
    return (
      <button
        type="button"
        className={`ice-minimap-pill${allExplored ? ' is-complete' : ''}`}
        onClick={() => setCollapsed(false)}
        aria-label="Open island map"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
        <span>{allExplored ? `★ ${visited.length}/${sections.length} Explorer` : `Map · ${visited.length}/${sections.length}`}</span>
      </button>
    )
  }

  return (
    <>
      {mapExpanded && (
        <div
          className="ice-map-backdrop"
          onClick={() => setMapExpanded(false)}
          aria-hidden="true"
        />
      )}
      <div
        className={`minimap minimap--ice${allExplored ? ' is-complete' : ''}${mapExpanded ? ' is-expanded' : ''}`}
        role={mapExpanded ? 'dialog' : 'region'}
        aria-label="Aurora Isle map"
      >
      <div className="ice-minimap-head">
        <span
          className="minimap-current"
          style={near ? { color: DOT_COLOR[near.id] } : allExplored ? { color: '#fde68a' } : undefined}
        >
          {near
            ? near.label
            : allExplored
              ? `★ ${visited.length}/${sections.length} Explorer · ◆ ${collectedCrystals.length}/${totalCrystals}`
              : `${visited.length}/${sections.length} explored · tap pin`}
        </span>
        <button
          type="button"
          className="ice-minimap-logbtn"
          onClick={() => {
            setMapExpanded(false)
            useIceShowcaseStore.getState().setLogbookOpen(true)
          }}
          title="Open Expedition Logbook (L)"
        >
          Log
        </button>
        {!mapExpanded ? (
          <>
            <button
              type="button"
              className="ice-minimap-logbtn"
              onClick={() => setMapExpanded(true)}
              aria-label="Expand map"
              title="Expand map & Express Jump (M)"
            >
              Expand
            </button>
            <button
              type="button"
              className="ice-minimap-toggle"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse map"
              title="Minimize map"
            >
              −
            </button>
          </>
        ) : (
          <button
            type="button"
            className="ice-minimap-logbtn"
            onClick={() => setMapExpanded(false)}
            aria-label="Close map"
            title="Close map (M or Esc)"
          >
            Close
          </button>
        )}
      </div>
      <svg
        className="ice-minimap-svg"
        viewBox={`${VIEW_X_MIN} ${VIEW_Y_MIN} ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      >
        <defs>
          <radialGradient id="ice-map-sea" cx="50%" cy="42%" r="72%">
            <stop offset="0%" stopColor="#0f294a" />
            <stop offset="100%" stopColor="#051124" />
          </radialGradient>
          <radialGradient id="ice-map-snow" cx="48%" cy="42%" r="75%">
            <stop offset="0%" stopColor="#f0f9ff" />
            <stop offset="62%" stopColor="#cfe7ff" />
            <stop offset="100%" stopColor="#9ec8f2" />
          </radialGradient>
          <filter id="ice-map-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
        </defs>

        {/* Deep Southern Ocean */}
        <rect
          x={VIEW_X_MIN}
          y={VIEW_Y_MIN}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          rx={8}
          fill="url(#ice-map-sea)"
        />

        {/* Basalt Fjord Coastline & Brash Ice Shelf */}
        <path d={iceShelfPath} fill="#7dd3fc" opacity={0.28} filter="url(#ice-map-glow)" />
        <path d={coastPath} fill="url(#ice-map-snow)" stroke="#334155" strokeWidth={2.4} strokeLinejoin="round" />

        {/* Central Frozen Lagoon */}
        <g transform={`translate(${lagoonPos.x} ${lagoonPos.y}) rotate(${(-SPAWN_YAW * 180) / Math.PI})`}>
          <ellipse rx={lagoonRx} ry={lagoonRz} fill="#38bdf8" opacity={0.45} stroke="#34f5c5" strokeWidth={1.3} />
        </g>

        {/* Braided Glacial Meltwater Creek */}
        <path d={meltPath} fill="none" stroke="#0d9488" strokeWidth={2.5} strokeLinecap="round" opacity={0.85} />

        {/* Snow Trail, Alpine Summit Spur & Belly-Slide Ice Chute */}
        <path
          d={trailPath}
          fill="none"
          stroke="#475569"
          strokeWidth={2.2}
          strokeDasharray="3.5 3.5"
          strokeLinecap="round"
          opacity={0.55}
        />
        <path
          d={summitTrailPath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2.0}
          strokeDasharray="2.5 3"
          strokeLinecap="round"
          opacity={0.78}
        />
        <path d={chutePath} fill="none" stroke="#14b8a6" strokeWidth={3.2} strokeLinecap="round" opacity={0.88} />
        <path d={summitChutePath} fill="none" stroke="#34f5c5" strokeWidth={3.0} strokeLinecap="round" opacity={0.88} />

        {/* Spawn Overlook ring (clickable to glide back to Basecamp) */}
        <g
          transform={`translate(${spawnPos.x} ${spawnPos.y})`}
          className="ice-map-pin is-visited"
          onClick={() => {
            cancelArrivalIntro()
            resetPenguinSpawn()
            cameraModeState.snapPending = true
          }}
        >
          <title>Return to Basecamp</title>
          <circle r={5.4} fill="#0f766e" stroke="#f0f9ff" strokeWidth={1.3} />
        </g>

        {/* Uncollected Aurora Shards */}
        {AURORA_SHARDS.filter((s) => !collectedCrystals.includes(s.id)).map((s) => {
          const sp = worldToMap(s.x, s.z)
          return (
            <g key={s.id} transform={`translate(${sp.x} ${sp.y})`}>
              <polygon points="0,-4.4 3.4,0 0,4.4 -3.4,0" fill={s.color} stroke="#f0f9ff" strokeWidth={0.8} />
            </g>
          )
        })}

        {/* Northern Glacier Peak & Summit Flag indicator */}
        <g transform={`translate(${mtnPos.x} ${mtnPos.y})`}>
          <polygon points="0,-11 9.5,5 -9.5,5" fill="#7dd3fc" stroke="#0f294a" strokeWidth={1.2} />
          <polygon points="0,-11 4.2,-2.2 -4.2,-2.2" fill="#f8fafc" />
        </g>
        <g
          transform={`translate(${summitPos.x} ${summitPos.y})`}
          className={`ice-map-pin${summitReached ? ' is-visited' : ''}`}
          onClick={
            summitReached
              ? () => {
                  cancelArrivalIntro()
                  glideToSummit()
                  cameraModeState.snapPending = true
                }
              : undefined
          }
        >
          {summitReached && <title>Glide to Southern Alps Summit</title>}
          <circle r={3.6} fill={summitReached ? '#fbbf24' : '#0f294a'} stroke="#34f5c5" strokeWidth={1.1} />
          {summitReached && (
            <path d="M0,1 L0,-8 L5.5,-5.8 L0,-3.5" fill="#fbbf24" stroke="#f8fafc" strokeWidth={0.7} />
          )}
        </g>

        {/* Landmark Pins with crisp outlined SVG labels — tap any pin to glide there */}
        {districts.map((d) => {
          const p = worldToMap(d.position[0], d.position[1])
          const ux = p.x - CENTER
          const uy = p.y - CENTER
          const len = Math.hypot(ux, uy) || 1
          const rawLx = p.x + (ux / len) * LABEL_RADIUS
          const rawLy = p.y + (uy / len) * LABEL_RADIUS
          const lx = Math.max(VIEW_X_MIN + 14, Math.min(VIEW_X_MIN + VIEW_WIDTH - 14, rawLx))
          const ly = Math.max(VIEW_Y_MIN + 26, Math.min(VIEW_Y_MIN + VIEW_HEIGHT - 10, rawLy))
          const anchor = (ux / len) > 0.22 ? 'start' : (ux / len) < -0.22 ? 'end' : 'middle'
          const isVisited = visited.includes(d.id)
          const isNear = d.id === nearId
          const c = DOT_COLOR[d.id]
          return (
            <g
              key={d.id}
              className="ice-map-pin is-visited"
              onClick={() => jumpToDistrict(d.position[0], d.position[1])}
            >
              <title>{`Glide to ${SHORT[d.id] ?? d.label}`}</title>
              <line x1={p.x} y1={p.y} x2={lx} y2={ly} stroke={c} strokeWidth={1} opacity={0.7} />
              {isNear && <circle cx={p.x} cy={p.y} r={11} fill="none" stroke={c} strokeWidth={1.7} className="minimap-near-ring" />}
              {isVisited && <circle cx={p.x} cy={p.y} r={9.5} fill={c} opacity={0.28} />}
              <circle cx={p.x} cy={p.y} r={7.5} fill="#07172e" opacity={0.9} />
              <g transform={`translate(${p.x} ${p.y}) scale(1.08)`}>
                <PolarGlyph id={d.id} fill={isVisited ? c : '#0b1e3b'} stroke={isVisited ? '#f0f9ff' : c} />
              </g>
              <text
                x={lx}
                y={ly + 3.5}
                textAnchor={anchor}
                className={`ice-map-label${isNear ? ' ice-map-label--near' : ''}`}
                fill={isNear ? c : '#f0f9ff'}
              >
                {SHORT[d.id] ?? d.label}
                {isVisited ? ' ✓' : ''}
              </text>
            </g>
          )
        })}

        {/* Polar Compass */}
        <g transform={`translate(${COMPASS.x} ${COMPASS.y})`}>
          <circle r={11.5} fill="#07172e" stroke="#7dd3fc" strokeWidth={1.2} />
          <path d="M0,-9 L2.6,-1.5 L0,0 L-2.6,-1.5 Z" fill="#34f5c5" />
          <path d="M0,9 L2.6,1.5 L0,0 L-2.6,1.5 Z" fill="#64748b" />
          <text x={0} y={-14} textAnchor="middle" className="ice-map-compass-label">
            N
          </text>
        </g>

        {/* Cartouche Title */}
        <g transform={`translate(${TITLE.x} ${TITLE.y})`}>
          <rect
            x={-52}
            y={-9}
            width={104}
            height={18}
            rx={9}
            fill="#07172e"
            stroke={allExplored ? '#fbbf24' : '#7dd3fc'}
            strokeWidth={allExplored ? 1.4 : 1.1}
          />
          <text
            x={0}
            y={3.8}
            textAnchor="middle"
            className="ice-map-title"
            style={allExplored ? { fill: '#fde68a' } : undefined}
          >
            {allExplored ? '★ AURORA ISLE' : 'AURORA ISLE'}
          </text>
        </g>

        {/* Live Penguin Marker */}
        <g ref={markerRef}>
          <polygon points="0,-8.5 5.8,6.2 0,2.8 -5.8,6.2" fill="#ffffff" stroke="#06b6d4" strokeWidth={1.6} />
        </g>
      </svg>
      {mapExpanded && (
        <>
          <div className="ice-map-quickjump" role="group" aria-label="Jump to Aurora Isle landmark">
            {districts.map((d) => {
              const isVisited = visited.includes(d.id)
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`ice-map-quickjump-btn${isVisited ? ' is-visited' : ''}`}
                  onClick={() => jumpToDistrict(d.position[0], d.position[1])}
                >
                  <span className="ice-map-quickjump-dot" style={{ background: DOT_COLOR[d.id] }} aria-hidden="true" />
                  <span>{SHORT[d.id] ?? d.label}</span>
                  {isVisited && <span className="ice-map-quickjump-check" aria-label="visited">✓</span>}
                </button>
              )
            })}
            <button
              type="button"
              className="ice-map-quickjump-btn"
              onClick={() => {
                cancelArrivalIntro()
                glideToSummit()
                cameraModeState.snapPending = true
                setMapExpanded(false)
              }}
            >
              <span className="ice-map-quickjump-dot" style={{ background: '#fbbf24' }} aria-hidden="true" />
              <span>Summit Overlook</span>
            </button>
          </div>
          <div className="ice-map-tip">Tap any landmark to jump there · M or Esc to close</div>
        </>
      )}
      </div>
    </>
  )
}
