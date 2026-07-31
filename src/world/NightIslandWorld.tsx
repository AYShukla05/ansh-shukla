import { useLayoutEffect, useRef } from 'react'
import { Scene } from '../scene/Scene'
import { ContentPanel } from '../ui/ContentPanel'
import { HiddenNav } from '../ui/HiddenNav'
import { TouchControls } from '../ui/TouchControls'
import { Minimap } from '../ui/Minimap'
import { CompassArrow } from '../ui/CompassArrow'
import { CameraModeControls } from '../ui/CameraModeControls'
import { ProximityPrompt } from '../scene/buildings/ProximityPrompt'
import { OnboardingHint } from '../ui/OnboardingHint'
import { AudioControl } from '../ui/AudioControl'
import { CompletionToast } from '../ui/CompletionToast'
import { LoadingScreen } from '../ui/LoadingScreen'
import { HtmlPortalContext } from '../ui/htmlPortalContext'
import { useInteractionKeys } from '../interaction/useInteractionKeys'
import { useAudioInit } from '../audio/useAudioInit'
import { usePanelSound } from '../audio/usePanelSound'
import { useGameStore } from '../store/useGameStore'

export function NightIslandWorld() {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  useInteractionKeys()
  useAudioInit()
  usePanelSound()

  // appReady (LoadingScreen's cue to hide itself) is a store-level flag
  // that latches true the first time ANY Canvas ever renders a frame — but
  // WorldManager tears down and recreates the Canvas (a fresh WebGL
  // context, shaders uncompiled) on every world entry, not just the first.
  // Left stale at true from a prior visit, LoadingScreen would render
  // already-hidden here, exposing the new context's real compile stall as
  // a frozen first frame instead of masking it. useLayoutEffect (not
  // useEffect) so the reset commits before the browser paints — otherwise
  // there'd be a one-frame flash of the (wrongly) hidden loading screen
  // before it reappears.
  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  return (
    <>
      <LoadingScreen />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <ContentPanel />
      <HiddenNav />
      <TouchControls />
      <Minimap />
      <CompassArrow />
      <CameraModeControls />
      <ProximityPrompt />
      <OnboardingHint />
      <AudioControl />
      <CompletionToast />
      {/* World-space labels (building names, signpost, achievements plaque)
          portal here instead of into the canvas's own wrapper div, so they
          can sit above fixed UI panels like the minimap regardless of
          where they land on screen. */}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
