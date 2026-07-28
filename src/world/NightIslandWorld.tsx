import { useRef } from 'react'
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

export function NightIslandWorld() {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  useInteractionKeys()
  useAudioInit()
  usePanelSound()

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
