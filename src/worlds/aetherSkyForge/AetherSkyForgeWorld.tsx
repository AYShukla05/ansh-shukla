import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAudioInit } from '../../audio/useAudioInit'
import type { WorldComponentProps } from '../../config/worldRegistry'
import { getSection } from '../../content/sections'
import { useInteractionKeys } from '../../interaction/useInteractionKeys'
import { useGameStore } from '../../store/useGameStore'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { CompletionToast } from '../../ui/shared/CompletionToast'
import { OnboardingHint } from '../../ui/shared/OnboardingHint'
import { ProximityPrompt } from '../../ui/shared/ProximityPrompt'
import { TouchControls } from '../../ui/TouchControls'
import { airshipState, resetAirshipSpawn } from './airshipState'
import { cancelSkyArrivalIntro, resetSkyCameraBehindShip, skyCameraState, startSkyArrivalIntro } from './cameraMode'
import { getSkyZoneLabel, SKY_DISTRICTS } from './islandLayout'
import { SKYFORGE_MOOD_SUBTITLES } from './palette'
import { Scene } from './Scene'
import {
  disposeSkyForgeAudio,
  playAirshipHorn,
  playSkyDiscoverySound,
  startSkyForgeAmbience,
} from './skyForgeAudio'
import { useSkyForgeStore } from './skyForgeStore'
import { stopSkyTour } from './tour'
import { SkyFlightControls } from './ui/SkyFlightControls'
import { SkyForgeDiscoveryModal } from './ui/SkyForgeDiscoveryModal'
import { SkyForgeMinimap } from './ui/SkyForgeMinimap'
import { SkyForgePortalModal } from './ui/SkyForgePortalModal'
import { SkyForgeTopBar } from './ui/SkyForgeTopBar'
import { SkyForgeTourBanner } from './ui/SkyForgeTourBanner'

function useDiscoveryChime(total: number) {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const prevOpen = useRef<string | null>(null)
  useEffect(() => {
    if (openSectionId && openSectionId !== prevOpen.current) {
      playSkyDiscoverySound(visitedCount >= total)
    }
    prevOpen.current = openSectionId
  }, [openSectionId, visitedCount, total])
}

export function AetherSkyForgeWorld({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const mood = useSkyForgeStore((s) => s.mood)
  const hudHidden = useSkyForgeStore((s) => s.hudHidden)
  const portalOpen = useSkyForgeStore((s) => s.portalOpen)
  const nearPortal = useSkyForgeStore((s) => s.nearPortal)
  const activeVista = useSkyForgeStore((s) => s.activeVista)
  const crystalToastVisible = useSkyForgeStore((s) => s.crystalToastVisible)
  const magicToast = useSkyForgeStore((s) => s.magicToast)
  const magicToastId = useSkyForgeStore((s) => s.magicToastId)
  const rideMode = useSkyForgeStore((s) => s.rideMode)
  const hoveredDistrict = useSkyForgeStore((s) => s.hoveredDistrict)
  const [zoneLabel, setZoneLabel] = useState(() => getSkyZoneLabel(airshipState.position.x, airshipState.position.z))
  const lastZoneRef = useRef(zoneLabel)

  const promptStops = useMemo(
    () => SKY_DISTRICTS.map((d) => ({ id: d.id, label: `${d.landmark} · ${d.zone}` })),
    [],
  )

  useInteractionKeys()
  useAudioInit()
  useDiscoveryChime(SKY_DISTRICTS.length)

  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  useEffect(() => {
    resetAirshipSpawn()
    startSkyArrivalIntro()
    startSkyForgeAmbience(() => useSkyForgeStore.getState().mood)

    const zoneTimer = window.setInterval(() => {
      const next = getSkyZoneLabel(airshipState.position.x, airshipState.position.z)
      if (next !== lastZoneRef.current) {
        lastZoneRef.current = next
        setZoneLabel(next)
      }
    }, 180)

    return () => {
      window.clearInterval(zoneTimer)
      stopSkyTour()
      disposeSkyForgeAudio()
      const sf = useSkyForgeStore.getState()
      sf.setMood('day')
      sf.setHudHidden(false)
      sf.setDockCollapsed(false)
      sf.setMoreOpen(false)
      sf.setMapExpanded(false)
      sf.setPortalOpen(false)
      sf.setNearPortal(false)
      sf.setReelActive(false)
      sf.setActiveVista(null)
      sf.setHoveredDistrict(null)
    }
  }, [])

  useEffect(() => {
    if (!crystalToastVisible) return
    const t = window.setTimeout(() => useSkyForgeStore.getState().dismissCrystalToast(), 5200)
    return () => window.clearTimeout(t)
  }, [crystalToastVisible])

  useEffect(() => {
    if (!magicToast) return
    const t = window.setTimeout(() => useSkyForgeStore.getState().setMagicToast(null), 2800)
    return () => window.clearTimeout(t)
  }, [magicToast, magicToastId])

  useEffect(() => {
    if (openSectionId) return
    useGameStore.getState().setControlsEnabled(!portalOpen)
  }, [openSectionId, portalOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      const sf = useSkyForgeStore.getState()
      if (e.code === 'Escape') {
        if (sf.moreOpen) {
          sf.setMoreOpen(false)
          return
        }
        if (sf.reelActive) {
          sf.setReelActive(false)
          sf.setActiveVista(null)
          skyCameraState.vistaPos = null
          skyCameraState.vistaLookAt = null
          return
        }
        if (sf.tourActive) {
          stopSkyTour()
          return
        }
        if (sf.portalOpen) {
          sf.setPortalOpen(false)
          return
        }
        if (skyCameraState.mode === 'overview') {
          resetSkyCameraBehindShip(sf.rideMode, airshipState.yaw)
        }
        return
      }
      const { controlsEnabled, openSectionId: activeSection } = useGameStore.getState()
      if (activeSection || !controlsEnabled) return
      if (e.code === 'KeyH') sf.toggleHudHidden()
      else if (e.code === 'KeyB') {
        stopSkyTour()
        cancelSkyArrivalIntro()
        sf.setReelActive(false)
        sf.setActiveVista(null)
        skyCameraState.vistaPos = null
        skyCameraState.vistaLookAt = null
        skyCameraState.mode = skyCameraState.mode === 'overview' ? 'follow' : 'overview'
        skyCameraState.snapPending = false
      }
      else if (e.code === 'KeyT') sf.cycleMood()
      else if (e.code === 'KeyF') {
        if (sf.rideMode === 'broom') {
          sf.castSpell()
        } else {
          sf.triggerHorn()
          playAirshipHorn()
        }
      } else if (e.code === 'KeyQ' && sf.rideMode === 'broom') {
        sf.triggerBarrelRoll()
      } else if (e.code === 'KeyR') {
        stopSkyTour()
        cancelSkyArrivalIntro()
        sf.setReelActive(false)
        resetSkyCameraBehindShip(sf.rideMode, airshipState.yaw)
      } else if (e.code === 'KeyV') {
        stopSkyTour()
        cancelSkyArrivalIntro()
        const next = !sf.reelActive
        sf.setReelActive(next)
        if (!next) {
          sf.setActiveVista(null)
          skyCameraState.vistaPos = null
          skyCameraState.vistaLookAt = null
        }
      } else if (e.code === 'KeyG' || ((e.code === 'KeyE' || e.code === 'Enter') && sf.nearPortal && !nearBuildingId)) {
        sf.setPortalOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nearBuildingId])

  const anyModalOpen = Boolean(openSectionId || portalOpen)

  return (
    <>
      <LoadingScreen kicker="Aether Sky-Forge" hint="Winding the brass gears & lighting the sky lanterns..." />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <SkyForgeDiscoveryModal />
      <SkyForgePortalModal onEnterWorld={onEnterWorld} onExitWorld={onExitWorld} />

      {!hudHidden && (
        <>
          <TouchControls />
          {!anyModalOpen && <SkyForgeTopBar />}
          {!anyModalOpen && <SkyForgeTourBanner />}
          {!anyModalOpen && <SkyForgeMinimap />}
          {!anyModalOpen && <SkyFlightControls />}
          {!anyModalOpen && <ProximityPrompt stops={promptStops} onEnter={(id) => openPanel(id)} />}
          {!anyModalOpen && nearPortal && !nearBuildingId && (
            <button
              type="button"
              className="enter-prompt"
              onClick={() => useSkyForgeStore.getState().setPortalOpen(true)}
            >
              <span>Astral World Gateway</span>
              <strong>Press E or Tap</strong>
            </button>
          )}
          {!anyModalOpen && (
            <OnboardingHint
              desktopHint={
                rideMode === 'broom'
                  ? "WASD fly · Drag orbit · Space/Ctrl alt · Shift boost · B bird's-eye · R recenter · T mood · V reel · M map · G portal · Q roll · F spell · H hide · E enter"
                  : "WASD fly · Drag orbit · Space/Ctrl alt · Shift boost · B bird's-eye · R recenter · T mood · V reel · M map · G portal · F horn · H hide · E enter"
              }
              touchHint="Drag joystick any direction to glide · Right pad ▲/▼ climb & dive · Map to visit landmarks"
            />
          )}
          {!anyModalOpen && !activeVista && (
            <div className="skyforge-zone-line" aria-live="off">
              <span>{zoneLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="skyforge-zone-mood">{SKYFORGE_MOOD_SUBTITLES[mood]}</span>
            </div>
          )}
          {hoveredDistrict && !anyModalOpen && (
            <div
              className="skyforge-hover-label"
              style={{ left: Math.min(window.innerWidth - 220, Math.max(12, hoveredDistrict.x + 14)), top: Math.max(12, hoveredDistrict.y - 36) }}
              aria-hidden="true"
            >
              <strong>{hoveredDistrict.landmark}</strong>
              <span> · {hoveredDistrict.label}</span>
            </div>
          )}
          {activeVista && !anyModalOpen && (
            <div className="skyforge-vista-card" role="status">
              <div className="skyforge-vista-head">
                <span>{activeVista.label}</span>
                <button
                  type="button"
                  className="skyforge-mini-btn"
                  onClick={() => {
                    useSkyForgeStore.getState().setReelActive(false)
                    useSkyForgeStore.getState().setActiveVista(null)
                    skyCameraState.vistaPos = null
                    skyCameraState.vistaLookAt = null
                  }}
                >
                  ×
                </button>
              </div>
              <strong>{activeVista.title}</strong>
              <p>{activeVista.note}</p>
            </div>
          )}
          <CompletionToast sectionIds={SKY_DISTRICTS.filter((d) => getSection(d.id)).map((d) => d.id)} />
          <div className={`completion-toast skyforge-toast${crystalToastVisible ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">All 5 Aether Crystals Collected</div>
            <div className="completion-toast-body">
              Your broom & dirigible now cruise 25% faster across the realm!
            </div>
          </div>
          {magicToast && !crystalToastVisible && (
            <div className="completion-toast skyforge-toast" role="status" aria-live="polite">
              <div className="completion-toast-title">{magicToast}</div>
            </div>
          )}
        </>
      )}

      {hudHidden && !anyModalOpen && (
        <button
          type="button"
          className="skyforge-restore-btn"
          onClick={() => useSkyForgeStore.getState().setHudHidden(false)}
        >
          Show HUD <kbd>H</kbd>
        </button>
      )}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
