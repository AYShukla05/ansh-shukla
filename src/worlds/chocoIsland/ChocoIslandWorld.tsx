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
import { getSection } from '../../content/sections'
import { districts } from './districtLayout'
import { resetCharacterSpawn } from './characterState'
import { armCameraIntro, resetCameraMode } from './cameraMode'
import { resetRaftState } from './raftState'
import { useChocoStore } from './chocoStore'
import { CameraModeControls } from './ui/CameraModeControls'
import { Minimap } from './ui/Minimap'
import { WaferRaftPrompt } from './ui/WaferRaftPrompt'
import { CandidatePickerScene } from './CandidatePickerScene'
import type { WorldComponentProps } from '../../config/worldRegistry'

// Dev-only: /worlds/choco-island?charpick swaps the whole world for the
// four-avatar picker. Read once at module load — it never changes mid-session.
const CHAR_PICK =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('charpick')

// No in-world portal to another world exists yet, so neither callback is
// used here — kept as an unused, underscore-prefixed parameter since
// WorldComponentProps is a fixed contract every registry entry satisfies.
export function ChocoIslandWorld(_props: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const starCelebrationAt = useChocoStore((s) => s.starCelebrationAt)
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)

  useInteractionKeys()
  useAudioInit()
  usePanelSound()

  // appReady is a store-level flag that would otherwise stay stale-true
  // from a previous world visit, since WorldManager recreates the Canvas
  // (a fresh, uncompiled WebGL context) on every mount. useLayoutEffect so
  // the reset commits before paint, avoiding a one-frame flash of an
  // already-hidden LoadingScreen.
  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  // characterState/cameraModeState are module-level singletons that
  // otherwise carry over from a previous visit this session — re-arm both
  // explicitly on every mount instead of trusting wherever they were left.
  useEffect(() => {
    resetCharacterSpawn()
    resetCameraMode()
    armCameraIntro()
    resetRaftState()
    useChocoStore.getState().resetChocoSession()
  }, [])

  useEffect(() => {
    if (starCelebrationAt === null) return
    const timer = window.setTimeout(() => {
      setDismissedAt(starCelebrationAt)
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [starCelebrationAt])

  if (CHAR_PICK) return <CandidatePickerScene />

  const showStarCelebration = starCelebrationAt !== null && dismissedAt !== starCelebrationAt

  return (
    <>
      <LoadingScreen />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <ContentPanel theme="choco" />
      <TouchControls />
      <Minimap />
      <CameraModeControls />
      {showStarCelebration && (
        <div className="choco-star-celebration" role="status" aria-live="polite">
          <div className="choco-star-celebration-title">★ Sugar Rush Unlocked! ★</div>
          <div className="choco-star-celebration-body">All 5 Sugar Stars collected — +20% sparkle glide boost active</div>
        </div>
      )}
      <ProximityPrompt stops={districts} onEnter={(id) => openPanel(id)} />
      <WaferRaftPrompt />
      <OnboardingHint
        desktopHint="W/S walk · A/D turn · V first-person · T bird's eye · F wafer boat · E enter landmark"
        touchHint="Drag to walk · tap ENTER to open a section"
      />
      <AudioControl />
      <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}

