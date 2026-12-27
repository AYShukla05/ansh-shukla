import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Scene } from './Scene'
import { ContentPanel } from '../../ui/ContentPanel'
import { TouchControls } from '../../ui/TouchControls'
import { ProximityPrompt } from '../../ui/shared/ProximityPrompt'
import { OnboardingHint } from '../../ui/shared/OnboardingHint'
import { AudioControl } from '../../ui/AudioControl'
import { CompletionToast } from '../../ui/shared/CompletionToast'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { useInteractionKeys } from '../../interaction/useInteractionKeys'
import { useAudioInit } from '../../audio/useAudioInit'
import { usePanelSound } from '../../audio/usePanelSound'
import { useGameStore } from '../../store/useGameStore'
import { getSection, sections } from '../../content/sections'
import { projects } from '../../content/projects'
import { districts, type SectionId } from './districtLayout'
import { HARBOUR_PROJECT_STOPS } from './harbourLayout'
import {
  clearPostcardCamera,
  clearWalkTarget,
  finishGlideNow,
  glideToDistrict,
  glideToProjectShip,
  glideToSpot,
  hopToDistrict,
  hopToProjectShip,
  hopToSpot,
  resetClimbProgress,
  stopGlide,
  stopRainbowSlide,
  triggerDustBurst,
} from './navigation'
import { characterState, resetCharacterSpawn } from './characterState'
import { armCameraIntro, cameraModeState, cancelCameraIntro, resetCameraMode } from './cameraMode'
import { resetRaftState } from './raftState'
import { useChocoStore, type LightingMode } from './chocoStore'
import { useCompanionStore } from '../../store/useCompanionStore'
import { stopChocoAmbience } from './chocoAudio'
import { CameraModeControls } from './ui/CameraModeControls'
import { ChocoTopBar } from './ui/ChocoTopBar'
import { PostcardOverlay } from './ui/PostcardOverlay'
import { TelescopeOverlay } from './ui/TelescopeOverlay'
import { SummitActionPrompt } from './ui/SummitActionPrompt'
import { Minimap } from './ui/Minimap'
import { WaferRaftPrompt } from './ui/WaferRaftPrompt'
import { ChocoWorldPortalModal } from './ui/ChocoWorldPortalModal'
import { ChocoTourBanner } from './ui/ChocoTourBanner'
import { startChocoTour, stopChocoTour } from './tour'
import { CandidatePickerScene } from './CandidatePickerScene'
import type { WorldComponentProps } from '../../config/worldRegistry'

// Dev-only: /worlds/choco-island?charpick swaps the whole world for the
// four-avatar picker. Read once at module load — it never changes mid-session.
const CHAR_PICK =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('charpick')

const CHOCO_PATH = '/worlds/choco-island'

export function ChocoIslandWorld({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const didBootstrapRef = useRef(false)
  const openPanel = useGameStore((s) => s.openPanel)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const focusedProjectTitle = useGameStore((s) => s.focusedProjectTitle)
  const starCelebrationAt = useChocoStore((s) => s.starCelebrationAt)
  const summitCelebrationAt = useChocoStore((s) => s.summitCelebrationAt)
  const postcardMode = useChocoStore((s) => s.postcardMode)
  const telescopeActive = useChocoStore((s) => s.telescopeActive)
  const gliding = useChocoStore((s) => s.gliding)
  const sliding = useChocoStore((s) => s.sliding)
  const nearPortal = useChocoStore((s) => s.nearPortal)
  const portalOpen = useChocoStore((s) => s.portalOpen)
  const toastMessage = useChocoStore((s) => s.toastMessage)
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const [dismissedSummitAt, setDismissedSummitAt] = useState<number | null>(null)
  const [dismissedToastAt, setDismissedToastAt] = useState<number | null>(null)

  useInteractionKeys()
  useAudioInit()
  usePanelSound()

  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  // Reset ephemeral singletons and honor optional deep-link query params
  // (?project=SmartKart, ?section=skills, ?spot=summit|trail).
  useEffect(() => {
    resetCharacterSpawn()
    resetCameraMode()
    resetRaftState()
    clearWalkTarget()
    resetClimbProgress()
    stopRainbowSlide()
    stopGlide()
    clearPostcardCamera()
    useChocoStore.getState().resetChocoSession()

    let handledDeepLink = false
    if (typeof window !== 'undefined' && !CHAR_PICK) {
      const params = new URLSearchParams(window.location.search)
      const projectParam = params.get('project')
      const sectionParam = params.get('section')
      const spotParam = params.get('spot')

      if (projectParam) {
        const match = projects.find((p) => p.title.toLowerCase() === projectParam.toLowerCase())
        if (match) {
          cancelCameraIntro()
          hopToProjectShip(match.title, true)
          useGameStore.getState().openPanel(`project::${match.title}`)
          handledDeepLink = true
        }
      } else if (sectionParam) {
        const match = sections.find((s) => s.id.toLowerCase() === sectionParam.toLowerCase())
        if (match) {
          cancelCameraIntro()
          hopToDistrict(match.id as SectionId, true)
          useGameStore.getState().openPanel(match.id)
          handledDeepLink = true
        }
      } else if (spotParam === 'summit' || spotParam === 'trail') {
        cancelCameraIntro()
        hopToSpot(spotParam, true)
        handledDeepLink = true
      }
    }

    if (!handledDeepLink) {
      armCameraIntro()
    }
    didBootstrapRef.current = true

    return () => {
      didBootstrapRef.current = false
      stopChocoTour(false)
      clearWalkTarget()
      stopRainbowSlide()
      stopGlide()
      clearPostcardCamera()
      resetClimbProgress()
      stopChocoAmbience()
      document.body.classList.remove('choco-postcard-mode')
      document.body.classList.remove('choco-telescope-mode')
      document.body.style.cursor = ''
    }
  }, [])

  // Sync URL query params with the open folio/project for shareable links.
  useEffect(() => {
    if (!didBootstrapRef.current || CHAR_PICK || typeof window === 'undefined') return
    if (!window.location.pathname.startsWith(CHOCO_PATH)) return
    const url = new URL(window.location.href)
    if (openSectionId) {
      url.searchParams.delete('spot')
      if (openSectionId === 'project' && focusedProjectTitle) {
        url.searchParams.delete('section')
        url.searchParams.set('project', focusedProjectTitle)
      } else {
        url.searchParams.delete('project')
        url.searchParams.set('section', openSectionId)
      }
    } else {
      url.searchParams.delete('section')
      url.searchParams.delete('project')
    }
    const next = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next !== current) {
      window.history.replaceState(null, '', next)
    }
  }, [openSectionId, focusedProjectTitle])

  // Toggle body class for Postcard Mode so outer WorldManager chrome hides cleanly.
  useEffect(() => {
    document.body.classList.toggle('choco-postcard-mode', postcardMode)
    return () => {
      document.body.classList.remove('choco-postcard-mode')
    }
  }, [postcardMode])

  const lightingMode = useChocoStore((s) => s.lightingMode)
  const pendingWorldCommand = useCompanionStore((s) => s.pendingWorldCommand)

  useEffect(() => {
    useCompanionStore.getState().setWorldHudHidden(postcardMode || telescopeActive)
    return () => useCompanionStore.getState().setWorldHudHidden(false)
  }, [postcardMode, telescopeActive])

  const prevLightingRef = useRef<LightingMode | null>(null)
  const appReady = useGameStore((s) => s.appReady)

  useEffect(() => {
    useCompanionStore.getState().setActiveAtmosphere(lightingMode)
    if (prevLightingRef.current !== null && prevLightingRef.current !== lightingMode && useGameStore.getState().appReady) {
      const label = lightingMode === 'twilight' ? 'Twilight' : lightingMode === 'golden' ? 'Golden hour' : 'Morning'
      useCompanionStore.getState().showReaction(
        `choco:sky:${lightingMode}`,
        `${label} looks great here — want the quick guided tour?`,
        'Start the guided tour of Bonbon Isle',
      )
    }
    prevLightingRef.current = lightingMode
    return () => useCompanionStore.getState().setActiveAtmosphere(null)
  }, [lightingMode])

  useEffect(() => {
    if (!appReady || !nearBuildingId || openSectionId) return
    const reactions: Record<string, { text: string; prompt: string }> = {
      about: {
        text: 'Passing Gingerbread Village — want the 20-second pitch on Ansh?',
        prompt: 'Give me a quick 20-second pitch on why teams hire Ansh.',
      },
      skills: {
        text: 'Want to check how Ansh’s skills match your open role?',
        prompt: 'How do Ansh’s skills match a full-stack and AI engineering role?',
      },
      experience: {
        text: 'Candy Castle covers 15+ live sites and 3+ years of delivery.',
        prompt: 'Summarize Ansh’s biggest wins from his work experience.',
      },
      education: {
        text: '8.81 CGPA and GATE 2025 qualified in CS & Data Analytics.',
        prompt: 'Tell me about Ansh’s education and GATE 2025 achievement.',
      },
      contact: {
        text: 'Ready to reach out? I can copy Ansh’s email or grab his resume.',
        prompt: 'Copy Ansh’s email and show me his resume link.',
      },
      'project::SmartKart': {
        text: 'SmartKart — 4 live AI features and 208 automated checks. Curious?',
        prompt: 'Explain SmartKart in plain English and why it matters to a business.',
      },
      'project::LoreTrace': {
        text: 'LoreTrace cut off-topic AI answers by 75%. Want the quick story?',
        prompt: 'Explain LoreTrace in plain English and how it keeps AI answers accurate.',
      },
      'project::Interactive Portfolio Worlds': {
        text: 'This whole 3D world runs from scratch with lazy-loaded WebGL.',
        prompt: 'Tell me what makes this interactive portfolio site stand out.',
      },
    }
    const match = reactions[nearBuildingId]
    if (match) {
      useCompanionStore.getState().showReaction(`choco:near:${nearBuildingId}`, match.text, match.prompt)
    }
  }, [appReady, nearBuildingId, openSectionId])

  useEffect(() => {
    if (starCelebrationAt === null) return
    useCompanionStore.getState().showReaction(
      'choco:stars',
      'All 5 Sugar Stars found! Want to celebrate or check Ansh’s top builds?',
      'Show me Ansh’s standout projects',
    )
  }, [starCelebrationAt])

  useEffect(() => {
    if (summitCelebrationAt === null) return
    useCompanionStore.getState().showReaction(
      'choco:summit',
      'What a view from Cherry Summit — ready to meet Ansh or grab his resume?',
      'How can I reach Ansh or grab his resume?',
    )
  }, [summitCelebrationAt])

  useEffect(() => {
    if (!pendingWorldCommand || pendingWorldCommand.targetWorld !== 'choco-island') return
    const cmd = pendingWorldCommand
    useCompanionStore.getState().consumeWorldCommand(cmd.id)
    const choco = useChocoStore.getState()
    const game = useGameStore.getState()

    if (cmd.kind === 'start_tour') {
      if (game.openSectionId) game.closePanel()
      choco.setPortalOpen(false)
      cancelCameraIntro()
      startChocoTour()
    } else if (cmd.kind === 'stop_tour') {
      stopChocoTour(true)
    } else if (cmd.kind === 'visit_summit') {
      if (game.openSectionId) game.closePanel()
      choco.setPortalOpen(false)
      cancelCameraIntro()
      glideToSpot('summit')
      choco.showToast('Gliding to Cherry Summit')
    } else if (cmd.kind === 'set_lighting' && cmd.lightingMode) {
      if (cmd.lightingMode === 'morning' || cmd.lightingMode === 'golden' || cmd.lightingMode === 'twilight') {
        choco.setLightingMode(cmd.lightingMode as LightingMode)
        choco.showToast(`Sky shifted to ${cmd.lightingMode}`)
      }
    } else if (cmd.kind === 'celebrate') {
      if (characterState.airHeight <= 0.08) {
        characterState.velocityY = 12.5
      }
      triggerDustBurst(characterState.position.x, characterState.position.y, characterState.position.z, 12)
      useCompanionStore.getState().triggerWave(1200)
    } else if (cmd.kind === 'visit_district' && cmd.districtId) {
      const match = districts.find((d) => d.id === cmd.districtId)
      if (match) {
        choco.setPortalOpen(false)
        cancelCameraIntro()
        if (cmd.openPanel) {
          hopToDistrict(match.id as SectionId)
          game.openPanel(match.id)
        } else {
          if (game.openSectionId) game.closePanel()
          glideToDistrict(match.id as SectionId)
        }
      }
    } else if (cmd.kind === 'inspect_project' && cmd.projectTitle) {
      const match = projects.find((p) => p.title.toLowerCase() === cmd.projectTitle?.toLowerCase())
      if (match) {
        choco.setPortalOpen(false)
        cancelCameraIntro()
        glideToProjectShip(match.title)
        game.openPanel(`project::${match.title}`)
      }
    }
  }, [pendingWorldCommand])

  useEffect(() => {
    if (openSectionId) return
    useGameStore.getState().setControlsEnabled(!portalOpen)
  }, [openSectionId, portalOpen])

  // Escape & World Portal shortcuts for Bonbon Isle (ContentPanel handles its own Esc first).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return
      }
      const game = useGameStore.getState()
      if (game.openSectionId) return
      const choco = useChocoStore.getState()
      if (e.code === 'Escape') {
        if (choco.tourActive) {
          stopChocoTour(true)
          return
        }
        if (choco.gliding) finishGlideNow()
        else if (choco.portalOpen) choco.setPortalOpen(false)
        else if (choco.telescopeActive) choco.closeTelescope()
        else if (choco.postcardMode) {
          clearPostcardCamera()
          choco.setPostcardMode(false)
        } else if (cameraModeState.mode === 'topdown' || cameraModeState.mode === 'firstperson') {
          resetCameraMode()
        }
        return
      }
      if (choco.gliding || choco.sliding || choco.telescopeActive || choco.postcardMode) return
      if (e.code === 'KeyG') {
        e.preventDefault()
        choco.setPortalOpen(!choco.portalOpen)
      } else if (
        (e.code === 'KeyE' || e.code === 'Enter') &&
        choco.nearPortal &&
        !choco.portalOpen &&
        !game.nearBuildingId &&
        !choco.nearSummitAction
      ) {
        e.preventDefault()
        choco.setPortalOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (starCelebrationAt === null) return
    const timer = window.setTimeout(() => {
      setDismissedAt(starCelebrationAt)
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [starCelebrationAt])

  useEffect(() => {
    if (summitCelebrationAt === null) return
    const timer = window.setTimeout(() => {
      setDismissedSummitAt(summitCelebrationAt)
    }, 4800)
    return () => window.clearTimeout(timer)
  }, [summitCelebrationAt])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => {
      setDismissedToastAt(toastMessage.at)
    }, 2400)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  if (CHAR_PICK) return <CandidatePickerScene />

  const showStarCelebration = starCelebrationAt !== null && dismissedAt !== starCelebrationAt
  const showSummitCelebration = summitCelebrationAt !== null && dismissedSummitAt !== summitCelebrationAt
  const showToast = toastMessage !== null && dismissedToastAt !== toastMessage.at

  return (
    <>
      <LoadingScreen kicker="Bonbon Isle" hint="Warming up the frosting & laying the cookie trail..." />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <ChocoTopBar />
      <ChocoTourBanner />
      <ContentPanel theme="choco" />
      <ChocoWorldPortalModal onEnterWorld={onEnterWorld} onExitWorld={onExitWorld} />
      <PostcardOverlay />
      <TelescopeOverlay />
      <TouchControls />
      <Minimap />
      <CameraModeControls />
      {showStarCelebration && (
        <div className="choco-star-celebration" role="status" aria-live="polite">
          <div className="choco-star-celebration-title">★ Sugar Rush Unlocked! ★</div>
          <div className="choco-star-celebration-body">
            All 5 Sugar Stars collected — +20% walk speed &amp; Golden Star Crown equipped
          </div>
        </div>
      )}
      {showSummitCelebration && (
        <div className="choco-star-celebration choco-summit-celebration" role="status" aria-live="polite">
          <div className="choco-star-celebration-title">Cherry Summit Conquered!</div>
          <div className="choco-star-celebration-body">
            You climbed the spiral trail — Cherry Summit Topper equipped!
          </div>
        </div>
      )}
      {showToast && toastMessage && (
        <div key={toastMessage.at} className="choco-toast" role="status" aria-live="polite">
          {toastMessage.text}
        </div>
      )}
      <ProximityPrompt stops={[...districts, ...HARBOUR_PROJECT_STOPS]} onEnter={(id) => openPanel(id)} />
      {!openSectionId &&
        !portalOpen &&
        !postcardMode &&
        !telescopeActive &&
        !gliding &&
        !sliding &&
        nearPortal &&
        !nearBuildingId && (
          <button
            type="button"
            className="enter-prompt choco-portal-prompt"
            onClick={() => useChocoStore.getState().setPortalOpen(true)}
          >
            <span>World Portal</span>
            <strong>Press E or Tap</strong>
          </button>
        )}
      <WaferRaftPrompt />
      <SummitActionPrompt />
      <OnboardingHint
        desktopHint="WASD / Arrows · Drag orbit · B bird's-eye · R recenter · T sky · V 1st-person · M map · G portal · E enter"
        touchHint="Drag joystick any direction · tap ENTER to open"
      />
      <AudioControl
        soundscapeName="Candy Chimes & Surf"
        nowPlaying={
          lightingMode === 'morning'
            ? 'Morning Patisserie Waltz'
            : lightingMode === 'golden'
              ? 'Golden Hour Marimba'
              : 'Twilight Music Box'
        }
        showMusicToggle
      />
      <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
