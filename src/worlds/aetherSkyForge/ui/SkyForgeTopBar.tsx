import { useEffect, useRef, useState } from 'react'
import {
  initAudio,
  isMusicMuted,
  isMuted,
  setMusicMuted,
  setMuted,
  subscribeAudioState,
} from '../../../audio/audioEngine'
import { sections } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import { airshipState } from '../airshipState'
import { cancelSkyArrivalIntro, resetSkyCameraBehindShip, skyCameraState } from '../cameraMode'
import { AETHER_CRYSTALS, SKY_VISTAS } from '../islandLayout'
import { SKYFORGE_MOOD_LABELS } from '../palette'
import { playAirshipHorn } from '../skyForgeAudio'
import { useSkyForgeStore } from '../skyForgeStore'
import { startSkyTour, stopSkyTour } from '../tour'

export function SkyForgeTopBar() {
  const mood = useSkyForgeStore((s) => s.mood)
  const rideMode = useSkyForgeStore((s) => s.rideMode)
  const tourActive = useSkyForgeStore((s) => s.tourActive)
  const reelActive = useSkyForgeStore((s) => s.reelActive)
  const mapExpanded = useSkyForgeStore((s) => s.mapExpanded)
  const portalOpen = useSkyForgeStore((s) => s.portalOpen)
  const dockCollapsed = useSkyForgeStore((s) => s.dockCollapsed)
  const moreOpen = useSkyForgeStore((s) => s.moreOpen)
  const crystalCount = useSkyForgeStore((s) => s.collectedCrystals.length)
  const housePoints = useSkyForgeStore((s) => s.housePoints)
  const ringsClearedCount = useSkyForgeStore((s) => s.ringsCleared.length)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [muted, setMutedState] = useState(isMuted)
  const [musicOff, setMusicOff] = useState(isMusicMuted)

  useEffect(() => {
    const sync = () => {
      setMutedState(isMuted())
      setMusicOff(isMusicMuted())
    }
    sync()
    return subscribeAudioState(sync)
  }, [])

  useEffect(() => {
    if (!moreOpen) return
    const onPtr = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        useSkyForgeStore.getState().setMoreOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        useSkyForgeStore.getState().setMoreOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPtr)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('pointerdown', onPtr)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [moreOpen])

  const allCrystals = crystalCount >= AETHER_CRYSTALS.length

  return (
    <div ref={wrapRef} className={`skyforge-dock-wrap${dockCollapsed ? ' is-collapsed' : ''}`}>
      {moreOpen && !dockCollapsed && (
        <div className="skyforge-more-popover" role="group" aria-label="Exploration and sky controls">
          <span className="skyforge-popover-label">Explore</span>
          <div className="skyforge-popover-row">
            <button
              type="button"
              className={`skyforge-btn${tourActive ? ' is-active' : ''}`}
              onClick={() => {
                if (tourActive) stopSkyTour()
                else startSkyTour()
                useSkyForgeStore.getState().setMoreOpen(false)
              }}
            >
              {tourActive ? 'Stop Tour' : 'Tour'}
            </button>
            <button
              type="button"
              className={`skyforge-btn${reelActive ? ' is-active' : ''}`}
              onClick={() => {
                stopSkyTour()
                cancelSkyArrivalIntro()
                const next = !reelActive
                useSkyForgeStore.getState().setReelActive(next)
                if (!next) {
                  useSkyForgeStore.getState().setActiveVista(null)
                  skyCameraState.vistaPos = null
                  skyCameraState.vistaLookAt = null
                }
                useSkyForgeStore.getState().setMoreOpen(false)
              }}
            >
              {reelActive ? 'Stop Reel' : `Reel (${SKY_VISTAS.length})`}
            </button>
            <button
              type="button"
              className={`skyforge-btn${portalOpen ? ' is-active' : ''}`}
              onClick={() => {
                stopSkyTour()
                useSkyForgeStore.getState().setPortalOpen(!portalOpen)
                useSkyForgeStore.getState().setMoreOpen(false)
              }}
            >
              Worlds
            </button>
          </div>

          <span className="skyforge-popover-label">{rideMode === 'broom' ? 'Flight & Magic' : 'Sky Controls'}</span>
          <div className="skyforge-popover-row">
            {rideMode === 'broom' ? (
              <>
                <button
                  type="button"
                  className="skyforge-mini-btn"
                  onClick={() => {
                    useSkyForgeStore.getState().castSpell()
                  }}
                >
                  Spell (F)
                </button>
                <button
                  type="button"
                  className="skyforge-mini-btn"
                  onClick={() => useSkyForgeStore.getState().triggerBarrelRoll()}
                >
                  Roll (Q)
                </button>
              </>
            ) : (
              <button
                type="button"
                className="skyforge-mini-btn"
                onClick={() => {
                  useSkyForgeStore.getState().triggerHorn()
                  playAirshipHorn()
                }}
              >
                Horn (F)
              </button>
            )}
            <button
              type="button"
              className="skyforge-mini-btn"
              onClick={() => {
                cancelSkyArrivalIntro()
                resetSkyCameraBehindShip(rideMode, airshipState.yaw)
                useSkyForgeStore.getState().setMoreOpen(false)
              }}
            >
              Recenter (R)
            </button>
            <button
              type="button"
              className="skyforge-mini-btn"
              onClick={() => {
                cancelSkyArrivalIntro()
                skyCameraState.vistaPos = null
                skyCameraState.vistaLookAt = null
                skyCameraState.mode = skyCameraState.mode === 'overview' ? 'follow' : 'overview'
                useSkyForgeStore.getState().setMoreOpen(false)
              }}
            >
              Overview
            </button>
            <button
              type="button"
              className={`skyforge-mini-btn${quality === 'eco' ? ' is-active' : ''}`}
              onClick={toggleQuality}
            >
              {quality === 'eco' ? 'Graphics: Eco' : 'Graphics: High'}
            </button>
            <button
              type="button"
              className={`skyforge-mini-btn${!muted ? ' is-active' : ''}`}
              onClick={() => {
                const next = !muted
                if (!next) initAudio()
                setMuted(next)
              }}
              aria-pressed={muted}
            >
              {muted ? 'Sound: Off' : 'Sound: On'}
            </button>
            <button
              type="button"
              className={`skyforge-mini-btn${!musicOff && !muted ? ' is-active' : ''}`}
              onClick={() => {
                const next = !musicOff
                if (!next) {
                  initAudio()
                  if (muted) setMuted(false)
                }
                setMusicMuted(next)
              }}
              aria-pressed={musicOff}
            >
              {musicOff ? 'Music: Off' : 'Music: On'}
            </button>
            <span
              className={`skyforge-crystal-count${allCrystals ? ' is-complete' : ''}`}
              title="Collect 5 Aether Crystals floating between islands"
            >
              ◆ {crystalCount}/{AETHER_CRYSTALS.length}
            </span>
            <span className="skyforge-crystal-count" title="Clear 5 glowing Flight-Course Rune Rings">
              ◎ {ringsClearedCount}/5
            </span>
            <span className="skyforge-crystal-count" title="House Points earned from rings, hoops, crystals & the Golden Snitch">
              {housePoints} pts
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        className="skyforge-dock-toggle"
        onClick={() => useSkyForgeStore.getState().toggleDockCollapsed()}
        aria-expanded={!dockCollapsed}
      >
        {dockCollapsed ? 'Controls ▲' : 'Hide ▼'}
      </button>

      {!dockCollapsed && (
        <div className="skyforge-topbar" role="toolbar" aria-label="Aether Sky-Forge controls">
          <button
            type="button"
            className={`skyforge-btn${mapExpanded ? ' is-active' : ''}`}
            onClick={() => {
              stopSkyTour()
              useSkyForgeStore.getState().toggleMapExpanded()
            }}
            title="Open Sky-City Map (M)"
            aria-pressed={mapExpanded}
          >
            Map · {visitedCount}/{sections.length}
          </button>
          <button
            type="button"
            className={`skyforge-btn${mood !== 'day' ? ' is-active' : ''}`}
            onClick={() => useSkyForgeStore.getState().cycleMood()}
            title="Switch mood: Day, Sunset, Night (T)"
          >
            {SKYFORGE_MOOD_LABELS[mood]}
          </button>
          <button
            type="button"
            className={`skyforge-btn${rideMode === 'broom' ? ' is-active' : ''}`}
            onClick={() => useSkyForgeStore.getState().toggleRideMode()}
            title="Switch between Enchanted Broom and Dirigible Airship"
          >
            {rideMode === 'broom' ? 'Broom' : 'Airship'}
          </button>
          <a
            href="/Ansh-Shukla-Resume.pdf"
            target="_blank"
            rel="noreferrer"
            className="skyforge-btn skyforge-btn-resume"
            title="Open Ansh Shukla Resume PDF"
          >
            Resume
          </a>
          <button
            type="button"
            className={`skyforge-btn${moreOpen || tourActive || reelActive ? ' is-active' : ''}`}
            onClick={() => useSkyForgeStore.getState().toggleMoreOpen()}
            aria-expanded={moreOpen}
          >
            {moreOpen ? 'More ▾' : 'More ▴'}
          </button>
        </div>
      )}
    </div>
  )
}
