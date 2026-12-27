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
import { getSection, sections } from '../../content/sections'
import { projects } from '../../content/projects'
import { districts, type SectionId } from './districtLayout'
import { LAGOON_CENTER } from './islandConfig'
import { glideToLandmark, glideToSummit, resetPenguinSpawn, triggerPenguinHop } from './penguinState'
import { cameraModeState, cancelArrivalIntro, resetCameraMode, startArrivalIntro } from './cameraMode'
import { disposePolarAudio, playIceDiscoverySound } from './polarAudio'
import { useIceShowcaseStore, type SkyMood } from './iceShowcaseState'
import { useCompanionStore } from '../../store/useCompanionStore'
import { captureExpeditionPostcard } from './postcard'
import { fetchLiveAuroraKp, fetchSouthernAlpsWeather } from './spaceApi'
import { CameraModeControls } from './ui/CameraModeControls'
import { ExpeditionLogbook } from './ui/ExpeditionLogbook'
import { IceTopBar } from './ui/IceTopBar'
import { IceTouchActions } from './ui/IceTouchActions'
import { Minimap } from './ui/Minimap'
import { TelescopeModal } from './ui/TelescopeModal'
import { WorldPortalModal } from './ui/WorldPortalModal'
import { IceTourBanner } from './ui/IceTourBanner'
import { startIceTour, stopIceTour } from './tour'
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
  const crystalToastVisible = useIceShowcaseStore((s) => s.crystalToastVisible)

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
    useIceShowcaseStore.getState().resetCrystals()

    let handledDeepLink = false
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const projectParam = params.get('project')
      const sectionParam = params.get('section')
      const spotParam = params.get('spot')

      if (projectParam) {
        const matchIdx = projects.findIndex((p) => p.title.toLowerCase() === projectParam.toLowerCase())
        const projectDistrict = districts.find((d) => d.id === 'project')
        if (matchIdx !== -1 && projectDistrict) {
          const match = projects[matchIdx]
          cancelArrivalIntro()
          glideToLandmark(
            projectDistrict.position[0],
            projectDistrict.position[1],
            LAGOON_CENTER[0],
            LAGOON_CENTER[1],
          )
          cameraModeState.snapPending = true
          useIceShowcaseStore.getState().setNearProject(matchIdx, match.title)
          useGameStore.getState().openPanel(`project::${match.title}`)
          handledDeepLink = true
        }
      } else if (sectionParam) {
        const match = sections.find((s) => s.id.toLowerCase() === sectionParam.toLowerCase())
        const targetDistrict = match ? districts.find((d) => d.id === (match.id as SectionId)) : undefined
        if (match && targetDistrict) {
          cancelArrivalIntro()
          glideToLandmark(
            targetDistrict.position[0],
            targetDistrict.position[1],
            LAGOON_CENTER[0],
            LAGOON_CENTER[1],
          )
          cameraModeState.snapPending = true
          useGameStore.getState().openPanel(match.id)
          handledDeepLink = true
        }
      } else if (spotParam === 'summit') {
        cancelArrivalIntro()
        glideToSummit()
        cameraModeState.snapPending = true
        handledDeepLink = true
      }
    }

    if (!handledDeepLink) {
      startArrivalIntro()
    }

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
      stopIceTour(false)
      disposePolarAudio()
      const store = useIceShowcaseStore.getState()
      store.setNearProject(null, null)
      store.setHudHidden(false)
      store.setLogbookOpen(false)
      store.setMapExpanded(false)
      store.setPortalOpen(false)
      store.setNearPortal(false)
      store.setTelescopeOpen(false)
      store.setNearTelescope(false)
      store.dismissSummitToast()
      store.setDescentToast(null)
      store.setSlalomGateIndex(0)
      store.setSkyMood('midnight')
      store.resetCrystals()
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
    if (!crystalToastVisible) return
    const timer = window.setTimeout(() => {
      useIceShowcaseStore.getState().dismissCrystalToast()
    }, 5600)
    return () => window.clearTimeout(timer)
  }, [crystalToastVisible])

  const skyMood = useIceShowcaseStore((s) => s.skyMood)
  const pendingWorldCommand = useCompanionStore((s) => s.pendingWorldCommand)

  useEffect(() => {
    useCompanionStore.getState().setWorldHudHidden(hudHidden || telescopeOpen)
    return () => useCompanionStore.getState().setWorldHudHidden(false)
  }, [hudHidden, telescopeOpen])

  const prevSkyRef = useRef<SkyMood | null>(null)
  const appReady = useGameStore((s) => s.appReady)

  useEffect(() => {
    useCompanionStore.getState().setActiveAtmosphere(skyMood)
    if (prevSkyRef.current !== null && prevSkyRef.current !== skyMood && useGameStore.getState().appReady) {
      useCompanionStore.getState().showReaction(
        `ice:sky:${skyMood}`,
        skyMood === 'alpenglow'
          ? 'Alpenglow across the glaciers — want a guided tour?'
          : 'Polar midnight is back — want me to guide the expedition?',
        'Start the guided expedition of Aurora Isle',
      )
    }
    prevSkyRef.current = skyMood
    return () => useCompanionStore.getState().setActiveAtmosphere(null)
  }, [skyMood])

  useEffect(() => {
    if (!appReady || !nearBuildingId || openSectionId) return
    const key = nearBuildingId === 'project' && nearProjectTitle ? `project::${nearProjectTitle}` : nearBuildingId
    const reactions: Record<string, { text: string; prompt: string }> = {
      about: {
        text: 'At the igloo village — want a crisp overview of Ansh’s value?',
        prompt: 'Why should we hire Ansh?',
      },
      skills: {
        text: 'Inside the Prism Observatory — want to test a role against Ansh’s stack?',
        prompt: 'How can Ansh help our team across full-stack and AI?',
      },
      experience: {
        text: '3+ years across defense, automotive, healthcare, and e-commerce.',
        prompt: 'Summarize Ansh’s biggest wins from his work experience.',
      },
      education: {
        text: 'B.Tech 8.81 CGPA plus GATE 2025 in CS & Data Analytics.',
        prompt: 'Tell me about Ansh’s education and GATE 2025 achievement.',
      },
      contact: {
        text: 'Radio outpost! Want me to copy Ansh’s email or pull up his resume?',
        prompt: 'Copy Ansh’s email and show me his resume link.',
      },
      'project::SmartKart': {
        text: 'SmartKart — 4 AI features and 208 automated checks. Want the highlights?',
        prompt: 'Explain SmartKart in plain English and why it matters to a business.',
      },
      'project::LoreTrace': {
        text: 'LoreTrace cut off-topic AI replies by 75%. Want the quick story?',
        prompt: 'Explain LoreTrace in plain English and how it keeps AI answers accurate.',
      },
      'project::Interactive Portfolio Worlds': {
        text: 'Both 3D worlds are built from scratch with custom shaders and Web Audio.',
        prompt: 'Tell me what makes this interactive portfolio site stand out.',
      },
    }
    const match = reactions[key]
    if (match) {
      useCompanionStore.getState().showReaction(`ice:near:${key}`, match.text, match.prompt)
    }
  }, [appReady, nearBuildingId, nearProjectTitle, openSectionId])

  useEffect(() => {
    if (!crystalToastVisible) return
    useCompanionStore.getState().showReaction(
      'ice:crystals',
      'All 5 Aurora Shards collected! Want to check Ansh’s standout projects?',
      'Show me Ansh’s standout projects',
    )
  }, [crystalToastVisible])

  useEffect(() => {
    if (!summitToastVisible) return
    useCompanionStore.getState().showReaction(
      'ice:summit',
      'Flag planted on the summit — ready to grab Ansh’s resume or reach out?',
      'How can I reach Ansh or grab his resume?',
    )
  }, [summitToastVisible])

  useEffect(() => {
    if (!pendingWorldCommand || pendingWorldCommand.targetWorld !== 'ice-island') return
    const cmd = pendingWorldCommand
    useCompanionStore.getState().consumeWorldCommand(cmd.id)
    const showcase = useIceShowcaseStore.getState()
    const game = useGameStore.getState()

    if (cmd.kind === 'start_tour') {
      if (game.openSectionId) game.closePanel()
      showcase.setLogbookOpen(false)
      showcase.setPortalOpen(false)
      showcase.setTelescopeOpen(false)
      cancelArrivalIntro()
      startIceTour()
    } else if (cmd.kind === 'stop_tour') {
      stopIceTour(true)
    } else if (cmd.kind === 'visit_summit') {
      if (game.openSectionId) game.closePanel()
      showcase.setPortalOpen(false)
      cancelArrivalIntro()
      glideToSummit()
      cameraModeState.snapPending = true
    } else if (cmd.kind === 'set_lighting' && cmd.lightingMode) {
      if (cmd.lightingMode === 'midnight' || cmd.lightingMode === 'alpenglow') {
        showcase.setSkyMood(cmd.lightingMode as SkyMood)
        showcase.setDescentToast(cmd.lightingMode === 'alpenglow' ? 'Sky shifted to Alpenglow' : 'Sky shifted to Polar Midnight')
      }
    } else if (cmd.kind === 'celebrate') {
      triggerPenguinHop()
      useCompanionStore.getState().triggerWave(1200)
    } else if (cmd.kind === 'visit_district' && cmd.districtId) {
      const target = districts.find((d) => d.id === (cmd.districtId as SectionId))
      if (target) {
        showcase.setPortalOpen(false)
        cancelArrivalIntro()
        glideToLandmark(target.position[0], target.position[1], LAGOON_CENTER[0], LAGOON_CENTER[1])
        cameraModeState.snapPending = true
        if (cmd.openPanel) {
          game.openPanel(target.id)
        } else if (game.openSectionId) {
          game.closePanel()
        }
      }
    } else if (cmd.kind === 'inspect_project' && cmd.projectTitle) {
      const matchIdx = projects.findIndex((p) => p.title.toLowerCase() === cmd.projectTitle?.toLowerCase())
      const projectDistrict = districts.find((d) => d.id === 'project')
      if (matchIdx !== -1 && projectDistrict) {
        const match = projects[matchIdx]
        showcase.setPortalOpen(false)
        cancelArrivalIntro()
        glideToLandmark(projectDistrict.position[0], projectDistrict.position[1], LAGOON_CENTER[0], LAGOON_CENTER[1])
        cameraModeState.snapPending = true
        showcase.setNearProject(matchIdx, match.title)
        game.openPanel(`project::${match.title}`)
      }
    }
  }, [pendingWorldCommand])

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
        if (showcase.tourActive) {
          stopIceTour(true)
          return
        }
        if (showcase.telescopeOpen) showcase.setTelescopeOpen(false)
        else if (showcase.logbookOpen) showcase.setLogbookOpen(false)
        else if (showcase.portalOpen) showcase.setPortalOpen(false)
        else if (cameraModeState.mode === 'topdown' || cameraModeState.mode === 'aurora') resetCameraMode()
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
          {!anyModalOpen && <IceTopBar />}
          {!anyModalOpen && <IceTourBanner />}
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
              desktopHint="WASD / Arrows · Drag orbit · B bird's-eye · R recenter · T sky · M map · G portal · Space slide · F hop · H hide · E enter"
              touchHint="Drag joystick any direction · Belly Slide · Hop"
            />
          )}
          <AudioControl
            soundscapeName="Polar Wind, Glass Harp & Bowed-Ice Celesta"
            nowPlaying="Nordic Glass Harp & Celesta"
            showMusicToggle
          />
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
          <div
            className={`completion-toast ice-summit-toast ice-crystal-toast${crystalToastVisible ? '' : ' completion-toast-hidden'}`}
          >
            <div className="completion-toast-title">Aurora Dash Unlocked!</div>
            <div className="completion-toast-body">
              All 5 Aurora Shards collected — +20% glide speed and Aurora Halo Crown active!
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
