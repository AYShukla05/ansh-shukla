import { useEffect, useLayoutEffect, useRef } from 'react'
import { Scene } from './Scene'
import { ContentPanel } from '../../ui/ContentPanel'
import { GaragePortal } from './ui/GaragePortal'
import { HiddenNav } from './ui/HiddenNav'
import { TouchControls } from '../../ui/TouchControls'
import { Minimap } from './ui/Minimap'
import { CompassArrow } from './ui/CompassArrow'
import { CameraModeControls } from './ui/CameraModeControls'
import { ProximityPrompt } from '../../ui/shared/ProximityPrompt'
import { OnboardingHint } from '../../ui/shared/OnboardingHint'
import { AudioControl } from '../../ui/AudioControl'
import { CompletionToast } from '../../ui/shared/CompletionToast'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { useInteractionKeys } from '../../interaction/useInteractionKeys'
import { useAudioInit } from '../../audio/useAudioInit'
import { usePanelSound } from '../../audio/usePanelSound'
import { resetCarSpawn } from './carState'
import { stopAutopilot } from './autopilot'
import { resetGarageShutter } from './buildings/garageShutter'
import { buildings } from './buildings/buildingLayout'
import { useGameStore } from '../../store/useGameStore'
import { getSection } from '../../content/sections'
import type { WorldComponentProps } from '../../config/worldRegistry'

export function NightIslandWorld({ onExitWorld, onEnterWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const openGaragePortal = useGameStore((s) => s.openGaragePortal)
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

  // The car always starts parked in the Garage, whichever way this mount
  // happened (fresh load or returning from WorldHub) — carState/
  // autopilotState are both module-level singletons that otherwise carry
  // over from before this world was last exited (see WorldManager.tsx), so
  // every mount re-parks explicitly instead of trusting wherever they were
  // left, and cancels any in-flight autopilot route that would otherwise
  // immediately drive the car away from that spawn point. The shutter
  // (garageShutter.ts) is the same kind of module-level singleton and gets
  // the same re-arm treatment, so it's freshly closed on every entry
  // instead of still "open" from a previous visit this session.
  useEffect(() => {
    stopAutopilot()
    resetCarSpawn()
    resetGarageShutter()
  }, [])

  return (
    <>
      <LoadingScreen />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <ContentPanel />
      <GaragePortal onExitWorld={onExitWorld} onEnterWorld={onEnterWorld} />
      <HiddenNav />
      <TouchControls />
      <Minimap />
      <CompassArrow />
      <CameraModeControls />
      <ProximityPrompt
        stops={buildings}
        onEnter={(id) => (id === 'garage' ? openGaragePortal() : openPanel(id))}
      />
      <OnboardingHint
        desktopHint="WASD / arrows to drive · E to enter a building"
        touchHint="Drag joystick any direction · tap ENTER to open"
      />
      <AudioControl
        soundscapeName="Synthwave Night Drive · Speed-Reactive Pads & Bass"
        nowPlaying="Synthwave Night Drive"
        showMusicToggle
      />
      <CompletionToast sectionIds={buildings.filter((b) => getSection(b.id)).map((b) => b.id)} />
      {/* World-space labels (building names, signpost, achievements plaque)
          portal here instead of into the canvas's own wrapper div, so they
          can sit above fixed UI panels like the minimap regardless of
          where they land on screen. */}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
