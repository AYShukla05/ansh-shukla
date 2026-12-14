import { useEffect, useLayoutEffect, useRef } from 'react'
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
import { resetCameraMode } from './cameraMode'
import { CameraModeControls } from './ui/CameraModeControls'
import { Minimap } from './ui/Minimap'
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
  }, [])

  if (CHAR_PICK) return <CandidatePickerScene />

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
      <ProximityPrompt stops={districts} onEnter={(id) => openPanel(id)} />
      <OnboardingHint
        desktopHint="WASD / arrows to walk · E to enter a landmark"
        touchHint="Drag to walk · tap ENTER to open a section"
      />
      <AudioControl />
      <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
