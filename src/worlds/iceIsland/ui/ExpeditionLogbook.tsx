import { useEffect, useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { districts } from '../districtLayout'
import { LAGOON_CENTER } from '../islandConfig'
import { LANDMARK_META } from '../LandmarkBeacons'
import { glideToLandmark, penguinStats } from '../penguinState'
import { useIceShowcaseStore } from '../iceShowcaseState'

export function ExpeditionLogbook() {
  const open = useIceShowcaseStore((s) => s.logbookOpen)
  const setOpen = useIceShowcaseStore((s) => s.setLogbookOpen)
  const summitReachedStore = useIceShowcaseStore((s) => s.summitReached)
  const peakGlacierKmh = useIceShowcaseStore((s) => s.peakGlacierKmh)
  const bestSlalomSec = useIceShowcaseStore((s) => s.bestSlalomSec)
  const liveWeather = useIceShowcaseStore((s) => s.liveWeather)
  const crystalCount = useIceShowcaseStore((s) => s.collectedCrystals.length)
  const totalCrystals = useIceShowcaseStore((s) => s.totalCrystals)
  const auroraRush = useIceShowcaseStore((s) => s.auroraRush)
  const visitedIds = useGameStore((s) => s.visitedSectionIds)
  const openPanel = useGameStore((s) => s.openPanel)
  const [, tick] = useState(0)

  useEffect(() => {
    if (!open) return
    const id = window.setInterval(() => tick((n) => n + 1), 600)
    return () => window.clearInterval(id)
  }, [open])

  if (!open) return null

  const summitReached = summitReachedStore || penguinStats.summitReached
  const allLandmarks = visitedIds.length >= districts.length
  const rank =
    allLandmarks && summitReached
      ? 'Grand Polar Navigator'
      : allLandmarks
        ? 'Polar Explorer'
        : visitedIds.length >= 3
          ? 'Lagoon Glider'
          : 'Arctic Wanderer'

  return (
    <div className="ice-discovery-backdrop" onClick={() => setOpen(false)}>
      <section
        className="ice-discovery-lens ice-logbook-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Polar Expedition Logbook"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ice-discovery-glowline" />
        <header className="ice-discovery-header">
          <div className="ice-discovery-eyebrow">
            <span className="ice-discovery-code">EXPEDITION LOG</span>
            <span className="ice-discovery-sep">·</span>
            <span>{rank}</span>
          </div>
          <div className="ice-discovery-title-row">
            <h2>Aurora Isle Field Stamps</h2>
            <button type="button" className="ice-discovery-close" onClick={() => setOpen(false)}>
              Close <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <div className="ice-discovery-body">
          <div className="ice-stat-strip">
            <div className="ice-stat-card">
              <div className="ice-stat-value">{visitedIds.length}/{districts.length}</div>
              <div className="ice-stat-label">Landmarks</div>
            </div>
            <div className="ice-stat-card">
              <div className="ice-stat-value">{Math.round(penguinStats.distanceMeters)} m</div>
              <div className="ice-stat-label">Distance Glided</div>
            </div>
            <div className="ice-stat-card">
              <div className="ice-stat-value">{peakGlacierKmh > 0 ? `${peakGlacierKmh} km/h` : 'Ready'}</div>
              <div className="ice-stat-label">Peak Glacier Speed</div>
            </div>
            <div className="ice-stat-card">
              <div className="ice-stat-value">{bestSlalomSec !== null ? `${bestSlalomSec.toFixed(1)}s` : '5 Gates'}</div>
              <div className="ice-stat-label">Lagoon Slalom</div>
            </div>
            <div className="ice-stat-card">
              <div className="ice-stat-value">{crystalCount}/{totalCrystals}</div>
              <div className="ice-stat-label">{auroraRush ? 'Aurora Dash ★' : 'Aurora Shards'}</div>
            </div>
            {liveWeather && (
              <div className="ice-stat-card">
                <div className="ice-stat-value">{Math.round(liveWeather.tempC)}°C · {Math.round(liveWeather.windKmh)} km/h</div>
                <div className="ice-stat-label">Mt Cook · {liveWeather.condition}</div>
              </div>
            )}
          </div>

          <div className="ice-stamp-grid">
            {districts.map((d) => {
              const order = visitedIds.indexOf(d.id)
              const isVisited = order !== -1
              const meta = LANDMARK_META[d.id]
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`ice-stamp-card${isVisited ? ' is-visited' : ''}`}
                  style={{ '--stamp-accent': meta.color } as React.CSSProperties}
                  onClick={() => {
                    if (isVisited) {
                      setOpen(false)
                      glideToLandmark(d.position[0], d.position[1], LAGOON_CENTER[0], LAGOON_CENTER[1])
                      openPanel(d.id)
                    }
                  }}
                  disabled={!isVisited}
                >
                  <div className="ice-stamp-top">
                    <span className="ice-stamp-topic">{meta.topic}</span>
                    <span className="ice-stamp-badge">{isVisited ? `#${order + 1} ✓` : 'Unvisited'}</span>
                  </div>
                  <div className="ice-stamp-sub">{d.label}</div>
                </button>
              )
            })}
          </div>

          <div className={`ice-summit-banner${summitReached ? ' is-reached' : ''}`}>
            <div>
              <strong>Southern Alps Summit Flag</strong>
              <span>
                {summitReached
                  ? 'Flag planted — drag 360° from the mountain crest for the full island & ocean vista, or peer through the Space Telescope'
                  : 'Follow the cyan ridge beacons north of the Alpine Chalet to climb the crest, raise the flag, and unlock the Space Telescope'}
              </span>
            </div>
            <span className="ice-stamp-badge">{summitReached ? 'Planted ★' : 'Climb Ridge'}</span>
          </div>
        </div>
      </section>
    </div>
  )
}
