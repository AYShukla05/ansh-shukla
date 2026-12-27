import { useEffect, useRef, useState } from 'react'
import { isTouchDevice } from '../../../input/touchState'
import { sections } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro, setCameraMode } from '../cameraMode'
import { districts } from '../districtLayout'
import { clearWalkTarget, elephantState, moveElephantToLandmark, resetElephantSpawn } from '../elephantState'
import { POOL_CENTER, PORTAL_GATE_POINT, SPAWN_POINT } from '../islandConfig'
import { getPeninsulaSvgPoints, OFFSHORE_ISLANDS } from '../peninsulaShape'
import { useRoyalStore } from '../royalStore'
import { SCENIC_VISTAS, type ScenicVista } from '../scenicVistas'
import { getAutoRideForPosition, getDolphinRideHeight, getFlightFloorHeight, getTerrainHeight, INDIA_RIVERS } from '../terrainHeight'
import { stopRoyalTour } from '../tour'

const SIZE = 256
const HALF = SIZE / 2
const SCALE = 0.56
const CX = HALF - 26
const CY = HALF + 1

function toMap(x: number, z: number) {
  return { x: CX + x * SCALE, y: CY + z * SCALE }
}

export function RoyalMinimap() {
  const markerRef = useRef<SVGGElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const mapExpanded = useRoyalStore((s) => s.mapExpanded)
  const setMapExpanded = useRoyalStore((s) => s.setMapExpanded)
  const portalOpen = useRoyalStore((s) => s.portalOpen)
  const [activeTab, setActiveTab] = useState<'pavilions' | 'vistas'>('pavilions')
  const [collapsed, setCollapsed] = useState(
    () => isTouchDevice() || (typeof window !== 'undefined' && window.innerWidth <= 768),
  )

  useEffect(() => {
    if (mapExpanded) setCollapsed(false)
  }, [mapExpanded])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (openSectionId || portalOpen) return
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        setCollapsed(false)
        setMapExpanded(!useRoyalStore.getState().mapExpanded)
      } else if (e.key === 'Escape' && mapExpanded) {
        e.preventDefault()
        setMapExpanded(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mapExpanded, openSectionId, portalOpen, setMapExpanded])

  useEffect(() => {
    if (collapsed && !mapExpanded) return
    let raf = 0
    const tick = () => {
      if (markerRef.current) {
        const p = toMap(elephantState.position.x, elephantState.position.z)
        const deg = (Math.atan2(Math.sin(elephantState.yaw), -Math.cos(elephantState.yaw)) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${deg})`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [collapsed, mapExpanded])

  const plazaPos = toMap(POOL_CENTER[0], POOL_CENTER[1])
  const portalPos = toMap(PORTAL_GATE_POINT[0], PORTAL_GATE_POINT[1])
  const spawnPos = toMap(SPAWN_POINT[0], SPAWN_POINT[1])
  const allVisited = visited.length >= sections.length
  const near = districts.find((d) => d.id === nearId)

  const jumpTo = (x: number, z: number, facingYaw: number, approachDist: number) => {
    stopRoyalTour(false)
    cancelArrivalIntro()
    moveElephantToLandmark(x, z, facingYaw, approachDist)
    const autoRide = getAutoRideForPosition(elephantState.position.x, elephantState.position.z)
    useRoyalStore.getState().setRideMode(autoRide)
    if (autoRide === 'peacock') {
      elephantState.position.y = getFlightFloorHeight(elephantState.position.x, elephantState.position.z)
    } else if (autoRide === 'dolphin') {
      elephantState.position.y = getDolphinRideHeight(0)
    }
    cameraModeState.snapPending = true
    useRoyalStore.getState().setActiveVista(null)
    setMapExpanded(false)
  }

  const jumpToVista = (v: ScenicVista) => {
    stopRoyalTour(false)
    cancelArrivalIntro()
    const autoRide = getAutoRideForPosition(v.elephantX, v.elephantZ)
    const targetY =
      autoRide === 'peacock'
        ? getFlightFloorHeight(v.elephantX, v.elephantZ)
        : autoRide === 'dolphin'
          ? getDolphinRideHeight(0)
          : getTerrainHeight(v.elephantX, v.elephantZ)
    elephantState.position.set(v.elephantX, targetY, v.elephantZ)
    elephantState.yaw = v.facingYaw
    elephantState.speed = 0
    clearWalkTarget()
    useRoyalStore.getState().setRideMode(autoRide)
    useRoyalStore.getState().addStamp(v.id)
    setCameraMode('follow')
    cameraModeState.orbitYaw = v.facingYaw
    cameraModeState.orbitPitch = v.orbitPitch
    cameraModeState.orbitDistance = v.orbitDistance
    cameraModeState.snapPending = true
    useRoyalStore.getState().setActiveVista(v)
    setMapExpanded(false)
  }

  if (collapsed && !mapExpanded) {
    return (
      <button
        type="button"
        className="royal-minimap-pill"
        onClick={() => setCollapsed(false)}
        aria-label="Open Bharat Atlas map"
      >
        Map · {visited.length}/{sections.length}
      </button>
    )
  }

  return (
    <>
      {mapExpanded && (
        <div className="royal-map-backdrop" onClick={() => setMapExpanded(false)} aria-hidden="true" />
      )}
      <div
        className={`royal-minimap${mapExpanded ? ' is-expanded' : ''}`}
        role={mapExpanded ? 'dialog' : 'region'}
        aria-label="Bharat Atlas Map"
      >
        <div className="royal-minimap-head">
          <span className="royal-minimap-title">
            {near ? near.landmark : allVisited ? `★ ${visited.length}/${sections.length} Explored` : `Bharat Atlas · ${visited.length}/${sections.length}`}
          </span>
          {!mapExpanded ? (
            <>
              <button type="button" className="royal-mini-btn" onClick={() => setMapExpanded(true)}>
                Expand
              </button>
              <button type="button" className="royal-mini-btn" onClick={() => setCollapsed(true)} aria-label="Collapse map">
                −
              </button>
            </>
          ) : (
            <button type="button" className="royal-mini-btn" onClick={() => setMapExpanded(false)}>
              Close
            </button>
          )}
        </div>

        <svg className="royal-minimap-svg" viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <defs>
            <clipPath id="bharat-land-clip">
              <polygon points={getPeninsulaSvgPoints(CX, SCALE, CY)} />
            </clipPath>
            <radialGradient id="bharat-ocean-grad" cx="46%" cy="54%" r="72%">
              <stop offset="0%" stopColor="#148090" />
              <stop offset="65%" stopColor="#0e6778" />
              <stop offset="100%" stopColor="#094a5c" />
            </radialGradient>
            {/* Lush base wash across plains & Deccan */}
            <linearGradient id="bharat-base-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#4c6b53" />
              <stop offset="28%" stopColor="#3c7344" />
              <stop offset="62%" stopColor="#2f6638" />
              <stop offset="100%" stopColor="#275c34" />
            </linearGradient>
            {/* Feathered Thar desert & Aravalli semi-arid transition */}
            <radialGradient id="bharat-thar-grad" cx="50%" cy="48%" r="50%">
              <stop offset="0%" stopColor="#dcb06e" stopOpacity="0.88" />
              <stop offset="46%" stopColor="#cca365" stopOpacity="0.62" />
              <stop offset="76%" stopColor="#948c55" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3c7344" stopOpacity="0" />
            </radialGradient>
            {/* Soft crystalline Rann of Kutch salt flat shimmer */}
            <radialGradient id="bharat-rann-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#eef2f6" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#d9ccb4" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#d9ccb4" stopOpacity="0" />
            </radialGradient>
            {/* Alpine rock & valley washes (never a solid white blanket!) */}
            <radialGradient id="bharat-himalaya-rock" cx="50%" cy="42%" r="54%">
              <stop offset="0%" stopColor="#7a8b99" stopOpacity="0.82" />
              <stop offset="52%" stopColor="#5e726b" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#3c7344" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-peak-snow" cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="#f4f8fc" stopOpacity="0.92" />
              <stop offset="45%" stopColor="#d5e2ee" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#7a8b99" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-arunachal-forest" cx="50%" cy="50%" r="52%">
              <stop offset="0%" stopColor="#2f5f47" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#2d633d" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#2d633d" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-central-forest" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1d562d" stopOpacity="0.68" />
              <stop offset="68%" stopColor="#276036" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#2f6638" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-ghats-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1c5a33" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#27633b" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#2f6638" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lakshadweep-lagoon" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.78" />
              <stop offset="62%" stopColor="#14b8a6" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0e6778" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-punjab-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#c9aa48" stopOpacity="0.78" />
              <stop offset="58%" stopColor="#729c49" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#3c7344" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bharat-gir-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#8fa04c" stopOpacity="0.78" />
              <stop offset="68%" stopColor="#5c7b3f" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#2f6638" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Surrounding Arabian Sea, Indian Ocean & Bay of Bengal (ONLY south of Sir Creek & Sundarbans!) */}
          <rect x={0} y={0} width={SIZE} height={SIZE} rx={10} fill="url(#bharat-ocean-grad)" />
          {/* Eurasian / South Asian continental landmass north of Gujarat & Bengal so map NEVER shows ocean on all sides */}
          <path
            d={`M 0 0 L ${SIZE} 0 L ${SIZE} ${toMap(240, -14).y} L ${toMap(176, -14).x} ${toMap(176, -14).y} Q ${toMap(122, -12).x} ${toMap(122, -12).y} ${toMap(90, -18).x} ${toMap(90, -18).y} L ${toMap(40, -24).x} ${toMap(40, -24).y} L ${toMap(-40, -30).x} ${toMap(-40, -30).y} Q ${toMap(-112, -32).x} ${toMap(-112, -32).y} 0 ${toMap(-112, -32).y} Z`}
            fill="#283834"
            opacity={0.96}
          />
          {/* Subtle continuous western desert, northern Tibetan/Himalayan plateau & NE hills outside India */}
          <ellipse cx={toMap(-145, -72).x} cy={toMap(-145, -72).y} rx={82 * SCALE} ry={40 * SCALE} fill="#b58d53" opacity={0.18} />
          <ellipse cx={toMap(-20, -210).x} cy={toMap(-20, -210).y} rx={195 * SCALE} ry={52 * SCALE} fill="#6b7a85" opacity={0.22} />
          <ellipse cx={toMap(205, -58).x} cy={toMap(205, -58).y} rx={76 * SCALE} ry={48 * SCALE} fill="#1f4732" opacity={0.28} />
          {/* Subtle sea labels strictly in open ocean */}
          <g fill="#bae6fd" fontSize="5.2" fontWeight="600" letterSpacing="0.8" opacity={0.45}>
            <text x={28} y={182} textAnchor="middle">ARABIAN</text>
            <text x={28} y={189} textAnchor="middle">SEA</text>
            <text x={208} y={182} textAnchor="middle">BAY OF</text>
            <text x={208} y={189} textAnchor="middle">BENGAL</text>
          </g>
          {/* Subtle bathymetry coastal glow along ocean peninsula */}
          <polygon
            points={getPeninsulaSvgPoints(CX, SCALE, CY)}
            fill="none"
            stroke="#1ca4b0"
            strokeWidth={11}
            strokeLinejoin="round"
            opacity={0.28}
          />
          {/* Rama Setu coral sandbar linking Rameswaram to Sri Lanka */}
          <line
            x1={toMap(11, 141).x}
            y1={toMap(11, 141).y}
            x2={toMap(25, 160).x}
            y2={toMap(25, 160).y}
            stroke="#e8cd97"
            strokeWidth={2.4}
            strokeDasharray="3 2"
          />
          {/* Official Sovereign Map of India landmass with golden sandy beach rim */}
          <polygon
            points={getPeninsulaSvgPoints(CX, SCALE, CY)}
            fill="url(#bharat-base-grad)"
            stroke="#e8cd97"
            strokeWidth={3.6}
            strokeLinejoin="round"
          />
          {/* Clipped organic terrain washes, feathered snow ridges & forests (no hard separating lines!) */}
          <g clipPath="url(#bharat-land-clip)">
            {/* Himalayan rocky mountain arc spanning J&K, POJK, Ladakh, Aksai Chin & Himachal */}
            <ellipse cx={toMap(-22, -162).x} cy={toMap(-22, -162).y} rx={68 * SCALE} ry={48 * SCALE} fill="url(#bharat-himalaya-rock)" />
            <ellipse cx={toMap(8, -138).x} cy={toMap(8, -138).y} rx={48 * SCALE} ry={28 * SCALE} fill="url(#bharat-himalaya-rock)" opacity={0.78} />
            {/* Snow strictly draped over the highest northern peak ridges */}
            <ellipse cx={toMap(-34, -184).x} cy={toMap(-34, -184).y} rx={24 * SCALE} ry={12 * SCALE} fill="url(#bharat-peak-snow)" />
            <ellipse cx={toMap(-8, -172).x} cy={toMap(-8, -172).y} rx={26 * SCALE} ry={11 * SCALE} fill="url(#bharat-peak-snow)" />
            <ellipse cx={toMap(14, -158).x} cy={toMap(14, -158).y} rx={19 * SCALE} ry={9 * SCALE} fill="url(#bharat-peak-snow)" />
            <ellipse cx={toMap(-2, -118).x} cy={toMap(-2, -118).y} rx={16 * SCALE} ry={8 * SCALE} fill="url(#bharat-peak-snow)" opacity={0.72} />
            {/* Subtle valley-green Kashmir & Himachal foothill pockets */}
            <ellipse cx={toMap(-28, -142).x} cy={toMap(-28, -142).y} rx={20 * SCALE} ry={14 * SCALE} fill="#3f6e49" opacity={0.45} />
            {/* Eastern Himalayas & Arunachal Pradesh: misty emerald valleys + sparse high snow caps */}
            <ellipse cx={toMap(162, -78).x} cy={toMap(162, -78).y} rx={58 * SCALE} ry={34 * SCALE} fill="url(#bharat-arunachal-forest)" />
            <ellipse cx={toMap(140, -96).x} cy={toMap(140, -96).y} rx={20 * SCALE} ry={8 * SCALE} fill="url(#bharat-peak-snow)" opacity={0.78} />
            <ellipse cx={toMap(176, -98).x} cy={toMap(176, -98).y} rx={22 * SCALE} ry={8 * SCALE} fill="url(#bharat-peak-snow)" opacity={0.72} />
            <ellipse cx={toMap(96, -84).x} cy={toMap(96, -84).y} rx={14 * SCALE} ry={8 * SCALE} fill="url(#bharat-peak-snow)" opacity={0.62} />
            {/* Punjab fertile five-river wheat & mustard plains */}
            <ellipse cx={toMap(-38, -114).x} cy={toMap(-38, -114).y} rx={26 * SCALE} ry={22 * SCALE} fill="url(#bharat-punjab-grad)" />
            {/* Feathered Thar Desert — strictly NORTH of Rann of Kutch (Rajasthan) */}
            <ellipse cx={toMap(-68, -72).x} cy={toMap(-68, -72).y} rx={34 * SCALE} ry={28 * SCALE} fill="url(#bharat-thar-grad)" />
            {/* Soft crystalline Rann of Kutch salt flat shimmer */}
            <ellipse cx={toMap(-94, -34).x} cy={toMap(-94, -34).y} rx={15 * SCALE} ry={9.5 * SCALE} fill="url(#bharat-rann-grad)" />
            {/* Gujarat Kathiawar & Gir golden-olive savanna (strictly SOUTH of Rann of Kutch) */}
            <ellipse cx={toMap(-80, 2).x} cy={toMap(-80, 2).y} rx={24 * SCALE} ry={17 * SCALE} fill="url(#bharat-gir-grad)" />
            {/* Deep emerald Central India Sal forest & Satpura belt */}
            <ellipse cx={toMap(24, -42).x} cy={toMap(24, -42).y} rx={48 * SCALE} ry={30 * SCALE} fill="url(#bharat-central-forest)" />
            {/* Western Ghats & Malabar lush coastal rainforest band */}
            <ellipse cx={toMap(-34, 62).x} cy={toMap(-34, 62).y} rx={24 * SCALE} ry={66 * SCALE} fill="url(#bharat-ghats-grad)" />
            {/* Eastern Ghats & Sundarbans forest wash */}
            <ellipse cx={toMap(46, 26).x} cy={toMap(46, 26).y} rx={22 * SCALE} ry={54 * SCALE} fill="url(#bharat-ghats-grad)" opacity={0.62} />
            {/* Exact 1:1 synced Indian rivers rendered directly from INDIA_RIVERS (7 Sacred Sapta Nadi + Brahmaputra & Mahanadi) */}
            {INDIA_RIVERS.map((r) => (
              <polyline
                key={r.id}
                points={r.points.map(([rx, rz]) => `${toMap(rx, rz).x.toFixed(1)},${toMap(rx, rz).y.toFixed(1)}`).join(' ')}
                stroke={r.sacred ? '#7dd3fc' : '#5eead4'}
                strokeWidth={Math.max(1.8, r.width * 0.48)}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={r.id === 'saraswati' ? '3.2 1.8' : undefined}
                opacity={r.sacred ? 0.96 : 0.85}
                fill="none"
              />
            ))}
            {/* Glowing Triveni Sangam marker where Ganga & Yamuna unite */}
            <circle
              cx={toMap(41, -53).x}
              cy={toMap(41, -53).y}
              r={2.8}
              fill="#fbbf24"
              stroke="#fff8eb"
              strokeWidth={0.8}
            />
            {/* Subtle ridge contour strokes across Himalayas for topographic relief */}
            <path
              d={`M ${toMap(-54, -172).x} ${toMap(-54, -172).y} Q ${toMap(-24, -184).x} ${toMap(-24, -184).y} ${toMap(18, -162).x} ${toMap(18, -162).y} M ${toMap(120, -90).x} ${toMap(120, -90).y} Q ${toMap(160, -104).x} ${toMap(160, -104).y} ${toMap(202, -92).x} ${toMap(202, -92).y}`}
              stroke="#eef4fa"
              strokeWidth={1.1}
              strokeLinecap="round"
              opacity={0.42}
              fill="none"
            />
            {/* Subtle golden heritage trade spine connecting all directions */}
            <path
              d={`M ${toMap(0, -68).x} ${toMap(0, -68).y} L ${toMap(0, 104).x} ${toMap(0, 104).y} M ${toMap(-30, -82).x} ${toMap(-30, -82).y} L ${toMap(-38, -68).x} ${toMap(-38, -68).y} L ${toMap(-2, -32).x} ${toMap(-2, -32).y} L ${toMap(74, -14).x} ${toMap(74, -14).y} M ${toMap(-68, -28).x} ${toMap(-68, -28).y} L ${toMap(-2, -32).x} ${toMap(-2, -32).y}`}
              stroke="#efe4d0"
              strokeWidth={2.0 * SCALE}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.4}
              fill="none"
            />
          </g>
          {/* Unclipped river name labels so coastal/frontier contours never slice off letters */}
          <g pointerEvents="none">
            {INDIA_RIVERS.map((r) => (
              <text
                key={`lbl-${r.id}`}
                x={toMap(r.labelAt[0], r.labelAt[1]).x}
                y={toMap(r.labelAt[0], r.labelAt[1]).y - 2.6}
                textAnchor="middle"
                fill={r.sacred ? '#fef3c7' : '#ccfbf1'}
                stroke="rgba(8, 22, 34, 0.92)"
                strokeWidth={1.7}
                paintOrder="stroke"
                fontSize={r.sacred ? 4.2 : 3.5}
                fontWeight="700"
                fontStyle="italic"
                letterSpacing="0.3"
              >
                {r.shortName}
              </text>
            ))}
          </g>
          {/* Minimal cartographic compass rose */}
          <g transform={`translate(${SIZE - 22} 24)`} opacity={0.85}>
            <circle r={11} fill="rgba(12, 24, 38, 0.45)" stroke="rgba(244, 199, 92, 0.55)" strokeWidth={1} />
            <polygon points="0,-8 2.4,0 0,-1.5 -2.4,0" fill="#f4c75c" />
            <polygon points="0,8 2.4,0 0,1.5 -2.4,0" fill="#e2e8f0" opacity={0.65} />
            <text y={-13} textAnchor="middle" fill="#fef3c7" fontSize="6.5" fontWeight="700">N</text>
          </g>
          {/* Accessible Offshore Islands (click any island to glide & land there!) */}
          {OFFSHORE_ISLANDS.map((isl) => {
            const p = toMap(isl.cx, isl.cz)
            if (isl.id === 'lakshadweep') {
              return (
                <g
                  key={isl.id}
                  className="royal-map-pin"
                  onClick={() => jumpTo(isl.cx, isl.cz, Math.PI, 0)}
                >
                  <title>{`Visit ${isl.label} Coral Lagoon Atolls`}</title>
                  <circle cx={p.x} cy={p.y} r={14 * SCALE} fill="url(#lakshadweep-lagoon)" />
                  <circle cx={p.x} cy={p.y} r={9.5 * SCALE} fill="none" stroke="#a7f3d0" strokeWidth={1.1} strokeDasharray="2.5 1.8" opacity={0.85} />
                  <ellipse cx={p.x - 3.6} cy={p.y - 2.2} rx={2.8} ry={1.6} fill="#3c7d44" stroke="#f2dca8" strokeWidth={0.9} />
                  <ellipse cx={p.x + 3.8} cy={p.y + 1.4} rx={2.4} ry={1.5} fill="#3c7d44" stroke="#f2dca8" strokeWidth={0.9} />
                  <ellipse cx={p.x - 0.5} cy={p.y + 4.4} rx={2.1} ry={1.3} fill="#3c7d44" stroke="#f2dca8" strokeWidth={0.9} />
                  <ellipse cx={p.x + 1.6} cy={p.y - 4.2} rx={1.9} ry={1.2} fill="#3c7d44" stroke="#f2dca8" strokeWidth={0.9} />
                </g>
              )
            }
            if (isl.id === 'andaman') {
              return (
                <g
                  key={isl.id}
                  className="royal-map-pin"
                  onClick={() => jumpTo(isl.cx, isl.cz, Math.PI, 0)}
                >
                  <title>{`Visit ${isl.label} Volcanic Chain & Barren Island`}</title>
                  <ellipse cx={p.x - 1} cy={p.y - 6.8} rx={3.6} ry={4.6} transform={`rotate(-12 ${p.x - 1} ${p.y - 6.8})`} fill="#2c693a" stroke="#e8cd97" strokeWidth={1.1} />
                  <ellipse cx={p.x + 0.2} cy={p.y} rx={3.9} ry={4.9} transform={`rotate(-10 ${p.x + 0.2} ${p.y})`} fill="#276335" stroke="#e8cd97" strokeWidth={1.1} />
                  <ellipse cx={p.x + 1.1} cy={p.y + 7.2} rx={3.2} ry={4.1} transform={`rotate(-8 ${p.x + 1.1} ${p.y + 7.2})`} fill="#2f6e3c" stroke="#e8cd97" strokeWidth={1.1} />
                  {/* Barren Island volcanic cone */}
                  <circle cx={p.x + 7.2} cy={p.y - 1.2} r={2.1} fill="#4b3e36" stroke="#f97316" strokeWidth={0.9} />
                </g>
              )
            }
            return (
              <g
                key={isl.id}
                className="royal-map-pin"
                onClick={() => jumpTo(isl.cx, isl.cz, Math.PI, 0)}
              >
                <title>{`Visit ${isl.label}`}</title>
                <ellipse
                  cx={p.x}
                  cy={p.y}
                  rx={isl.rx * SCALE}
                  ry={isl.rz * SCALE}
                  transform={`rotate(${(isl.rot * 180) / Math.PI} ${p.x} ${p.y})`}
                  fill="#2f6638"
                  stroke="#e8cd97"
                  strokeWidth={1.8}
                />
              </g>
            )
          })}
          {/* Kochi wooden pier */}
          <line x1={toMap(-21, 133).x} y1={toMap(-21, 133).y} x2={toMap(-36, 143).x} y2={toMap(-36, 143).y} stroke="#b07a49" strokeWidth={3.0} strokeLinecap="round" />
          {/* Compact golden Sun-Chariot plaza star replacing old rectangular central pond */}
          <polygon
            points={`${plazaPos.x},${plazaPos.y - 4.2} ${plazaPos.x + 4.2},${plazaPos.y} ${plazaPos.x},${plazaPos.y + 4.2} ${plazaPos.x - 4.2},${plazaPos.y}`}
            fill="#f59e0b"
            stroke="#fff8eb"
            strokeWidth={1.0}
            opacity={0.92}
          />
          {/* Spawn Arrival Plaza */}
          <g
            transform={`translate(${spawnPos.x} ${spawnPos.y})`}
            className="royal-map-pin"
            onClick={() => {
              stopRoyalTour(false)
              cancelArrivalIntro()
              resetElephantSpawn()
              cameraModeState.snapPending = true
              useRoyalStore.getState().setActiveVista(null)
              setMapExpanded(false)
            }}
          >
            <title>Return to Arrival Plaza</title>
            <circle r={4.6} fill="#9f1239" stroke="#f5efe4" strokeWidth={1.3} />
          </g>
          {/* World Portal Torana */}
          <g
            transform={`translate(${portalPos.x} ${portalPos.y})`}
            className="royal-map-pin"
            onClick={() => {
              setMapExpanded(false)
              useRoyalStore.getState().setPortalOpen(true)
            }}
          >
            <title>Open World Gateway</title>
            <circle r={5} fill="#38bdf8" stroke="#f5efe4" strokeWidth={1.3} />
          </g>
          {/* Scenic Vista & Heritage Wonder Diamond Pins */}
          {SCENIC_VISTAS.map((v) => {
            const p = toMap(v.mapX, v.mapZ)
            return (
              <g
                key={v.id}
                transform={`translate(${p.x} ${p.y})`}
                className="royal-map-pin"
                onClick={() => jumpToVista(v)}
              >
                <title>{`Scenic Vista · ${v.title}`}</title>
                <polygon
                  points="0,-5.4 5.4,0 0,5.4 -5.4,0"
                  fill={v.accentColor}
                  stroke="#fff8eb"
                  strokeWidth={1.2}
                />
                {mapExpanded && activeTab === 'vistas' && (
                  <text y={-8} textAnchor="middle" className="royal-map-label royal-map-label--vista">
                    {v.label}
                  </text>
                )}
              </g>
            )
          })}
          {/* 6 Resume Pavilion Pins */}
          {districts.map((d) => {
            const p = toMap(d.position[0], d.position[1])
            const ox = d.id === 'skills' ? -7.5 : d.id === 'project' ? 6.5 : 0
            const oy = d.id === 'skills' ? 4.5 : d.id === 'project' ? -5.5 : 0
            const dx = p.x + ox
            const dy = p.y + oy
            const isVisited = visited.includes(d.id)
            const isNear = nearId === d.id
            return (
              <g key={d.id}>
                {(ox !== 0 || oy !== 0) && (
                  <>
                    <line
                      x1={p.x}
                      y1={p.y}
                      x2={dx}
                      y2={dy}
                      stroke="#f4c75c"
                      strokeWidth={0.9}
                      opacity={0.72}
                      pointerEvents="none"
                    />
                    <circle cx={p.x} cy={p.y} r={1.8} fill="#f4c75c" pointerEvents="none" />
                  </>
                )}
                <g
                  transform={`translate(${dx} ${dy})`}
                  className="royal-map-pin"
                  onClick={() => jumpTo(d.position[0], d.position[1], d.facingYaw, d.approachDist)}
                >
                  <title>{`PORTFOLIO CHAPTER · ${d.label} (${d.landmark})`}</title>
                  {isNear && <circle r={11.5} fill="none" stroke={d.accentColor} strokeWidth={1.8} />}
                  <circle
                    r={8.0}
                    fill="none"
                    stroke={isVisited ? '#34d399' : '#f4c75c'}
                    strokeWidth={1.3}
                    strokeDasharray={isVisited ? undefined : '2.6 1.6'}
                    opacity={0.92}
                  />
                  <circle r={5.8} fill={isVisited ? d.accentColor : '#1e2c52'} stroke="#f5efe4" strokeWidth={1.25} />
                  {(!mapExpanded || activeTab === 'pavilions') && (
                    <text
                      x={
                        d.id === 'about'
                          ? 9
                          : d.id === 'project'
                            ? 9
                            : d.id === 'skills'
                              ? -9
                              : d.id === 'education'
                                ? -9
                                : d.id === 'experience'
                                  ? 9
                                  : 0
                      }
                      y={
                        d.id === 'project'
                          ? 2.2
                          : d.id === 'skills'
                            ? 2.4
                            : d.id === 'about'
                              ? 3.2
                              : d.id === 'education' || d.id === 'experience'
                                ? 2.8
                                : d.position[1] < -20
                                  ? -9.5
                                  : 15
                      }
                      textAnchor={
                        d.id === 'about' || d.id === 'project' || d.id === 'experience'
                          ? 'start'
                          : d.id === 'skills' || d.id === 'education'
                            ? 'end'
                            : 'middle'
                      }
                      className="royal-map-label"
                    >
                      {d.label}{isVisited ? ' ✓' : ''}
                    </text>
                  )}
                </g>
              </g>
            )
          })}
          {/* Live Elephant Marker */}
          <g ref={markerRef}>
            <polygon points="0,-7.5 5.2,5.5 0,2.5 -5.2,5.5" fill="#f4c75c" stroke="#1e2c52" strokeWidth={1.4} />
          </g>
        </svg>

        {mapExpanded && (
          <>
            <div className="royal-map-legend" aria-label="Map marker legend">
              <span className="royal-map-legend-item">
                <span className="royal-legend-dot is-portfolio" aria-hidden="true" />
                Portfolio Chapters ({visited.length}/{districts.length})
              </span>
              <span className="royal-map-legend-item">
                <span className="royal-legend-dot is-visit" aria-hidden="true" />
                Visit Wonders ({SCENIC_VISTAS.length})
              </span>
            </div>
            <div className="royal-map-tabs" role="tablist" aria-label="Map jump layers">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pavilions'}
                className={`royal-map-tab${activeTab === 'pavilions' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('pavilions')}
              >
                Portfolio ({visited.length}/{districts.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'vistas'}
                className={`royal-map-tab${activeTab === 'vistas' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('vistas')}
              >
                Visit Wonders ({SCENIC_VISTAS.length})
              </button>
            </div>
            <div className="royal-map-quickjump is-cards">
              {activeTab === 'pavilions'
                ? districts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`royal-dest-card${visited.includes(d.id) ? ' is-visited' : ''}`}
                      onClick={() => jumpTo(d.position[0], d.position[1], d.facingYaw, d.approachDist)}
                    >
                      <span className="royal-dest-stripe" style={{ background: d.accentColor }} aria-hidden="true" />
                      <span className="royal-dest-meta">
                        <span className="royal-dest-top">
                          <strong>{d.label}</strong>
                          {visited.includes(d.id) && <span className="royal-dest-check" aria-hidden="true">✓</span>}
                        </span>
                        <span className="royal-dest-landmark">{d.landmark}</span>
                        <span className="royal-dest-region">{d.region}</span>
                      </span>
                    </button>
                  ))
                : SCENIC_VISTAS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className="royal-dest-card"
                      onClick={() => jumpToVista(v)}
                      title={v.note}
                    >
                      <span className="royal-dest-stripe" style={{ background: v.accentColor }} aria-hidden="true" />
                      <span className="royal-dest-meta">
                        <span className="royal-dest-top">
                          <strong>{v.label}</strong>
                        </span>
                        <span className="royal-dest-region">{v.region}</span>
                      </span>
                    </button>
                  ))}
            </div>
          </>
        )}
      </div>
    </>
  )
}
