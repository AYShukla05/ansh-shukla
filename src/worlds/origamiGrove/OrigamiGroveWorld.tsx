import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Scene } from './Scene'
import { OrigamiTopBar } from './ui/OrigamiTopBar'
import { OrigamiDiscoveryModal } from './ui/OrigamiDiscoveryModal'
import { OrigamiMinimap } from './ui/OrigamiMinimap'
import { OrigamiTourBanner } from './ui/OrigamiTourBanner'
import { OrigamiWorldPortal } from './ui/OrigamiWorldPortal'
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
import { useCompanionStore } from '../../store/useCompanionStore'
import { getSection, sections } from '../../content/sections'
import { projects } from '../../content/projects'
import { districts, projectPavilions, type SectionId } from './districtLayout'
import {
  cancelArrivalIntro,
  resetTravelerSpawn,
  startArrivalIntro,
  teleportToSpot,
  teleportToSummit,
  triggerTravelerHop,
} from './travelerState'
import { useOrigamiStore } from './origamiStore'
import {
  disposeOrigamiAudio,
  playKotoChime,
  playOrigamiDiscoverySound,
  playTempleBell,
} from './origamiAudio'
import { startOrigamiTour, stopOrigamiTour } from './tour'
import { glideRingRuntime } from './glideRings'
import type { WorldComponentProps } from '../../config/worldRegistry'
import './ui/origami.css'

function useOrigamiDiscoveryChime(totalStops: number) {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const prevOpen = useRef<string | null>(null)

  useEffect(() => {
    if (openSectionId && openSectionId !== prevOpen.current) {
      playOrigamiDiscoverySound(visitedCount >= totalStops)
    }
    prevOpen.current = openSectionId
  }, [openSectionId, visitedCount, totalStops])
}

export function OrigamiGroveWorld({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)

  const nearProjectTitle = useOrigamiStore((s) => s.nearProjectTitle)
  const hudHidden = useOrigamiStore((s) => s.hudHidden)
  const portalOpen = useOrigamiStore((s) => s.portalOpen)
  const nearPortal = useOrigamiStore((s) => s.nearPortal)
  const nearBellShrine = useOrigamiStore((s) => s.nearBellShrine)
  const isBoatMode = useOrigamiStore((s) => s.isBoatMode)
  const isGliding = useOrigamiStore((s) => s.isGliding)
  const cranesToastVisible = useOrigamiStore((s) => s.cranesToastVisible)
  const summitToastVisible = useOrigamiStore((s) => s.summitToastVisible)
  const mood = useOrigamiStore((s) => s.mood)
  const pendingWorldCommand = useCompanionStore((s) => s.pendingWorldCommand)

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
  useOrigamiDiscoveryChime(districts.length)

  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  useEffect(() => {
    resetTravelerSpawn()
    glideRingRuntime.reset()
    useOrigamiStore.getState().resetTransientState()

    let handledDeepLink = false
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const projectParam = params.get('project')
      const sectionParam = params.get('section')
      const spotParam = params.get('spot')

      if (projectParam) {
        const matchPav = projectPavilions.find(
          (p) => p.title.toLowerCase() === projectParam.toLowerCase(),
        )
        if (matchPav) {
          cancelArrivalIntro()
          teleportToSpot(
            matchPav.approach[0],
            matchPav.approach[1],
            matchPav.position[0],
            matchPav.position[1],
          )
          useOrigamiStore.getState().setNearProject(matchPav.index, matchPav.title)
          useGameStore.getState().openPanel(`project::${matchPav.title}`)
          handledDeepLink = true
        }
      } else if (sectionParam) {
        const match = sections.find((s) => s.id.toLowerCase() === sectionParam.toLowerCase())
        const d = match ? districts.find((entry) => entry.id === (match.id as SectionId)) : undefined
        if (match && d) {
          cancelArrivalIntro()
          teleportToSpot(
            d.approach[0],
            d.approach[1],
            d.position[0],
            d.position[1],
          )
          useGameStore.getState().openPanel(match.id)
          handledDeepLink = true
        }
      } else if (spotParam === 'summit') {
        cancelArrivalIntro()
        teleportToSummit()
        handledDeepLink = true
      }
    }

    if (!handledDeepLink) {
      startArrivalIntro()
    }

    return () => {
      stopOrigamiTour(false)
      glideRingRuntime.reset()
      disposeOrigamiAudio()
      useOrigamiStore.getState().resetTransientState()
    }
  }, [])

  useEffect(() => {
    useCompanionStore.getState().setWorldHudHidden(hudHidden)
    return () => useCompanionStore.getState().setWorldHudHidden(false)
  }, [hudHidden])

  useEffect(() => {
    useCompanionStore.getState().setActiveAtmosphere(mood)
    return () => useCompanionStore.getState().setActiveAtmosphere(null)
  }, [mood])

  useEffect(() => {
    if (!summitToastVisible) return
    const timer = window.setTimeout(() => useOrigamiStore.getState().dismissSummitToast(), 6500)
    return () => window.clearTimeout(timer)
  }, [summitToastVisible])

  useEffect(() => {
    if (!cranesToastVisible) return
    const timer = window.setTimeout(() => useOrigamiStore.getState().dismissCranesToast(), 5800)
    return () => window.clearTimeout(timer)
  }, [cranesToastVisible])

  useEffect(() => {
    if (openSectionId) return
    useGameStore.getState().setControlsEnabled(!portalOpen)
  }, [openSectionId, portalOpen])

  // Handle commands dispatched from Ansh.ai companion
  useEffect(() => {
    if (!pendingWorldCommand || pendingWorldCommand.targetWorld !== 'origami-grove') return
    const cmd = pendingWorldCommand
    useCompanionStore.getState().consumeWorldCommand(cmd.id)
    const store = useOrigamiStore.getState()
    const game = useGameStore.getState()

    if (cmd.kind === 'start_tour') {
      if (game.openSectionId) game.closePanel()
      store.setPortalOpen(false)
      cancelArrivalIntro()
      startOrigamiTour()
    } else if (cmd.kind === 'stop_tour') {
      stopOrigamiTour(true)
    } else if (cmd.kind === 'visit_summit') {
      if (game.openSectionId) game.closePanel()
      store.setPortalOpen(false)
      cancelArrivalIntro()
      teleportToSummit()
    } else if (cmd.kind === 'set_lighting' && cmd.lightingMode) {
      if (cmd.lightingMode === 'morning' || cmd.lightingMode === 'golden' || cmd.lightingMode === 'dusk') {
        store.setMood(cmd.lightingMode)
      }
    } else if (cmd.kind === 'celebrate') {
      triggerTravelerHop()
      playKotoChime(4, true)
    } else if (cmd.kind === 'visit_district' && cmd.districtId) {
      const target = districts.find((d) => d.id === (cmd.districtId as SectionId))
      if (target) {
        store.setPortalOpen(false)
        cancelArrivalIntro()
        teleportToSpot(
          target.approach[0],
          target.approach[1],
          target.position[0],
          target.position[1],
        )
        if (cmd.openPanel) game.openPanel(target.id)
      }
    } else if (cmd.kind === 'inspect_project' && cmd.projectTitle) {
      const match = projects.find((p) => p.title.toLowerCase() === cmd.projectTitle?.toLowerCase())
      const pav = match ? projectPavilions.find((p) => p.title === match.title) : undefined
      if (match && pav) {
        store.setPortalOpen(false)
        cancelArrivalIntro()
        teleportToSpot(
          pav.approach[0],
          pav.approach[1],
          pav.position[0],
          pav.position[1],
        )
        store.setNearProject(pav.index, pav.title)
        game.openPanel(`project::${pav.title}`)
      }
    }
  }, [pendingWorldCommand])

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.repeat) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      const store = useOrigamiStore.getState()
      if (e.code === 'Escape') {
        if (store.tourActive) {
          stopOrigamiTour(true)
          return
        }
        if (store.portalOpen) store.setPortalOpen(false)
        return
      }
      const { controlsEnabled, openSectionId: active } = useGameStore.getState()
      if (active) return
      if (!controlsEnabled) return

      if (e.code === 'KeyH') {
        store.toggleHudHidden()
      } else if (e.code === 'KeyT') {
        store.cycleMood()
        playKotoChime(2, false)
      } else if (e.code === 'KeyR' && store.nearBellShrine) {
        store.ringBell()
        playTempleBell()
      } else if (e.code === 'Space' || e.code === 'KeyF') {
        triggerTravelerHop()
      } else if (e.code === 'KeyG' || ((e.code === 'KeyE' || e.code === 'Enter') && store.nearPortal && !nearBuildingId)) {
        store.setPortalOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nearBuildingId])

  const anyModalOpen = Boolean(openSectionId || portalOpen)

  const handlePromptEnter = (id: string) => {
    if (id === 'project' && nearProjectTitle) {
      openPanel(`project::${nearProjectTitle}`)
    } else {
      openPanel(id)
    }
  }

  return (
    <>
      <LoadingScreen kicker="Origami Grove" hint="Folding washi sheets & unfolding the crease-river..." />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <OrigamiDiscoveryModal />
      <OrigamiWorldPortal onEnterWorld={onEnterWorld} onExitWorld={onExitWorld} />
      {!hudHidden && (
        <>
          <TouchControls />
          {!anyModalOpen && <OrigamiTopBar />}
          {!anyModalOpen && <OrigamiTourBanner />}
          {!anyModalOpen && isGliding && (
            <div className="orig-mode-pill orig-mode-pill--glide">Paper Glider · Hold Space to float</div>
          )}
          {!anyModalOpen && !isGliding && isBoatMode && (
            <div className="orig-mode-pill">Paper Boat · Crossing the Crease-River</div>
          )}
          {!anyModalOpen && <OrigamiMinimap />}
          {!anyModalOpen && <ProximityPrompt stops={promptStops} onEnter={handlePromptEnter} />}
          {!anyModalOpen && nearPortal && !nearBuildingId && (
            <button
              type="button"
              className="enter-prompt"
              onClick={() => useOrigamiStore.getState().setPortalOpen(true)}
            >
              <span>World Compass</span>
              <strong>Press E or Tap</strong>
            </button>
          )}
          {!anyModalOpen && nearBellShrine && !nearPortal && (
            <button
              type="button"
              className="orig-bell-prompt"
              onClick={() => {
                useOrigamiStore.getState().ringBell()
                playTempleBell()
              }}
            >
              <span>Waterfall Bell</span>
              <strong>Press R or Tap to Ring</strong>
            </button>
          )}
          {!anyModalOpen && (
            <OnboardingHint
              desktopHint="WASD move · Drag to look · Space glide through gold rings · T mood · E enter · G worlds"
              touchHint="Drag joystick any direction · tap ENTER to open"
            />
          )}
          <AudioControl soundscapeName="Washi Breeze & Koto Chimes" />
          <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
          <div className={`completion-toast${summitToastVisible ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">Crane Summit Reached</div>
            <div className="completion-toast-body">
              Enjoy the panoramic view across the grove — jump off with Space to unfold your paper glider!
            </div>
          </div>
          <div className={`completion-toast${cranesToastVisible ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">All 5 Golden Cranes Gathered!</div>
            <div className="completion-toast-body">
              +20% glide &amp; river boat speed unlocked across Origami Grove.
            </div>
          </div>
        </>
      )}
      {hudHidden && !anyModalOpen && (
        <button
          type="button"
          className="orig-hud-restore"
          onClick={() => useOrigamiStore.getState().setHudHidden(false)}
          aria-label="Show HUD"
        >
          Show HUD <kbd>H</kbd>
        </button>
      )}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
