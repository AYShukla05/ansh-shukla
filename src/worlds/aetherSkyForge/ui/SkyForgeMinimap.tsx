import { useEffect, useRef, useState } from 'react'
import { isTouchDevice } from '../../../input/touchState'
import { sections } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'
import { airshipState, flyAirshipToLandmark } from '../airshipState'
import { cancelSkyArrivalIntro, skyCameraState } from '../cameraMode'
import {
  ARCHED_FOOTBRIDGES,
  GREAT_HALL_POS,
  OWLERY_POS,
  PORTAL_GATE_POS,
  QUIDDITCH_POS,
  SKY_DISTRICTS,
  SKY_VISTAS,
  SOUTH_PLAZA_POS,
  VIADUCT_RING_RADIUS,
} from '../islandLayout'
import { useSkyForgeStore } from '../skyForgeStore'
import { stopSkyTour } from '../tour'

const SIZE = 220
const HALF = SIZE / 2
const SCALE = 1.04

function toMap(x: number, z: number) {
  return { x: HALF + x * SCALE, y: HALF + z * SCALE + 8 }
}

const LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
  about: { dx: 0, dy: -15, anchor: 'middle' },
  education: { dx: -8, dy: -12, anchor: 'end' },
  skills: { dx: 8, dy: -13, anchor: 'start' },
  experience: { dx: -6, dy: 20, anchor: 'middle' },
  project: { dx: 2, dy: 21, anchor: 'middle' },
  contact: { dx: 0, dy: 19, anchor: 'middle' },
}

export function SkyForgeMinimap() {
  const markerRef = useRef<SVGGElement>(null)
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const mapExpanded = useSkyForgeStore((s) => s.mapExpanded)
  const setMapExpanded = useSkyForgeStore((s) => s.setMapExpanded)
  const portalOpen = useSkyForgeStore((s) => s.portalOpen)
  const [activeTab, setActiveTab] = useState<'landmarks' | 'vistas'>('landmarks')
  const [collapsed, setCollapsed] = useState(
    () => isTouchDevice() || (typeof window !== 'undefined' && window.innerWidth <= 768),
  )

  useEffect(() => {
    if (mapExpanded) setCollapsed(false)
  }, [mapExpanded])

  const isCollapsedView = collapsed && !mapExpanded

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      if (openSectionId || portalOpen) return
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        setCollapsed(false)
        setMapExpanded(!useSkyForgeStore.getState().mapExpanded)
      } else if (e.key === 'Escape' && mapExpanded) {
        e.preventDefault()
        setMapExpanded(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mapExpanded, openSectionId, portalOpen, setMapExpanded])

  useEffect(() => {
    if (isCollapsedView) return
    let raf = 0
    const tick = () => {
      if (markerRef.current) {
        const p = toMap(airshipState.position.x, airshipState.position.z)
        const deg = (Math.atan2(Math.sin(airshipState.yaw), -Math.cos(airshipState.yaw)) * 180) / Math.PI
        markerRef.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${deg})`)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [isCollapsedView])

  if (isCollapsedView) {
    return (
      <button
        type="button"
        className="skyforge-minimap-pill"
        onClick={() => setCollapsed(false)}
        aria-label="Open Sky-City astrolabe map"
      >
        Map · {visited.length}/{sections.length}
      </button>
    )
  }

  const near = SKY_DISTRICTS.find((d) => d.id === nearId)
  const portalP = toMap(PORTAL_GATE_POS[0], PORTAL_GATE_POS[2])
  const southP = toMap(SOUTH_PLAZA_POS[0], SOUTH_PLAZA_POS[1])
  const hallP = toMap(GREAT_HALL_POS[0], GREAT_HALL_POS[1])
  const pitchP = toMap(QUIDDITCH_POS[0], QUIDDITCH_POS[1])
  const owlP = toMap(OWLERY_POS[0], OWLERY_POS[1])

  return (
    <>
      {mapExpanded && <div className="skyforge-map-backdrop" onClick={() => setMapExpanded(false)} />}
      <div
        className={`skyforge-minimap${mapExpanded ? ' is-expanded' : ''}`}
        role={mapExpanded ? 'dialog' : 'region'}
        aria-label="Sky-City Astrolabe Map"
      >
        <div className="skyforge-minimap-head">
          <span className="skyforge-minimap-title">
            {near ? near.landmark : `Sky-City · ${visited.length}/${sections.length}`}
          </span>
          {!mapExpanded ? (
            <>
              <button type="button" className="skyforge-mini-btn" onClick={() => setMapExpanded(true)}>
                Expand
              </button>
              <button type="button" className="skyforge-mini-btn" onClick={() => setCollapsed(true)} aria-label="Collapse map">
                −
              </button>
            </>
          ) : (
            <button type="button" className="skyforge-mini-btn" onClick={() => setMapExpanded(false)}>
              Close
            </button>
          )}
        </div>

        <svg className="skyforge-minimap-svg" viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <rect x={0} y={0} width={SIZE} height={SIZE} rx={12} fill="#182235" />
          <circle cx={HALF} cy={HALF + 4} r={90} fill="none" stroke="rgba(201,146,56,0.22)" strokeWidth={1} strokeDasharray="3 4" />
          <circle cx={HALF} cy={HALF + 4} r={60} fill="none" stroke="rgba(76,181,171,0.18)" strokeWidth={1} />

          {/* Sweeping curved amphitheater stone viaduct arc */}
          <path
            d={`M ${toMap(-VIADUCT_RING_RADIUS, 4).x} ${toMap(-VIADUCT_RING_RADIUS, 4).y} A ${VIADUCT_RING_RADIUS * SCALE} ${VIADUCT_RING_RADIUS * SCALE} 0 0 1 ${toMap(VIADUCT_RING_RADIUS, 4).x} ${toMap(VIADUCT_RING_RADIUS, 4).y}`}
            fill="none"
            stroke="#9a9184"
            strokeWidth={6}
            strokeLinecap="round"
            opacity={0.78}
          />
          {/* Arched brass truss footbridges */}
          {ARCHED_FOOTBRIDGES.map((b, i) => {
            const a = toMap(b.from[0], b.from[2])
            const c = toMap(b.to[0], b.to[2])
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={c.x}
                y2={c.y}
                stroke="#c99238"
                strokeWidth={3.5}
                opacity={0.9}
              />
            )
          })}

          {/* New Hogwarts-inspired castle wings */}
          <g>
            <rect x={hallP.x - 16} y={hallP.y - 10} width={32} height={20} rx={6} fill="#354663" stroke="#b8a178" strokeWidth={1.1} />
            <text x={hallP.x} y={hallP.y - 13} textAnchor="middle" fill="#c9be9e" fontSize={7.5}>Great Hall</text>
          </g>
          <g>
            <circle cx={pitchP.x} cy={pitchP.y} r={14} fill="#255436" stroke="#d4b157" strokeWidth={1.1} />
            <text x={pitchP.x} y={pitchP.y - 17} textAnchor="middle" fill="#c9be9e" fontSize={7.5}>Pitch</text>
          </g>
          <g>
            <circle cx={owlP.x} cy={owlP.y} r={9} fill="#354663" stroke="#b8a178" strokeWidth={1.1} />
            <text x={owlP.x} y={owlP.y - 12} textAnchor="middle" fill="#c9be9e" fontSize={7.5}>Owlery</text>
          </g>

          {/* South Gateway Plaza */}
          <circle cx={southP.x} cy={southP.y} r={7} fill="#414b5f" stroke="#c99238" strokeWidth={1.2} />
          <circle
            cx={portalP.x}
            cy={portalP.y}
            r={4.2}
            fill="#38bdf8"
            stroke="#f7f1e3"
            strokeWidth={1}
            className="skyforge-map-pin"
            onClick={() => {
              setMapExpanded(false)
              useSkyForgeStore.getState().setPortalOpen(true)
            }}
          />

          {/* 6 Floating Islets */}
          {SKY_DISTRICTS.map((d) => {
            const p = toMap(d.position[0], d.position[1])
            const isVisited = visited.includes(d.id)
            const isNear = nearId === d.id
            const off = LABEL_OFFSETS[d.id] ?? { dx: 0, dy: 16, anchor: 'middle' }
            return (
              <g
                key={d.id}
                transform={`translate(${p.x} ${p.y})`}
                className="skyforge-map-pin"
                onClick={() => {
                  stopSkyTour()
                  cancelSkyArrivalIntro()
                  flyAirshipToLandmark(d.position[0], d.position[1], d.deckY, d.facingYaw, d.approachDist, d.dockHoverY)
                  skyCameraState.mode = 'follow'
                  skyCameraState.orbitYaw = d.facingYaw
                  skyCameraState.vistaPos = null
                  skyCameraState.vistaLookAt = null
                  skyCameraState.snapPending = true
                  useSkyForgeStore.getState().setActiveVista(null)
                  setMapExpanded(false)
                }}
              >
                <title>{`${d.landmark} (${d.label})`}</title>
                {isNear && <circle r={Math.max(8, d.radius * SCALE * 0.45) + 4} fill="none" stroke={d.accentColor} strokeWidth={1.6} />}
                <circle
                  r={Math.min(18, Math.max(6.5, d.radius * SCALE * 0.42))}
                  fill={isVisited ? d.accentColor : '#324056'}
                  stroke="#f7f1e3"
                  strokeWidth={1.3}
                />
                <text x={off.dx} y={off.dy} textAnchor={off.anchor} className="skyforge-map-label">
                  {d.label}
                  {isVisited ? ' ✓' : ''}
                </text>
              </g>
            )
          })}

          {/* Live Dirigible Arrow */}
          <g ref={markerRef}>
            <polygon points="0,-7.5 5.2,5 0,2 -5.2,5" fill="#ecc165" stroke="#182235" strokeWidth={1.4} />
          </g>
        </svg>

        {mapExpanded && (
          <>
            <div className="skyforge-map-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'landmarks'}
                className={`skyforge-map-tab${activeTab === 'landmarks' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('landmarks')}
              >
                Landmarks ({SKY_DISTRICTS.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'vistas'}
                className={`skyforge-map-tab${activeTab === 'vistas' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('vistas')}
              >
                Scenic Vistas ({SKY_VISTAS.length})
              </button>
            </div>
            <div className="skyforge-map-quick">
              {activeTab === 'landmarks'
                ? SKY_DISTRICTS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="skyforge-mini-btn"
                      onClick={() => {
                        stopSkyTour()
                        cancelSkyArrivalIntro()
                        flyAirshipToLandmark(d.position[0], d.position[1], d.deckY, d.facingYaw, d.approachDist, d.dockHoverY)
                        skyCameraState.mode = 'follow'
                        skyCameraState.orbitYaw = d.facingYaw
                        skyCameraState.vistaPos = null
                        skyCameraState.vistaLookAt = null
                        skyCameraState.snapPending = true
                        setMapExpanded(false)
                      }}
                    >
                      {d.label}
                      {visited.includes(d.id) ? ' ✓' : ''}
                    </button>
                  ))
                : SKY_VISTAS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className="skyforge-mini-btn"
                      onClick={() => {
                        stopSkyTour()
                        cancelSkyArrivalIntro()
                        skyCameraState.vistaPos = v.pos
                        skyCameraState.vistaLookAt = v.lookAt
                        useSkyForgeStore.getState().setActiveVista(v)
                        setMapExpanded(false)
                      }}
                    >
                      {v.label}
                    </button>
                  ))}
            </div>
          </>
        )}
      </div>
    </>
  )
}
