import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Scene } from './Scene'
import { ArcticDiscoveryModal } from './ui/ArcticDiscoveryModal'
import { TouchControls } from '../../ui/TouchControls'
import { ProximityPrompt } from '../../ui/shared/ProximityPrompt'
import { OnboardingHint } from '../../ui/shared/OnboardingHint'
import { AudioControl } from '../../ui/AudioControl'
import { CompletionToast } from '../../ui/shared/CompletionToast'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { useInteractionKeys } from '../../interaction/useInteractionKeys'
import { useAudioInit } from '../../audio/useAudioInit'
import { useGameStore } from '../../store/useGameStore'
import { getSection } from '../../content/sections'
import { districts } from './districtLayout'
import { resetPenguinSpawn, triggerPenguinHop } from './penguinState'
import { startArrivalIntro } from './cameraMode'
import { disposePolarAudio, playIceDiscoverySound } from './polarAudio'
import { useIceShowcaseStore } from './iceShowcaseState'
import { captureExpeditionPostcard } from './postcard'
import { fetchLiveAuroraKp, fetchSouthernAlpsWeather } from './spaceApi'
import { CameraModeControls } from './ui/CameraModeControls'
import { ExpeditionLogbook } from './ui/ExpeditionLogbook'
import { IceTouchActions } from './ui/IceTouchActions'
import { Minimap } from './ui/Minimap'
import { TelescopeModal } from './ui/TelescopeModal'
import { WorldPortalModal } from './ui/WorldPortalModal'
import type { WorldComponentProps } from '../../config/worldRegistry'

function useIceDiscoveryChime(totalStations: number) {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const prevOpen = useRef<string | null>(null)

  useEffect(() => {
    if (openSectionId && openSectionId !== prevOpen.current) {
      playIceDiscoverySound(visitedCount >= totalStations)
    }
    prevOpen.current = openSectionId
  }, [openSectionId, visitedCount, totalStations])
}

export function IceIslandWorld({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const nearProjectTitle = useIceShowcaseStore((s) => s.nearProjectTitle)
  const hudHidden = useIceShowcaseStore((s) => s.hudHidden)
  const logbookOpen = useIceShowcaseStore((s) => s.logbookOpen)
  const portalOpen = useIceShowcaseStore((s) => s.portalOpen)
  const nearPortal = useIceShowcaseStore((s) => s.nearPortal)
  const telescopeOpen = useIceShowcaseStore((s) => s.telescopeOpen)
  const nearTelescope = useIceShowcaseStore((s) => s.nearTelescope)
  const summitToastVisible = useIceShowcaseStore((s) => s.summitToastVisible)
  const descentToast = useIceShowcaseStore((s) => s.descentToast)

  const promptStops = useMemo(
    () =>
      districts.map((d) =>
        d.id === 'project' && nearProjectTitle
          ? { id: d.id, label: `Project · ${nearProjectTitle.split('—')[0].split('-')[0].trim()}` }
          : d,
      ),
    [nearProjectTitle],
  )

  useInteractionKeys()
  useAudioInit()
  useIceDiscoveryChime(districts.length)

  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  useEffect(() => {
    resetPenguinSpawn()
    startArrivalIntro()
    const telemetryController = new AbortController()
    fetchLiveAuroraKp(telemetryController.signal)
      .then((res) => {
        useIceShowcaseStore.getState().setLiveKpIndex(res.kpIndex)
      })
      .catch(() => {})
    fetchSouthernAlpsWeather(telemetryController.signal)
      .then((w) => {
        useIceShowcaseStore.getState().setLiveWeather(w)
      })
      .catch(() => {})

    return () => {
      telemetryController.abort()
      disposePolarAudio()
      const store = useIceShowcaseStore.getState()
      store.setNearProject(null, null)
      store.setHudHidden(false)
      store.setLogbookOpen(false)
      store.setPortalOpen(false)
      store.setNearPortal(false)
      store.setTelescopeOpen(false)
      store.setNearTelescope(false)
      store.dismissSummitToast()
      store.setDescentToast(null)
      store.setSlalomGateIndex(0)
      store.setSkyMood('midnight')
    }
  }, [])

  useEffect(() => {
    if (!summitToastVisible) return
    const timer = window.setTimeout(() => {
      useIceShowcaseStore.getState().dismissSummitToast()
    }, 7000)
    return () => window.clearTimeout(timer)
  }, [summitToastVisible])

  useEffect(() => {
    if (!descentToast) return
    const timer = window.setTimeout(() => {
      useIceShowcaseStore.getState().setDescentToast(null)
    }, 5200)
    return () => window.clearTimeout(timer)
  }, [descentToast])

  useEffect(() => {
    if (openSectionId) return
    useGameStore.getState().setControlsEnabled(!(logbookOpen || portalOpen || telescopeOpen))
  }, [openSectionId, logbookOpen, portalOpen, telescopeOpen])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.repeat) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      const showcase = useIceShowcaseStore.getState()
      if (e.code === 'Escape') {
        if (showcase.telescopeOpen) showcase.setTelescopeOpen(false)
        else if (showcase.logbookOpen) showcase.setLogbookOpen(false)
        else if (showcase.portalOpen) showcase.setPortalOpen(false)
        return
      }
      const { controlsEnabled, openSectionId: activeSection } = useGameStore.getState()
      if (activeSection) return
      if (e.code === 'KeyL' && !showcase.portalOpen && !showcase.telescopeOpen) {
        showcase.setLogbookOpen(!showcase.logbookOpen)
        return
      }
      if (!controlsEnabled) return
      if (e.code === 'KeyH') {
        showcase.toggleHudHidden()
      } else if (e.code === 'KeyP') {
        captureExpeditionPostcard()
      } else if (e.code === 'KeyT') {
        showcase.toggleSkyMood()
      } else if (e.code === 'KeyF') {
        triggerPenguinHop()
      } else if (e.code === 'KeyG' || ((e.code === 'KeyE' || e.code === 'Enter') && showcase.nearPortal && !nearBuildingId)) {
        showcase.setPortalOpen(true)
      } else if ((e.code === 'KeyE' || e.code === 'Enter') && showcase.nearTelescope && !nearBuildingId) {
        showcase.setTelescopeOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nearBuildingId])

  const anyModalOpen = Boolean(openSectionId || logbookOpen || portalOpen || telescopeOpen)

  return (
    <>
      <LoadingScreen kicker="Aurora Isle" hint="Sculpting the glaciers & igniting the aurora sky..." />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <ArcticDiscoveryModal />
      <ExpeditionLogbook />
      <TelescopeModal />
      <WorldPortalModal onEnterWorld={onEnterWorld} onExitWorld={onExitWorld} />
      {!hudHidden && (
        <>
          <TouchControls />
          {!anyModalOpen && <Minimap />}
          {!anyModalOpen && <CameraModeControls />}
          {!anyModalOpen && <IceTouchActions />}
          {!anyModalOpen && <ProximityPrompt stops={promptStops} onEnter={(id) => openPanel(id)} />}
          {!anyModalOpen && nearPortal && !nearBuildingId && (
            <button
              type="button"
              className="enter-prompt"
              onClick={() => useIceShowcaseStore.getState().setPortalOpen(true)}
            >
              <span>World Compass</span>
              <strong>Press E or Tap</strong>
            </button>
          )}
          {!anyModalOpen && nearTelescope && !nearBuildingId && !nearPortal && (
            <button
              type="button"
              className="enter-prompt"
              onClick={() => useIceShowcaseStore.getState().setTelescopeOpen(true)}
            >
              <span>Space Telescope</span>
              <strong>Press E or Tap</strong>
            </button>
          )}
          {!anyModalOpen && (
            <OnboardingHint
              desktopHint="WASD waddle · Space slide · F hop · L logbook · T sky · E enter · H photo"
              touchHint="Drag to waddle · tap Belly Slide · tap ENTER to open"
            />
          )}
          <AudioControl />
          <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
          <div className={`completion-toast ice-summit-toast${summitToastVisible ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">Southern Alps Summit Reached</div>
            <div className="completion-toast-body">
              Flag raised — drag 360° to observe the island &amp; ocean, inspect the Space Telescope, or ride the west Glacier Chute down!
            </div>
          </div>
          <div className={`completion-toast ice-summit-toast${descentToast ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">{descentToast ?? ''}</div>
            <div className="completion-toast-body">
              Carved straight from the Southern Alps ridge onto the Frozen Lagoon ice sheet.
            </div>
          </div>
        </>
      )}
      {hudHidden && !anyModalOpen && (
        <button
          type="button"
          className="ice-hud-restore-btn"
          onClick={() => useIceShowcaseStore.getState().setHudHidden(false)}
          aria-label="Show HUD"
        >
          Show HUD <kbd>H</kbd>
        </button>
      )}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
