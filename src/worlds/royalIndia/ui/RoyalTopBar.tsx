import { useEffect, useRef, useState } from 'react'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import {
  cameraModeState,
  cancelArrivalIntro,
  subscribeCameraMode,
  toggleBirdseyeView,
  type CameraMode,
} from '../cameraMode'
import { getDistrict } from '../districtLayout'
import { moveElephantToLandmark } from '../elephantState'
import { captureRoyalPostcard } from '../postcard'
import {
  playBrassBellRing,
  playFireworkSound,
  playHoliBurstSound,
  playWaterSplash,
} from '../royalAudio'
import { useRoyalStore, WEATHER_MOOD_LABELS } from '../royalStore'
import { startRoyalTour, stopRoyalTour } from '../tour'

function formatSunHour(hour: number | null): string {
  if (hour === null) return 'Auto'
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

/**
 * Decluttered minimal bottom dock: keeps only Map, Mood, Resume & More ▴ visible
 * while tucking Tour, Reel, Worlds, Postcard, Graphics, Lotuses, Festivals & Sundial
 * cleanly inside the expandable More drawer.
 */
export function RoyalTopBar() {
  const weatherMood = useRoyalStore((s) => s.weatherMood)
  const tourActive = useRoyalStore((s) => s.tourActive)
  const reelActive = useRoyalStore((s) => s.reelActive)
  const followTrain = useRoyalStore((s) => s.followTrain)
  const mapExpanded = useRoyalStore((s) => s.mapExpanded)
  const portalOpen = useRoyalStore((s) => s.portalOpen)
  const aartiActive = useRoyalStore((s) => s.aartiActive)
  const netsLowered = useRoyalStore((s) => s.netsLowered)
  const sunHour = useRoyalStore((s) => s.sunHour)
  const lotusCount = useRoyalStore((s) => s.collectedLotuses.length)
  const totalLotuses = useRoyalStore((s) => s.totalLotuses)
  const blessed = useRoyalStore((s) => s.royalBlessing)
  const dockCollapsed = useRoyalStore((s) => s.dockCollapsed)
  const festivalsOpen = useRoyalStore((s) => s.festivalsOpen)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)
  const [camMode, setCamMode] = useState<CameraMode>(() => cameraModeState.mode)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCamMode(cameraModeState.mode)
    return subscribeCameraMode(setCamMode)
  }, [])

  useEffect(() => {
    if (!festivalsOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        useRoyalStore.getState().setFestivalsOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        useRoyalStore.getState().setFestivalsOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [festivalsOpen])

  const focusSundial = () => {
    const store = useRoyalStore.getState()
    stopRoyalTour(false)
    cancelArrivalIntro()
    store.setReelActive(false)
    store.setFollowTrain(false)
    const jantar = getDistrict('skills')
    if (store.sunHour === null) store.setSunHour(10)
    moveElephantToLandmark(jantar.position[0], jantar.position[1], jantar.facingYaw, jantar.approachDist - 1.5)
    cameraModeState.orbitYaw = jantar.facingYaw + 0.25
    cameraModeState.orbitPitch = 0.32
    cameraModeState.orbitDistance = 20
    cameraModeState.snapPending = true
    store.setFestivalsOpen(false)
  }

  return (
    <div ref={wrapRef} className={`royal-dock-wrap${dockCollapsed ? ' is-collapsed' : ''}`}>
      {festivalsOpen && !dockCollapsed && (
        <div className="royal-festival-popover" role="group" aria-label="Exploration, festivals and sundial">
          {/* Primary Exploration & Experience Tools */}
          <div className="royal-festival-row">
            <button
              type="button"
              className={`royal-topbar-btn${tourActive ? ' is-active' : ''}`}
              onClick={() => {
                useRoyalStore.getState().setReelActive(false)
                useRoyalStore.getState().setFollowTrain(false)
                if (tourActive) stopRoyalTour(true)
                else startRoyalTour()
                useRoyalStore.getState().setFestivalsOpen(false)
              }}
              title="Guided procession to all 6 resume landmarks"
              aria-pressed={tourActive}
            >
              {tourActive ? 'Stop Tour' : 'Tour'}
            </button>
            <button
              type="button"
              className={`royal-topbar-btn royal-mobile-only-btn${reelActive ? ' is-active' : ''}`}
              onClick={() => {
                stopRoyalTour(false)
                cancelArrivalIntro()
                const next = !reelActive
                useRoyalStore.getState().setReelActive(next)
                if (!next) useRoyalStore.getState().setActiveVista(null)
                useRoyalStore.getState().setFestivalsOpen(false)
              }}
              title="Hands-free panoramic Cinema Reel across 20 Scenic Vistas (V)"
              aria-pressed={reelActive}
            >
              {reelActive ? 'Stop Reel' : 'Reel'}
            </button>
            <button
              type="button"
              className={`royal-topbar-btn${portalOpen ? ' is-active' : ''}`}
              onClick={() => {
                stopRoyalTour(false)
                useRoyalStore.getState().setPortalOpen(!portalOpen)
              }}
              title="Open Painted Gopuram World Gateway (G)"
              aria-pressed={portalOpen}
            >
              Worlds
            </button>
            <button
              type="button"
              className={`royal-topbar-btn royal-mobile-only-btn${camMode === 'birdseye' ? ' is-active' : ''}`}
              onClick={() => {
                const st = useRoyalStore.getState()
                stopRoyalTour(false)
                cancelArrivalIntro()
                st.setReelActive(false)
                st.setFollowTrain(false)
                st.setActiveVista(null)
                toggleBirdseyeView()
                st.setFestivalsOpen(false)
              }}
              title="Toggle elevated Bird's-Eye View over India (B)"
              aria-pressed={camMode === 'birdseye'}
            >
              Bird&apos;s-Eye
            </button>
          </div>

          {/* Festivals */}
          <div className="royal-festival-row">
            <button
              type="button"
              className="royal-topbar-btn"
              onClick={() => {
                useRoyalStore.getState().setWeatherMood('holi')
                useRoyalStore.getState().triggerHoli()
                playHoliBurstSound()
              }}
            >
              Holi Burst
            </button>
            <button
              type="button"
              className={`royal-topbar-btn${aartiActive ? ' is-active' : ''}`}
              onClick={() => useRoyalStore.getState().toggleAarti()}
              aria-pressed={aartiActive}
            >
              {aartiActive ? 'Aarti: On' : 'Ganga Aarti'}
            </button>
            <button
              type="button"
              className="royal-topbar-btn"
              onClick={() => {
                useRoyalStore.getState().triggerFireworks()
                playFireworkSound()
              }}
            >
              Fireworks
            </button>
          </div>

          {/* Interactive Wonders */}
          <div className="royal-festival-row">
            <button
              type="button"
              className="royal-mini-btn"
              onClick={() => {
                useRoyalStore
                  .getState()
                  .addFloatingDiya(41 + (Math.random() - 0.5) * 14, -53 + (Math.random() - 0.5) * 6)
                playWaterSplash()
              }}
            >
              Float Diya
            </button>
            <button
              type="button"
              className="royal-mini-btn"
              onClick={() => {
                useRoyalStore.getState().triggerBellRing()
                playBrassBellRing()
              }}
            >
              Ring Bell
            </button>
            <button
              type="button"
              className="royal-mini-btn"
              onClick={() => {
                useRoyalStore.getState().toggleNetsLowered()
                playWaterSplash()
              }}
            >
              {netsLowered ? 'Raise Nets' : 'Dip Nets'}
            </button>
            <button
              type="button"
              className="royal-mini-btn"
              onClick={() => {
                const st = useRoyalStore.getState()
                stopRoyalTour(false)
                cancelArrivalIntro()
                st.setFollowTrain(!st.followTrain)
                st.setFestivalsOpen(false)
              }}
            >
              {followTrain ? 'Exit Train' : 'Train Cam'}
            </button>
          </div>

          {/* Postcard, Graphics & Royal Lotuses */}
          <div className="royal-festival-row">
            <button
              type="button"
              className="royal-mini-btn"
              onClick={() => captureRoyalPostcard()}
              title="Save stamped Grand India Postcard PNG (P)"
            >
              Postcard
            </button>
            <button
              type="button"
              className={`royal-mini-btn${quality === 'eco' ? ' is-active' : ''}`}
              onClick={toggleQuality}
              aria-pressed={quality === 'eco'}
            >
              {quality === 'eco' ? 'Graphics: Eco' : 'Graphics: High'}
            </button>
            <span
              className={`royal-dock-lotuses${blessed ? ' is-complete' : ''}`}
              title={blessed ? 'All 5 Royal Lotuses gathered!' : 'Gather 5 Golden Lotuses across India'}
            >
              ✦ {lotusCount}/{totalLotuses}
            </span>
          </div>

          {/* Jantar Mantar Sundial */}
          <div className="royal-sundial-row">
            <label className="royal-sundial-label">
              <span>Sundial: {formatSunHour(sunHour)}</span>
              <input
                type="range"
                min={6}
                max={18}
                step={0.5}
                value={sunHour ?? 10}
                onChange={(e) => useRoyalStore.getState().setSunHour(parseFloat(e.target.value))}
              />
            </label>
            <div className="royal-sundial-actions">
              <button
                type="button"
                className="royal-mini-btn"
                onClick={focusSundial}
                title="Jump to Jantar Mantar in Jaipur Heritage Plaza"
              >
                Focus Sundial
              </button>
              {sunHour !== null && (
                <button
                  type="button"
                  className="royal-mini-btn"
                  onClick={() => useRoyalStore.getState().setSunHour(null)}
                >
                  Auto
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="royal-dock-toggle"
        onClick={() => useRoyalStore.getState().toggleDockCollapsed()}
        aria-expanded={!dockCollapsed}
        aria-label={dockCollapsed ? 'Show controls dock' : 'Collapse controls dock'}
      >
        {dockCollapsed ? 'Controls ▲' : 'Hide ▼'}
      </button>

      {!dockCollapsed && (
        <div className="royal-topbar" role="toolbar" aria-label="Grand India controls">
          <button
            type="button"
            className={`royal-topbar-btn${mapExpanded ? ' is-active' : ''}`}
            onClick={() => {
              stopRoyalTour(false)
              useRoyalStore.getState().toggleMapExpanded()
            }}
            title="Open Bharat atlas map & 20 scenic vistas (M)"
            aria-pressed={mapExpanded}
          >
            Map
          </button>
          <button
            type="button"
            className={`royal-topbar-btn royal-topbar-primary${tourActive ? ' is-active' : ''}`}
            onClick={() => {
              const st = useRoyalStore.getState()
              st.setReelActive(false)
              st.setFollowTrain(false)
              if (tourActive) stopRoyalTour(true)
              else startRoyalTour()
            }}
            title="Start guided 6-chapter Portfolio Tour with regional golden-hour lighting"
            aria-pressed={tourActive}
          >
            {tourActive ? 'Stop Tour' : 'Tour'}
          </button>
          <button
            type="button"
            className={`royal-topbar-btn${weatherMood !== 'morning' ? ' is-active' : ''}`}
            onClick={() => useRoyalStore.getState().cycleWeatherMood()}
            title="Cycle moods: Morning, Sunset, Monsoon, Holi Festival, Diwali Night (T)"
          >
            {WEATHER_MOOD_LABELS[weatherMood]}
          </button>
          <a
            href="/Ansh-Shukla-Resume.pdf"
            target="_blank"
            rel="noreferrer"
            className="royal-topbar-btn royal-topbar-resume"
            title="Open or download Ansh Shukla Resume PDF"
          >
            Resume
          </a>
          <button
            type="button"
            className={`royal-topbar-btn${festivalsOpen || aartiActive || tourActive || reelActive || sunHour !== null || netsLowered || followTrain ? ' is-active' : ''}`}
            onClick={() => useRoyalStore.getState().toggleFestivalsOpen()}
            title="Tour, Reel, Worlds, Festivals, Sundial & Postcard"
            aria-expanded={festivalsOpen}
          >
            {festivalsOpen ? 'More ▾' : 'More ▴'}
          </button>
        </div>
      )}
    </div>
  )
}
