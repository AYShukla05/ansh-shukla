import { useEffect, useMemo, useRef, useState } from 'react'
import { characterState } from '../characterState'
import { districts, ambientLandmarks, dressingAnchors, type SectionId } from '../districtLayout'
import { MOUNTAIN_CENTER, ISLAND_RADIUS, SPAWN_YAW, SPAWN_POINT } from '../islandConfig'
import { islandOutline, HILLS, getTerrainHeight } from '../terrainHeight'
import { riverCurve } from '../riverPath'
import { mainPathCurve } from '../pathNetwork'
import { bridges } from '../bridgeLayout'
import { cameraModeState } from '../cameraMode'
import { useChocoStore } from '../chocoStore'
import { playStarCollectSound } from '../chocoAudio'
import { SUGAR_STARS } from '../sugarPropsLayout'
import { useGameStore } from '../../../store/useGameStore'
import { isTouchDevice } from '../../../input/touchState'
import { sections } from '../../../content/sections'

const MAP_STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 5.6 : 2.45
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2
  return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`
}).join(' ')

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
const NORTH_DEG = (SPAWN_YAW * 180) / Math.PI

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

// Safe forecourt landing coordinates matching pathNetwork.ts spurs
const HOP_SPOTS: Record<SectionId, [number, number]> = {
  about: [-130, -128],
  skills: [-92, -82],
  project: [78, -158],
  experience: [58, 90],
  education: [172, 104],
  contact: [-94, 18],
}

const LABEL_RADIUS = 15
const LABEL_W = 60
const LABEL_H = 14

const LABEL_DIR: Record<string, [number, number]> = {
  contact: [-0.6, -1],
  skills: [-1, 0],
  about: [-0.4, 1],
}

function hopToDistrict(id: SectionId) {
  const target = districts.find((d) => d.id === id)
  const [hx, hz] = HOP_SPOTS[id]
  if (!target) return
  characterState.position.set(hx, getTerrainHeight(hx, hz), hz)
  characterState.speed = 0
  characterState.velocityY = 0
  characterState.airHeight = 0
  characterState.yaw = Math.atan2(target.position[0] - hx, target.position[1] - hz)
  cameraModeState.orbitYaw = characterState.yaw
  cameraModeState.snapPending = true
  playStarCollectSound(2)
}

function Glyph({ id, fill, stroke }: { id: string; fill: string; stroke: string }) {
  switch (id) {
    case 'about':
      return (
        <g strokeLinejoin="round">
          <path d="M-6,-2 L0,-8 L6,-2 Z" fill={fill} stroke={stroke} strokeWidth={1.1} />
          <rect x={-5} y={-2} width={10} height={7.5} rx={1} fill={fill} stroke={stroke} strokeWidth={1.1} />
          <rect x={-1.4} y={1.5} width={2.8} height={4} rx={0.6} fill={stroke} />
        </g>
      )
    case 'skills':
      return (
        <g>
          {[0, 45, 90, 135].map((a) => (
            <rect key={a} x={-1.4} y={-7} width={2.8} height={14} rx={1} fill={stroke} transform={`rotate(${a})`} />
          ))}
          <circle r={4.4} fill={fill} stroke={stroke} strokeWidth={1.2} />
          <circle r={1.6} fill={stroke} />
        </g>
      )
    case 'project':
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
    case 'experience':
      return (
        <g fill="none" stroke={stroke} strokeWidth={1.7} strokeLinecap="round">
          <path d="M0,7.5 C-3.5,3.5 3.5,0.5 0,-3 C-2.4,-5.4 1.6,-7.6 0,-9.5" />
          <path d="M0,-1.5 q4.2,-1.2 5.4,-4.4" />
          <path d="M0,3 q-4.2,-1.2 -5.4,-4.4" />
        </g>
      )
    case 'education':
      return (
        <g strokeLinejoin="round">
          <path d="M-4.5,0 L4.5,0 L3,6.5 L-3,6.5 Z" fill={fill} stroke={stroke} strokeWidth={1} />
          <path d="M-5,0 Q-5.4,-5.6 0,-5.6 Q5.4,-5.6 5,0 Z" fill={fill} stroke={stroke} strokeWidth={1} />
          <circle cx={0} cy={-6.6} r={1.6} fill={stroke} />
        </g>
      )
    case 'contact':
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
    case 'windmill':
      return (
        <g>
          <line x1={0} y1={0} x2={0} y2={7} stroke={stroke} strokeWidth={1.4} />
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M0,0 L3.6,-1.4 L4.8,-5 L1,-3.8 Z" fill={fill} stroke={stroke} strokeWidth={0.8} transform={`rotate(${a})`} />
          ))}
          <circle r={1.1} fill={stroke} />
        </g>
      )
    default:
      return <circle r={3.4} fill={fill} stroke={stroke} strokeWidth={1.3} />
  }
}

function MobileCompassBar() {
  const visited = useGameStore((s) => s.visitedSectionIds)
  const waypointId = useChocoStore((s) => s.waypointId)
  const mobileMapOpen = useChocoStore((s) => s.mobileMapOpen)
  const setMobileMapOpen = useChocoStore((s) => s.setMobileMapOpen)
  const arrowRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const px = characterState.position.x
      const pz = characterState.position.z
      let target = waypointId ? districts.find((d) => d.id === waypointId) : undefined
      if (!target) {
        const remaining = districts.filter((d) => !visited.includes(d.id))
        const pool = remaining.length > 0 ? remaining : districts
        let bestDist = Infinity
        for (const d of pool) {
          const dist = Math.hypot(d.position[0] - px, d.position[1] - pz)
          if (dist < bestDist) {
            bestDist = dist
            target = d
          }
        }
      }
      if (target && arrowRef.current && labelRef.current) {
        const dx = target.position[0] - px
        const dz = target.position[1] - pz
        const dist = Math.round(Math.hypot(dx, dz))
        const worldAngle = Math.atan2(dx, dz)
        const relDeg = ((worldAngle - characterState.yaw) * 180) / Math.PI
        arrowRef.current.style.transform = `rotate(${-relDeg}deg)`
        labelRef.current.textContent = `${SHORT[target.id] ?? target.label} · ${dist}m`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visited, waypointId])

  return (
    <div className="choco-mobile-compass">
      <div className="choco-mobile-compass-arrow" ref={arrowRef} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M12 2 L19 20 L12 16 L5 20 Z" />
        </svg>
      </div>
      <span className="choco-mobile-compass-label" ref={labelRef}>
        Exploring
      </span>
      <button
        type="button"
        className="choco-mobile-map-btn"
        onClick={() => setMobileMapOpen(!mobileMapOpen)}
      >
        {mobileMapOpen ? 'Hide Map' : 'Map'}
      </button>
    </div>
  )
}

function useCompactMap(): boolean {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined') return false
    return isTouchDevice() || window.innerWidth <= 960
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 960px)')
    const update = () => setCompact(isTouchDevice() || mq.matches)
    update()
    mq.addEventListener('change', update)
    window.addEventListener('resize', update)
    return () => {
      mq.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return compact
}

export function Minimap() {
  const markerRef = useRef<SVGGElement>(null)
  const waypointLineRef = useRef<SVGLineElement>(null)
  const starClueRef = useRef<HTMLDivElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const waypointId = useChocoStore((s) => s.waypointId)
  const toggleWaypoint = useChocoStore((s) => s.toggleWaypoint)
  const setWaypoint = useChocoStore((s) => s.setWaypoint)
  const stars = useChocoStore((s) => s.collectedStars)
  const totalStars = useChocoStore((s) => s.totalStars)
  const mobileMapOpen = useChocoStore((s) => s.mobileMapOpen)
  const setMobileMapOpen = useChocoStore((s) => s.setMobileMapOpen)
  const compact = useCompactMap()

  const { coastPath, sandPath } = useMemo(() => {
    const raw = islandOutline(96).map(([x, z]) => worldToMap(x, z))
    const sand = raw.map((p) => ({
      x: CENTER + (p.x - CENTER) * 1.055,
      y: CENTER + (p.y - CENTER) * 1.055,
    }))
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

  const dressings = useMemo(
    () =>
      dressingAnchors.map((a) => {
        const c = worldToMap(a.x, a.z)
        const pink = a.id === 'garden' || a.id === 'well' || a.id === 'picnic'
        const dots = Array.from({ length: a.id === 'grove' ? 7 : 5 }, (_, i) => {
          const ang = (i / 5) * Math.PI * 2 + a.x
          const rr = a.r * SCALE * (0.3 + 0.5 * ((i % 3) / 2))
          return { x: c.x + Math.cos(ang) * rr, y: c.y + Math.sin(ang) * rr }
        })
        return { id: a.id, dots, pink }
      }),
    [],
  )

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
    let raf = 0
    const tick = () => {
      const px = characterState.position.x
      const pz = characterState.position.z
      const p = worldToMap(px, pz)
      if (markerRef.current) {
        const deg = (-(characterState.yaw - SPAWN_YAW) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${deg})`)
      }
      if (waypointLineRef.current && waypointId) {
        const target = districts.find((d) => d.id === waypointId)
        if (target) {
          const tp = worldToMap(target.position[0], target.position[1])
          waypointLineRef.current.setAttribute('x1', p.x.toFixed(1))
          waypointLineRef.current.setAttribute('y1', p.y.toFixed(1))
          waypointLineRef.current.setAttribute('x2', tp.x.toFixed(1))
          waypointLineRef.current.setAttribute('y2', tp.y.toFixed(1))
          // Auto-clear waypoint on arrival
          if (Math.hypot(target.position[0] - px, target.position[1] - pz) < target.triggerRadius + 2) {
            setWaypoint(null)
          }
        }
      }
      if (starClueRef.current) {
        const remaining = SUGAR_STARS.filter((s) => !stars.includes(s.id))
        if (remaining.length > 0) {
          let nearest = remaining[0]
          let bestDist = Math.hypot(nearest.x - px, nearest.z - pz)
          for (let i = 1; i < remaining.length; i++) {
            const d = Math.hypot(remaining[i].x - px, remaining[i].z - pz)
            if (d < bestDist) {
              bestDist = d
              nearest = remaining[i]
            }
          }
          starClueRef.current.textContent = `✦ Clue (${remaining.length} left): ${nearest.clue} · ${Math.round(bestDist)}m`
        } else {
          starClueRef.current.textContent = '★ Sugar Rush Active — +20% Sparkle Boost!'
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [waypointId, setWaypoint, stars])

  const near = districts.find((d) => d.id === nearId)
  const activeWaypoint = waypointId ? districts.find((d) => d.id === waypointId) : undefined
  const northLabelX = Math.sin(SPAWN_YAW) * 16.5
  const northLabelY = -Math.cos(SPAWN_YAW) * 16.5 + 3

  return (
    <>
      {compact && <MobileCompassBar />}
      {(!compact || mobileMapOpen) && (
        <div className={`minimap minimap--choco${compact ? ' minimap--choco-mobile' : ''}`}>
          {near && (
            <div className="minimap-current" style={{ color: DOT_COLOR[near.id] }}>
              {near.label}
            </div>
          )}
          <svg
            className="choco-minimap-svg"
            viewBox={`0 ${VIEW_Y_MIN} ${MAP_SIZE} ${VIEW_HEIGHT}`}
          >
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

            <path d={sandPath} fill="#ffe9d8" opacity={0.9} filter="url(#choco-map-blur)" />
            <path d={coastPath} fill="url(#choco-map-land)" stroke="#e79ab8" strokeWidth={2.2} strokeLinejoin="round" />
            <path d={coastPath} fill="none" stroke="#fff8ee" strokeWidth={1.2} strokeLinejoin="round" opacity={0.8} />

            <g clipPath="url(#choco-map-island)">
              {[
                [95, -30, '#a9e2c4'], [8, 118, '#cbb8ee'], [150, 55, '#ffcaa0'], [-45, 15, '#ffb9c8'], [-95, -85, '#bfe8d2'], [55, 40, '#ffc9d8'],
              ].map(([wx, wz, c], i) => {
                const p = worldToMap(wx as number, wz as number)
                return <circle key={`fr${i}`} cx={p.x} cy={p.y} r={32} fill={c as string} opacity={0.42} filter="url(#choco-map-blob)" />
              })}
            </g>

            {hills.map((h, i) => (
              <g key={`h${i}`}>
                <circle cx={h.x} cy={h.y} r={h.rr} fill="#ffd7c6" opacity={0.24} />
                <circle cx={h.x - h.rr * 0.2} cy={h.y - h.rr * 0.2} r={h.rr * 0.5} fill="#fff8ee" opacity={0.32} />
                {h.trees.map((t, k) => (
                  <circle key={k} cx={t.x} cy={t.y} r={1.5} fill="#9bd47a" stroke="#5a8a3c" strokeWidth={0.5} />
                ))}
              </g>
            ))}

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
            {lollies.map((l, i) => (
              <circle key={`lp${i}`} cx={l.x} cy={l.y} r={1.5} fill={l.c} stroke="#fff8ee" strokeWidth={0.6} />
            ))}

            <path d={riverPath} fill="none" stroke="#2f1608" strokeWidth={5.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.3} filter="url(#choco-map-blur)" />
            <path d={riverPath} fill="none" stroke="#5a3018" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
            <path d={riverPath} fill="none" stroke="#c9873c" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />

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

            <g transform={`translate(${spawn.x} ${spawn.y})`}>
              <circle r={6} fill="none" stroke="#e0688f" strokeWidth={1} strokeDasharray="2 2.4" />
              <path d="M-3.6,-3.6 L3.6,3.6 M-3.6,3.6 L3.6,-3.6" stroke="#cf4f7d" strokeWidth={2} strokeLinecap="round" />
            </g>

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

            {ambientLandmarks.map((a) => {
              const p = worldToMap(a.position[0], a.position[1])
              return (
                <g key={a.id} transform={`translate(${p.x} ${p.y}) scale(0.72)`} filter="url(#choco-map-soft)">
                  <Glyph id={a.id} fill="#fff8ec" stroke="#b9782f" />
                </g>
              )
            })}

            {SUGAR_STARS.filter((s) => !stars.includes(s.id)).map((star) => {
              const p = worldToMap(star.x, star.z)
              return (
                <g key={`star-${star.id}`} transform={`translate(${p.x} ${p.y})`} filter="url(#choco-map-soft)">
                  <title>{`${star.label}: ${star.clue}`}</title>
                  <circle r={5.4} fill="#fff8ec" opacity={0.78} />
                  <polygon
                    points={MAP_STAR_POINTS}
                    fill="#f4c451"
                    stroke="#9a5b13"
                    strokeWidth={0.85}
                    strokeLinejoin="round"
                    className="choco-map-star-twinkle"
                  />
                </g>
              )
            })}

            {waypointId && (
              <line
                ref={waypointLineRef}
                stroke="#e0688f"
                strokeWidth={1.6}
                strokeDasharray="3 3"
                strokeLinecap="round"
                opacity={0.85}
              />
            )}

            {/* Interactive section landmarks — click to set/clear waypoint beacon */}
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
              const isWaypoint = d.id === waypointId
              const c = DOT_COLOR[d.id]
              return (
                <g
                  key={d.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => toggleWaypoint(d.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Set waypoint to ${d.label}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleWaypoint(d.id)
                    }
                  }}
                >
                  <line x1={p.x} y1={p.y} x2={lx} y2={ly} stroke={c} strokeWidth={0.75} opacity={0.4} />
                  {(isNear || isWaypoint) && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isWaypoint ? 11.5 : 10}
                      fill="none"
                      stroke={isWaypoint ? '#e0688f' : c}
                      strokeWidth={isWaypoint ? 1.8 : 1.5}
                      className="minimap-near-ring"
                    />
                  )}
                  {isVisited && <circle cx={p.x} cy={p.y} r={9} fill={c} opacity={0.16} />}
                  <g transform={`translate(${p.x} ${p.y}) scale(0.92)`} filter="url(#choco-map-soft)">
                    <Glyph id={d.id} fill={isVisited ? c : '#fff8ec'} stroke={isVisited ? '#fff6ec' : c} />
                  </g>
                  <foreignObject x={boxX} y={ly - LABEL_H / 2} width={LABEL_W} height={LABEL_H}>
                    <div
                      className={`minimap-label${isNear ? ' minimap-label-near' : ''}${isWaypoint ? ' minimap-label-waypoint' : ''}`}
                      style={{ color: c, textAlign: anchor === 'middle' ? 'center' : anchor }}
                    >
                      {SHORT[d.id] ?? d.label}
                      {isVisited && <span className="minimap-label-check">✓</span>}
                    </div>
                  </foreignObject>
                </g>
              )
            })}

            {/* Peppermint compass rose — rotated by SPAWN_YAW so N matches +Z North */}
            <g transform={`translate(${COMPASS.x} ${COMPASS.y})`} filter="url(#choco-map-soft)">
              <circle r={13} fill="#fff8ec" stroke="#d99a4e" strokeWidth={1.4} />
              <g transform={`rotate(${NORTH_DEG})`}>
                {compassWedges.map((w, i) => (
                  <path key={i} d={w.d} fill={w.fill} opacity={0.5} />
                ))}
                <path d="M0,-12 L2.6,-2 L0,0 L-2.6,-2 Z" fill="#e14a41" />
                <path d="M0,12 L2.6,2 L0,0 L-2.6,2 Z" fill="#5a3018" />
                <circle r={2.4} fill="#fff8ec" stroke="#e0688f" strokeWidth={1} />
              </g>
              <text x={northLabelX} y={northLabelY} textAnchor="middle" className="choco-map-compass-label">
                N
              </text>
            </g>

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

          <div className="minimap-progress choco-map-stats">
            <span>
              {visited.length}/{sections.length} landmarks
            </span>
            <span>·</span>
            <span>
              ✦ {stars.length}/{totalStars} stars
            </span>
          </div>

          <div className="choco-map-star-clue" ref={starClueRef}>
            ✦ Follow the golden beams!
          </div>

          {activeWaypoint ? (
            <div className="choco-map-waypoint-bar">
              <span className="choco-map-waypoint-name">
                Beacon: {SHORT[activeWaypoint.id] ?? activeWaypoint.label}
              </span>
              {visited.includes(activeWaypoint.id) && (
                <button
                  type="button"
                  className="choco-map-action-btn"
                  onClick={() => {
                    hopToDistrict(activeWaypoint.id)
                    setWaypoint(null)
                    if (compact) setMobileMapOpen(false)
                  }}
                >
                  Hop Here
                </button>
              )}
              <button
                type="button"
                className="choco-map-clear-btn"
                onClick={() => setWaypoint(null)}
              >
                Clear
              </button>
            </div>
          ) : (
            <div className="choco-map-tip">Click any landmark icon to pin a beacon</div>
          )}
        </div>
      )}
    </>
  )
}
