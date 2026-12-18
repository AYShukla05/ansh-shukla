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
  hopToDistrict,
  hopToProjectShip,
  hopToSpot,
  resetClimbProgress,
  stopGlide,
  stopRainbowSlide,
} from './navigation'
import { resetCharacterSpawn } from './characterState'
import { armCameraIntro, cancelCameraIntro, resetCameraMode } from './cameraMode'
import { resetRaftState } from './raftState'
import { useChocoStore } from './chocoStore'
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
import { stopChocoTour } from './tour'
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
        desktopHint="WASD move · Shift sprint · Space hop · Click ground to walk · M map · G portal · E enter"
        touchHint="Drag to walk · tap ENTER to open a section"
      />
      <AudioControl soundscapeName="Candy Chimes & Surf" />
      <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
