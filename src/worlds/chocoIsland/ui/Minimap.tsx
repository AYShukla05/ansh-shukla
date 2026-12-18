import { useEffect, useMemo, useRef, useState } from 'react'
import { characterState } from '../characterState'
import { districts, ambientLandmarks, type SectionId } from '../districtLayout'
import { HARBOUR_CENTER, MOUNTAIN_CENTER, SPAWN_YAW, SPAWN_POINT } from '../islandConfig'
import { islandOutline } from '../terrainHeight'
import { riverCurve } from '../riverPath'
import { mainPathCurve } from '../pathNetwork'
import { bridges } from '../bridgeLayout'
import { HARBOUR_PROJECT_STOPS } from '../harbourLayout'
import { mountainTrailMapPoints } from '../mountainTrailLayout'
import { glideState, glideToDistrict, glideToProjectShip, glideToSpot } from '../navigation'
import { useChocoStore } from '../chocoStore'
import { useGameStore } from '../../../store/useGameStore'
import { sections } from '../../../content/sections'

// Crisp 5-point star marker (bold gold with cocoa outline)
const MAP_STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 === 0 ? 8.2 : 3.6
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2
  return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`
}).join(' ')

const SCALE = 0.44
const cosSpawn = Math.cos(SPAWN_YAW)
const sinSpawn = Math.sin(SPAWN_YAW)
const NORTH_DEG = (SPAWN_YAW * 180) / Math.PI

/** Projects world (x, z) into map space oriented so UP matches SPAWN_YAW. */
function worldToMap(x: number, z: number) {
  const rx = x * cosSpawn - z * sinSpawn
  const rz = x * sinSpawn + z * cosSpawn
  return { x: -rx * SCALE, y: -rz * SCALE }
}

const toPath = (pts: { x: number; y: number }[], close = true) =>
  'M' + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L') + (close ? 'Z' : '')

// Clear portfolio section labels shown directly on the map plates
const SECTION_LABEL: Record<string, string> = {
  about: 'About',
  skills: 'Skills',
  project: 'Projects',
  experience: 'Experience',
  education: 'Education',
  contact: 'Contact',
}

// High-contrast, saturated medallion/border inks (>= 4.5:1 against warm white)
const ACCENT_COLOR: Record<string, string> = {
  about: '#b91c1c',
  skills: '#9a4a12',
  project: '#8f5600',
  experience: '#1f6b3b',
  education: '#6b21a8',
  contact: '#a81e59',
}

// Non-overlapping label plate center offsets relative to each projected marker
const LABEL_OFFSET: Record<string, { dx: number; dy: number }> = {
  about: { dx: 6, dy: -23 },
  contact: { dx: 0, dy: -23 },
  skills: { dx: 4, dy: 23 },
  project: { dx: 0, dy: -23 },
  experience: { dx: -8, dy: 23 },
  education: { dx: 0, dy: 24 },
}

const PLATE_H = 20

function estimatePlateWidth(text: string): number {
  return Math.max(50, Math.round(text.length * 7.6 + 16))
}

function parseNearId(rawId: string | null): { sectionId: string | null; projectTitle: string | null } {
  if (!rawId) return { sectionId: null, projectTitle: null }
  const sep = rawId.indexOf('::')
  if (sep === -1) return { sectionId: rawId, projectTitle: null }
  return { sectionId: rawId.slice(0, sep), projectTitle: rawId.slice(sep + 2) }
}

function Glyph({ id, stroke }: { id: string; stroke: string }) {
  switch (id) {
    case 'about':
      return (
        <g stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path d="M-5.5,-0.5 L0,-5.5 L5.5,-0.5" />
          <path d="M-4,-1.2 L-4,4.8 L4,4.8 L4,-1.2" />
        </g>
      )
    case 'skills':
      return (
        <g stroke={stroke} strokeWidth={1.5} fill="none">
          <circle r={2.4} />
          <path d="M0,-5.5 V-3.6 M0,3.6 V5.5 M-5.5,0 H-3.6 M3.6,0 H5.5 M-3.9,-3.9 L-2.6,-2.6 M2.6,2.6 L3.9,3.9 M3.9,-3.9 L2.6,-2.6 M-2.6,2.6 L-3.9,3.9" strokeLinecap="round" />
        </g>
      )
    case 'project':
      return (
        <g stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path d="M-5.2,2.2 L5.2,2.2 L3.4,5 L-3.4,5 Z" />
          <path d="M-0.4,2.2 L-0.4,-5.2 L4.4,-0.6 L-0.4,-0.2" />
        </g>
      )
    case 'experience':
      return (
        <g stroke={stroke} strokeWidth={1.7} strokeLinecap="round" fill="none">
          <path d="M0,5.2 C-2.8,2 2.8,-0.5 0,-4.8" />
          <path d="M0,-0.6 Q3.4,-1.6 4.4,-4" />
          <path d="M0,2.2 Q-3.4,1.2 -4.4,-1.2" />
        </g>
      )
    case 'education':
      return (
        <g stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path d="M-4,0.6 L4,0.6 L2.7,5.2 L-2.7,5.2 Z" />
          <path d="M-4.6,0.6 Q-4.6,-4.2 0,-4.2 Q4.6,-4.2 4.6,0.6" />
          <circle cx={0} cy={-5.4} r={1.1} fill={stroke} stroke="none" />
        </g>
      )
    case 'contact':
      return (
        <g stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path d="M-4.6,5 L-4.6,-2.2 L-2.4,-2.2 L-2.4,-4.2 L-0.6,-4.2 L-0.6,-2.2 L0.6,-2.2 L0.6,-4.2 L2.4,-4.2 L2.4,-2.2 L4.6,-2.2 L4.6,5 Z" />
          <path d="M-1.2,5 L-1.2,2.2 L1.2,2.2 L1.2,5" />
        </g>
      )
    case 'windmill':
      return (
        <g stroke={stroke} strokeWidth={1.5} strokeLinecap="round">
          <line x1={0} y1={-0.5} x2={0} y2={6.5} />
          <line x1={-4.6} y1={-4.6} x2={4.6} y2={4.6} />
          <line x1={4.6} y1={-4.6} x2={-4.6} y2={4.6} />
        </g>
      )
    default:
      return <circle r={3} fill={stroke} />
  }
}

function MobileCompassBar() {
  const visited = useGameStore((s) => s.visitedSectionIds)
  const glideLabel = useChocoStore((s) => s.glideLabel)
  const mobileMapOpen = useChocoStore((s) => s.mobileMapOpen)
  const setMobileMapOpen = useChocoStore((s) => s.setMobileMapOpen)
  const arrowRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const px = characterState.position.x
      const pz = characterState.position.z
      if (glideState.active && arrowRef.current && labelRef.current) {
        const dx = glideState.tx - px
        const dz = glideState.tz - pz
        const worldAngle = Math.atan2(dx, dz)
        const relDeg = ((worldAngle - characterState.yaw) * 180) / Math.PI
        arrowRef.current.style.transform = `rotate(${-relDeg}deg)`
        labelRef.current.textContent = `Gliding · ${glideLabel ?? glideState.label}`
      } else {
        let target: (typeof districts)[number] | undefined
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
        if (target && arrowRef.current && labelRef.current) {
          const dx = target.position[0] - px
          const dz = target.position[1] - pz
          const dist = Math.round(Math.hypot(dx, dz))
          const worldAngle = Math.atan2(dx, dz)
          const relDeg = ((worldAngle - characterState.yaw) * 180) / Math.PI
          arrowRef.current.style.transform = `rotate(${-relDeg}deg)`
          labelRef.current.textContent = `${SECTION_LABEL[target.id] ?? target.label} · ${dist}m`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visited, glideLabel])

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

const COMPACT_MAP_QUERY = '(max-width: 640px), (max-height: 460px)'

function useCompactMap(): boolean {
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(COMPACT_MAP_QUERY).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia(COMPACT_MAP_QUERY)
    const update = () => setCompact(mq.matches)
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
  const glideLineRef = useRef<SVGLineElement>(null)
  const starClueRef = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState(false)

  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const garagePortalOpen = useGameStore((s) => s.garagePortalOpen)

  const gliding = useChocoStore((s) => s.gliding)
  const sugarStars = useChocoStore((s) => s.sugarStars)
  const stars = useChocoStore((s) => s.collectedStars)
  const totalStars = useChocoStore((s) => s.totalStars)
  const mobileMapOpen = useChocoStore((s) => s.mobileMapOpen)
  const setMobileMapOpen = useChocoStore((s) => s.setMobileMapOpen)
  const expanded = useChocoStore((s) => s.mapExpanded)
  const setExpanded = useChocoStore((s) => s.setMapExpanded)
  const portalOpen = useChocoStore((s) => s.portalOpen)
  const compact = useCompactMap()

  useEffect(() => {
    if (expanded) setCollapsed(false)
  }, [expanded])

  // Toggle expanded map with M (and close with Escape) when no dialog is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return
      }
      if (openSectionId || garagePortalOpen || portalOpen) return
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        if (compact) {
          setMobileMapOpen(!useChocoStore.getState().mobileMapOpen)
        } else {
          setCollapsed(false)
          setExpanded(!useChocoStore.getState().mapExpanded)
        }
      } else if (e.key === 'Escape') {
        if (expanded) {
          e.preventDefault()
          setExpanded(false)
        } else if (compact && useChocoStore.getState().mobileMapOpen) {
          e.preventDefault()
          setMobileMapOpen(false)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [compact, expanded, openSectionId, garagePortalOpen, portalOpen, setExpanded, setMobileMapOpen])

  const geometry = useMemo(() => {
    const rawCoast = islandOutline(96).map(([x, z]) => worldToMap(x, z))
    const sandPts = rawCoast.map((p) => ({ x: p.x * 1.045, y: p.y * 1.045 }))
    const riverPts = riverCurve.getSpacedPoints(64).map((p) => worldToMap(p.x, p.z))
    const trailPts = mainPathCurve.getSpacedPoints(180).map((p) => worldToMap(p.x, p.z))
    const mtnTrailPts = mountainTrailMapPoints.map(([x, z]) => worldToMap(x, z))
    const mtn = worldToMap(MOUNTAIN_CENTER[0], MOUNTAIN_CENTER[1])
    const spawn = worldToMap(SPAWN_POINT[0], SPAWN_POINT[1])
    const harbourBase = worldToMap(HARBOUR_CENTER[0], HARBOUR_CENTER[1])
    const harbourShips = HARBOUR_PROJECT_STOPS.map((s) => ({
      id: s.id,
      title: s.projectTitle,
      ...worldToMap(s.position[0], s.position[1]),
    }))

    // Fit viewBox tightly around coastline, harbour pier, and all label plates
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    const include = (x: number, y: number, padX = 0, padY = 0) => {
      if (x - padX < minX) minX = x - padX
      if (x + padX > maxX) maxX = x + padX
      if (y - padY < minY) minY = y - padY
      if (y + padY > maxY) maxY = y + padY
    }

    for (const p of sandPts) include(p.x, p.y, 4, 4)
    for (const p of mtnTrailPts) include(p.x, p.y, 4, 4)
    for (const s of harbourShips) include(s.x, s.y, 10, 10)
    include(mtn.x, mtn.y, 16, 16)
    include(spawn.x, spawn.y, 14, 14)

    for (const d of districts) {
      const p = worldToMap(d.position[0], d.position[1])
      const off = LABEL_OFFSET[d.id] ?? { dx: 0, dy: -22 }
      const maxW = estimatePlateWidth(`${SECTION_LABEL[d.id] ?? d.label} ✓`)
      include(p.x, p.y, 14, 14)
      include(p.x + off.dx, p.y + off.dy, maxW / 2 + 4, PLATE_H / 2 + 4)
    }

    const pad = 10
    minX = Math.floor(minX - pad)
    minY = Math.floor(minY - pad)
    const width = Math.ceil(maxX + pad - minX)
    const height = Math.ceil(maxY + pad - minY)

    return {
      coastPath: toPath(rawCoast),
      sandPath: toPath(sandPts),
      riverPath: toPath(riverPts, false),
      trailPath: toPath(trailPts, true),
      mtnTrailPath: toPath(mtnTrailPts, false),
      harbourPierPath: toPath([harbourBase, ...harbourShips], false),
      harbourShips,
      mtn,
      spawn,
      minX,
      minY,
      width,
      height,
      viewBox: `${minX} ${minY} ${width} ${height}`,
      compass: { x: minX + width - 22, y: minY + height - 22 },
    }
  }, [])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const px = characterState.position.x
      const pz = characterState.position.z
      const p = worldToMap(px, pz)
      if (markerRef.current) {
        const deg = (-(characterState.yaw - SPAWN_YAW) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)})`)
      }
      if (glideLineRef.current && glideState.active) {
        const tp = worldToMap(glideState.tx, glideState.tz)
        glideLineRef.current.setAttribute('x1', p.x.toFixed(1))
        glideLineRef.current.setAttribute('y1', p.y.toFixed(1))
        glideLineRef.current.setAttribute('x2', tp.x.toFixed(1))
        glideLineRef.current.setAttribute('y2', tp.y.toFixed(1))
      }
      if (starClueRef.current) {
        const remaining = sugarStars.filter((s) => !stars.includes(s.id))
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
          const clueText = `★ Star (${Math.round(bestDist)}m): ${nearest.clue}`
          starClueRef.current.textContent = clueText
          starClueRef.current.title = clueText
        } else {
          const doneText = '★ All Sugar Stars found — +20% speed active!'
          starClueRef.current.textContent = doneText
          starClueRef.current.title = doneText
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [gliding, stars, sugarStars])

  const { sectionId: nearSectionId, projectTitle: nearProjectTitle } = parseNearId(nearId)
  const near = nearSectionId ? districts.find((d) => d.id === nearSectionId) : undefined
  const visitedCount = visited.filter((id) => sections.some((s) => s.id === id)).length
  const isExpandedDesktop = expanded && !compact
  const isExpandedMap = isExpandedDesktop || (compact && mobileMapOpen)
  const showDesktopChip = !compact && collapsed && !expanded
  const showMapCard = compact ? mobileMapOpen : !collapsed || expanded
  const northLabelX = Math.sin(SPAWN_YAW) * 14.5
  const northLabelY = -Math.cos(SPAWN_YAW) * 14.5 + 3

  const closeExpandedMap = () => {
    setExpanded(false)
    if (compact) setMobileMapOpen(false)
  }

  const glideToSection = (id: SectionId) => {
    glideToDistrict(id)
    closeExpandedMap()
  }

  const glideToMountain = (spot: 'trail' | 'summit') => {
    glideToSpot(spot)
    closeExpandedMap()
  }

  const glideToShip = (title: string) => {
    glideToProjectShip(title)
    closeExpandedMap()
  }

  return (
    <>
      {compact && <MobileCompassBar />}
      {showDesktopChip && (
        <div className="choco-map-collapsed-chip" role="region" aria-label="Bonbon Isle progress">
          <span className="choco-map-heading">Bonbon Isle</span>
          <span title="Portfolio sections visited">
            {visitedCount}/{sections.length}
          </span>
          <span className="choco-map-counter-sep" aria-hidden="true">·</span>
          <span className="choco-map-star-count" title="Sugar Stars collected">
            ★ {stars.length}/{totalStars}
          </span>
          <button
            type="button"
            className="choco-map-collapsed-btn"
            onClick={() => setCollapsed(false)}
            aria-label="Show minimap"
            title="Show minimap (M to expand)"
          >
            Map
          </button>
        </div>
      )}
      {isExpandedMap && (
        <div
          className="choco-map-backdrop"
          onClick={closeExpandedMap}
          aria-hidden="true"
        />
      )}
      {showMapCard && (
        <div
          className={`minimap minimap--choco${compact ? ' minimap--choco-mobile' : ''}${isExpandedDesktop ? ' is-expanded' : ''}`}
          role={isExpandedMap ? 'dialog' : 'region'}
          aria-label="Bonbon Isle map"
        >
          <div className="choco-map-header">
            <span className="choco-map-heading">{isExpandedMap ? 'Bonbon Isle' : 'Map'}</span>
            <div className="choco-map-counters">
              <span title="Portfolio sections visited">
                {visitedCount}/{sections.length}
              </span>
              <span className="choco-map-counter-sep" aria-hidden="true">·</span>
              <span className="choco-map-star-count" title="Sugar Stars collected">
                ★{stars.length}/{totalStars}
              </span>
              {!compact && !isExpandedDesktop && (
                <>
                  <button
                    type="button"
                    className="choco-map-expand-btn"
                    onClick={() => setExpanded(true)}
                    aria-label="Expand map"
                    title="Expand map & Express Glide (M)"
                  >
                    Expand
                  </button>
                  <button
                    type="button"
                    className="choco-map-expand-btn"
                    onClick={() => setCollapsed(true)}
                    aria-label="Hide minimap"
                    title="Hide minimap"
                  >
                    Hide
                  </button>
                </>
              )}
              {isExpandedMap && (
                <button
                  type="button"
                  className="choco-map-expand-btn"
                  onClick={closeExpandedMap}
                  aria-label="Close map"
                  title="Close map (Esc)"
                >
                  Close
                </button>
              )}
            </div>
          </div>

          {near && (
            <div className="choco-map-nearby" style={{ borderColor: ACCENT_COLOR[near.id] }}>
              <span className="choco-map-nearby-dot" style={{ background: ACCENT_COLOR[near.id] }} />
              <span>
                {nearProjectTitle ? `${near.label} · ${nearProjectTitle}` : near.label}
              </span>
            </div>
          )}

          <svg className="choco-minimap-svg" viewBox={geometry.viewBox}>
            <defs>
              <clipPath id="choco-map-island">
                <path d={geometry.coastPath} />
              </clipPath>
              <radialGradient id="choco-map-ocean" cx="50%" cy="46%" r="74%">
                <stop offset="0%" stopColor="#dcf4fa" />
                <stop offset="65%" stopColor="#9cdbec" />
                <stop offset="100%" stopColor="#6dc3db" />
              </radialGradient>
            </defs>

            {/* Calm aqua ocean */}
            <rect
              x={geometry.minX}
              y={geometry.minY}
              width={geometry.width}
              height={geometry.height}
              fill="url(#choco-map-ocean)"
            />

            {/* Sandy shoreline rim & crisp warm-ivory island silhouette */}
            <path d={geometry.sandPath} fill="#f7e2c4" stroke="#fffaf2" strokeWidth={1.6} strokeLinejoin="round" />
            <path d={geometry.coastPath} fill="#fff9f0" stroke="#c8829e" strokeWidth={2.2} strokeLinejoin="round" />

            {/* Subtle, calm pastel frosting zones (no heavy blur) */}
            <g clipPath="url(#choco-map-island)" opacity={0.28}>
              <ellipse cx={geometry.mtn.x + 12} cy={geometry.mtn.y + 8} rx={68} ry={56} fill="#ffb8ce" />
              <ellipse cx={-30} cy={55} rx={66} ry={52} fill="#a9e2c4" />
              <ellipse cx={45} cy={12} rx={62} ry={54} fill="#ffd5ad" />
            </g>

            {/* Golden cookie loop trail — crisp casing + solid warm biscuit fill */}
            <path
              d={geometry.trailPath}
              fill="none"
              stroke="#fffdf9"
              strokeWidth={7.2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={geometry.trailPath}
              fill="none"
              stroke="#d48c34"
              strokeWidth={3.8}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Project Harbour pier & berthed ships */}
            <path
              d={geometry.harbourPierPath}
              fill="none"
              stroke="#7c4a1e"
              strokeWidth={4.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={geometry.harbourPierPath}
              fill="none"
              stroke="#e5bd85"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {geometry.harbourShips.map((ship) => (
              <g
                key={ship.id}
                className="choco-map-landmark"
                transform={`translate(${ship.x.toFixed(1)} ${ship.y.toFixed(1)})`}
                onClick={() => glideToShip(ship.title)}
                role="button"
                tabIndex={0}
                aria-label={`${ship.title} — click to glide`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    glideToShip(ship.title)
                  }
                }}
              >
                <title>{`${ship.title} — click to glide`}</title>
                <circle r={4.2} fill={nearId === ship.id ? '#db2777' : '#fffdf9'} stroke="#8f5600" strokeWidth={1.6} />
              </g>
            ))}

            {/* Chocolate river */}
            <path
              d={geometry.riverPath}
              fill="none"
              stroke="#fff8ee"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.7}
            />
            <path
              d={geometry.riverPath}
              fill="none"
              stroke="#5a3018"
              strokeWidth={4.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={geometry.riverPath}
              fill="none"
              stroke="#c4833b"
              strokeWidth={1.1}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.7}
            />

            {/* Auto-placed wafer bridges */}
            {bridges.map((b, i) => {
              const p = worldToMap(b.x, b.z)
              const deg = (-(b.yaw - SPAWN_YAW) * 180) / Math.PI
              return (
                <g key={`b${i}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
                  <rect x={-6.5} y={-3} width={13} height={6} rx={1.8} fill="#e0b57c" stroke="#5a3018" strokeWidth={1.2} />
                </g>
              )
            })}

            {/* Arrival Station / Start marker */}
            <g transform={`translate(${geometry.spawn.x.toFixed(1)} ${geometry.spawn.y.toFixed(1)})`}>
              <title>Arrival Station (Start)</title>
              <circle r={6.8} fill="#fffdf9" stroke="#a81e59" strokeWidth={1.8} />
              <text x={0} y={3.4} textAnchor="middle" className="choco-map-spawn-glyph">
                S
              </text>
            </g>

            {/* Cake Mountain spiral climb boardwalk (click trail to glide to trailhead) */}
            <g
              className="choco-map-landmark"
              onClick={() => glideToMountain('trail')}
              role="button"
              tabIndex={0}
              aria-label="Cake Mountain Trail — click to glide to trailhead"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  glideToMountain('trail')
                }
              }}
            >
              <title>Cake Mountain Trail — click to glide</title>
              <path
                d={geometry.mtnTrailPath}
                fill="none"
                stroke="transparent"
                strokeWidth={9}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={geometry.mtnTrailPath}
                fill="none"
                stroke="#fffdf9"
                strokeWidth={4.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={geometry.mtnTrailPath}
                fill="none"
                stroke="#cf4f7d"
                strokeWidth={2}
                strokeDasharray="3.2 2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Cake Mountain cherry silhouette (click summit to glide straight up) */}
            <g
              className="choco-map-landmark"
              transform={`translate(${geometry.mtn.x.toFixed(1)} ${geometry.mtn.y.toFixed(1)})`}
              onClick={() => glideToMountain('summit')}
              role="button"
              tabIndex={0}
              aria-label="Cherry Summit — click to glide"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  glideToMountain('summit')
                }
              }}
            >
              <title>Cherry Summit — click to glide</title>
              <ellipse cy={4} rx={12} ry={6.8} fill="#e57ca3" stroke="#fffaf2" strokeWidth={1.4} />
              <ellipse cy={0} rx={8.8} ry={5} fill="#f6b2c9" stroke="#fffaf2" strokeWidth={1.2} />
              <ellipse cy={-3.6} rx={5.4} ry={3.2} fill="#fffdf9" stroke="#d96b94" strokeWidth={1.1} />
              <circle cx={0.6} cy={-8.2} r={2.4} fill="#dc2626" stroke="#fffdf9" strokeWidth={1} />
            </g>

            {/* Subtle Candy Windmill marker */}
            {ambientLandmarks.map((a) => {
              const p = worldToMap(a.position[0], a.position[1])
              return (
                <g key={a.id} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
                  <title>{a.label}</title>
                  <circle r={6.8} fill="#fffdf9" stroke="#a16227" strokeWidth={1.2} opacity={0.92} />
                  <g transform="scale(0.68)">
                    <Glyph id={a.id} stroke="#854d1a" />
                  </g>
                </g>
              )
            })}

            {/* Randomized Sugar Stars — bold gold with thick cocoa border */}
            {sugarStars
              .filter((s) => !stars.includes(s.id))
              .map((star) => {
                const p = worldToMap(star.x, star.z)
                return (
                  <g
                    key={`star-${star.id}-${star.x.toFixed(1)}`}
                    transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
                  >
                    <title>{`Sugar Star: ${star.clue}`}</title>
                    <circle r={9.2} fill="#fffdf9" opacity={0.94} />
                    <polygon
                      points={MAP_STAR_POINTS}
                      fill="#ffd426"
                      stroke="#7c2d12"
                      strokeWidth={1.7}
                      strokeLinejoin="round"
                      className="choco-map-star-twinkle"
                    />
                  </g>
                )
              })}

            {/* Live Express Sugar-Glide flight-path line */}
            {gliding && (
              <line
                ref={glideLineRef}
                stroke="#db2777"
                strokeWidth={2.4}
                strokeDasharray="4.5 3.2"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}

            {/* Interactive portfolio landmark medallions + crisp native SVG label plates */}
            {districts.map((d) => {
              const p = worldToMap(d.position[0], d.position[1])
              const off = LABEL_OFFSET[d.id] ?? { dx: 0, dy: -22 }
              const lx = p.x + off.dx
              const ly = p.y + off.dy
              const isVisited = visited.includes(d.id)
              const isNear = nearSectionId === d.id
              const accent = ACCENT_COLOR[d.id]
              const sectionName = SECTION_LABEL[d.id] ?? d.label
              const plateText = isVisited ? `${sectionName} ✓` : sectionName
              const plateW = estimatePlateWidth(plateText)

              return (
                <g
                  key={d.id}
                  className="choco-map-landmark"
                  onClick={() => glideToSection(d.id)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${sectionName} (${d.label})${isVisited ? ', visited' : ''} — click to glide`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      glideToSection(d.id)
                    }
                  }}
                >
                  <title>{`${sectionName} · ${d.label}${isVisited ? ' (Visited)' : ''} — click to glide`}</title>
                  <line x1={p.x} y1={p.y} x2={lx} y2={ly} stroke={accent} strokeWidth={1.4} opacity={0.65} />

                  {isNear && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={14.5}
                      fill="none"
                      stroke={accent}
                      strokeWidth={2.2}
                      className="minimap-near-ring"
                    />
                  )}

                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={10.2}
                    fill={isVisited ? accent : '#fffdf9'}
                    stroke={isVisited ? '#fffdf9' : accent}
                    strokeWidth={2.2}
                  />
                  <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(0.9)`}>
                    <Glyph id={d.id} stroke={isVisited ? '#fffdf9' : accent} />
                  </g>

                  <rect
                    x={lx - plateW / 2}
                    y={ly - PLATE_H / 2}
                    width={plateW}
                    height={PLATE_H}
                    rx={6}
                    fill={isNear ? '#fef3c7' : '#fffdf9'}
                    stroke={accent}
                    strokeWidth={isNear ? 1.9 : 1.4}
                  />
                  <text
                    x={lx}
                    y={ly + 4.1}
                    textAnchor="middle"
                    className="choco-map-plate-text"
                  >
                    {sectionName}
                    {isVisited && <tspan className="choco-map-plate-check"> ✓</tspan>}
                  </text>
                </g>
              )
            })}

            {/* Player marker rendered on top (non-blocking) with facing cone + high-contrast arrow */}
            <g ref={markerRef} pointerEvents="none">
              <path d="M0,0 L-12,-28 A30,30 0 0 1 12,-28 Z" fill="#db2777" opacity={0.28} />
              <circle r={9} fill="#ffffff" opacity={0.95} />
              <polygon points="0,-10.5 7.2,7.2 0,3.8 -7.2,7.2" fill="#db2777" stroke="#500724" strokeWidth={1.6} strokeLinejoin="round" />
            </g>

            {/* Compact compass rose tucked into bottom-right ocean corner */}
            <g transform={`translate(${geometry.compass.x} ${geometry.compass.y})`}>
              <circle r={11.5} fill="#fffdf9" stroke="#b9782f" strokeWidth={1.4} />
              <g transform={`rotate(${NORTH_DEG})`}>
                <path d="M0,-9.5 L2.5,-1 L0,0.5 L-2.5,-1 Z" fill="#dc2626" />
                <path d="M0,9.5 L2.5,1 L0,-0.5 L-2.5,1 Z" fill="#5a3018" />
                <circle r={1.8} fill="#fffdf9" stroke="#5a3018" strokeWidth={0.9} />
              </g>
              <text x={northLabelX} y={northLabelY} textAnchor="middle" className="choco-map-compass-label">
                N
              </text>
            </g>
          </svg>

          <div className="choco-map-star-clue" ref={starClueRef}>
            ★ Follow the glowing gold &amp; berry sky beams!
          </div>

          {isExpandedMap && (
            <div className="choco-map-quickjump" role="group" aria-label="Glide to portfolio section">
              {districts.map((d) => {
                const isVisited = visited.includes(d.id)
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={`choco-map-quickjump-btn${isVisited ? ' is-visited' : ''}`}
                    onClick={() => glideToSection(d.id)}
                    title={`Glide to ${SECTION_LABEL[d.id] ?? d.label} (${d.label})`}
                  >
                    <span className="choco-map-quickjump-dot" style={{ background: ACCENT_COLOR[d.id] }} aria-hidden="true" />
                    <span>{SECTION_LABEL[d.id] ?? d.label}</span>
                    {isVisited && <span className="choco-map-quickjump-check" aria-label="visited">✓</span>}
                  </button>
                )
              })}
              <button
                type="button"
                className="choco-map-quickjump-btn is-scenic"
                onClick={() => glideToMountain('trail')}
                title="Glide to the Cake Mountain spiral trailhead"
              >
                <span className="choco-map-quickjump-dot" style={{ background: '#e0688f' }} aria-hidden="true" />
                <span>Mountain Trail</span>
              </button>
              <button
                type="button"
                className="choco-map-quickjump-btn is-scenic"
                onClick={() => glideToMountain('summit')}
                title="Glide straight to the Cherry Summit Overlook"
              >
                <span className="choco-map-quickjump-dot" style={{ background: '#dc2626' }} aria-hidden="true" />
                <span>Cherry Summit</span>
              </button>
            </div>
          )}

          {isExpandedMap && (
            <div className="choco-map-tip">
              {isExpandedDesktop
                ? 'Click any landmark to glide there · M or Esc to close'
                : 'Tap any landmark to glide there'}
            </div>
          )}
        </div>
      )}
    </>
  )
}
