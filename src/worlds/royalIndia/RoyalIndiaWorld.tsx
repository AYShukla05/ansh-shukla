import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAudioInit } from '../../audio/useAudioInit'
import type { WorldComponentProps } from '../../config/worldRegistry'
import { projects } from '../../content/projects'
import { getSection, sections } from '../../content/sections'
import { useInteractionKeys } from '../../interaction/useInteractionKeys'
import { useGameStore } from '../../store/useGameStore'
import { AudioControl } from '../../ui/AudioControl'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { CompletionToast } from '../../ui/shared/CompletionToast'
import { OnboardingHint } from '../../ui/shared/OnboardingHint'
import { ProximityPrompt } from '../../ui/shared/ProximityPrompt'
import { TouchControls } from '../../ui/TouchControls'
import {
  cameraModeState,
  cancelArrivalIntro,
  setCameraMode,
  startArrivalIntro,
  toggleBirdseyeView,
} from './cameraMode'
import { districts, type SectionId } from './districtLayout'
import { elephantState, moveElephantToLandmark, resetElephantSpawn, triggerElephantSalute } from './elephantState'
import { captureRoyalPostcard } from './postcard'
import {
  disposeRoyalAudio,
  getRoyalNowPlayingLabel,
  playBrassBellRing,
  playCamelBells,
  playElephantTrumpet,
  playPeacockCall,
  playRoyalDiscoverySound,
  playTigerRoar,
  playTukTukHorn,
  playWaterSplash,
  playYakBell,
} from './royalAudio'
import { RIDE_MODE_LABELS, useRoyalStore } from './royalStore'
import { Scene } from './Scene'
import { getRegionLabelForPosition } from './terrainHeight'
import { stopRoyalTour } from './tour'
import { RoyalCameraControls } from './ui/RoyalCameraControls'
import { RoyalDiscoveryModal } from './ui/RoyalDiscoveryModal'
import { RoyalMinimap } from './ui/RoyalMinimap'
import { RoyalPassportDrawer } from './ui/RoyalPassportDrawer'
import { RoyalTopBar } from './ui/RoyalTopBar'
import { RoyalTourBanner } from './ui/RoyalTourBanner'
import { RoyalWorldPortalModal } from './ui/RoyalWorldPortalModal'

const REGION_TAGLINES: Record<string, string> = {
  'Indira Col Summit · 5,764 m': 'Karakoram Crown · Prayer flags above glaciers & snow arêtes',
  'Kashmir & Ladakh Himalayas': 'High Alpine Valleys · Deodar pines, turquoise lakes & passes',
  'Himachal & Uttarakhand': 'Sacred Peaks · Suspension bridges & heritage steam viaducts',
  'Arunachal & North-East': 'Land of Dawn · Cloud-wrapped monasteries & living-root hills',
  'Rajasthan · Thar Desert': 'Golden Dunes · Caravan trails, pink palaces & marble sundials',
  'Great Rann of Kutch · Gujarat': 'White Horizon · Shimmering crystalline salt flats & craft',
  'Central India · Madhya Pradesh': 'Emerald Sal Forests · Ancient stupas & tiger corridors',
  'Sundarbans · Bengal': 'Tidal Mangroves · Winding estuarine rivers & golden reeds',
  'Bengal & Odisha East': 'Sun & Clay · Terracotta temples, lagoons & coastal dawn',
  'Tamil Nadu · Chola South': 'Dravidian Towers · Carved granite shrines & temple bells',
  'Kerala · Malabar Coast': 'Backwater Serenity · Timber houseboats, palms & ocean surf',
  'Goa & Konkan Coast': 'Arabian Shoreline · Golden beaches, coves & breezy sunsets',
  'Coromandel Coast': 'Bay of Bengal · Sunlit sands, fishing shores & gentle waves',
  'Lakshadweep Coral Atoll': 'Turquoise Lagoons · Living coral rings & coconut sands',
  'Andaman & Nicobar Islands': 'Volcanic Archipelago · Emerald karst bays & crystal reefs',
  'Indian Ocean · Kanyakumari': 'Three-Sea Confluence · Where sun rises & sets over water',
  'Modhera Sun Temple · North Gujarat': 'Solanki Heritage · Stepped Surya Kund east of the Rann',
  'Jaipur Heritage Plaza · Rajasthan': 'Astronomical Heritage · Jantar Mantar & Hawa Mahal',
  'Sanchi Stupa · Madhya Pradesh': 'Central India · Ashokan domes & Sal forest corridors',
  'Sikkim & Eastern Himalayas': 'Misty Ridges · Rhododendrons, pagoda tiers & tea hills',
  'Meghalaya · Khasi Hills': 'Living-Root Bridges · Monsoon ravines & bamboo forests',
  'Indo-Gangetic Plains': 'Fertile River Valley · Ganga–Yamuna alluvium & sandstone ghats',
  'Malwa & Vindhya Plateau': 'Central Uplands · Sandstone hills & historic trade routes',
  'Deccan Plateau': 'Volcanic Highlands · Basalt mesas, Ellora & river basins',
  'Chota Nagpur & East Plains': 'Eastern Highlands · Sal groves, laterite & delta rivers',
  'Punjab · Five-River Plains': 'Golden Mustard Fields · Sutlej, Beas & Ravi riverbeds',
  'Gujarat · Gir & Narmada': 'Kathiawar & Narmada · Acacia savannas & Asiatic lions',
  'Trans-Himalayan Tibetan Plateau': 'High Cold Desert · Karakoram passes & alpine steppes',
  'Kumbhalgarh Fort · Aravalli Hills': 'Great Wall of India · 36 km Mewar fortress, 2nd largest wall in the world',
  'Thar Desert · Marwar Frontier': 'Golden Dunes · Camel caravans west of the Aravalli hills',
  'Eastern Himalayan Hills': 'Cloud Forests · Bamboo ridges & misty border valleys',
  'Triveni Sangam · Ganga & Yamuna': 'Sacred Confluence · Where Ganga & Yamuna meet in northern India',
}

function useRoyalDiscoveryChime(total: number) {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const prevOpen = useRef<string | null>(null)

  useEffect(() => {
    if (openSectionId && openSectionId !== prevOpen.current) {
      playRoyalDiscoverySound(visitedCount >= total)
    }
    prevOpen.current = openSectionId
  }, [openSectionId, visitedCount, total])
}

export function RoyalIndiaWorld({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const htmlPortalRef = useRef<HTMLDivElement>(null)
  const openPanel = useGameStore((s) => s.openPanel)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const visitedSectionIds = useGameStore((s) => s.visitedSectionIds)
  const nearProjectTitle = useRoyalStore((s) => s.nearProjectTitle)
  const hudHidden = useRoyalStore((s) => s.hudHidden)
  const portalOpen = useRoyalStore((s) => s.portalOpen)
  const passportOpen = useRoyalStore((s) => s.passportOpen)
  const nearPortal = useRoyalStore((s) => s.nearPortal)
  const lotusToastVisible = useRoyalStore((s) => s.lotusToastVisible)
  const tourToast = useRoyalStore((s) => s.tourToast)
  const activeVista = useRoyalStore((s) => s.activeVista)
  const reelActive = useRoyalStore((s) => s.reelActive)
  const followTrain = useRoyalStore((s) => s.followTrain)
  const rideZoneNotice = useRoyalStore((s) => s.rideZoneNotice)
  const rideMode = useRoyalStore((s) => s.rideMode)
  const weatherMood = useRoyalStore((s) => s.weatherMood)
  const [regionLabel, setRegionLabel] = useState(() =>
    getRegionLabelForPosition(elephantState.position.x, elephantState.position.z),
  )
  const [regionToast, setRegionToast] = useState<string | null>(null)
  const lastRegionRef = useRef<string>(regionLabel)

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getRegionLabelForPosition(elephantState.position.x, elephantState.position.z)
      if (next !== lastRegionRef.current) {
        lastRegionRef.current = next
        setRegionLabel(next)
        setRegionToast(next)
      }
    }, 110)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!regionToast) return
    const t = window.setTimeout(() => setRegionToast(null), 2600)
    return () => window.clearTimeout(t)
  }, [regionToast])

  const promptStops = useMemo(
    () =>
      districts.map((d) =>
        d.id === 'project' && nearProjectTitle
          ? { id: d.id, label: `PORTFOLIO · PROJECT · ${nearProjectTitle}`, subtitle: d.tagline }
          : { id: d.id, label: `PORTFOLIO · ${d.label.toUpperCase()} — ${d.landmark}`, subtitle: d.tagline },
      ),
    [nearProjectTitle],
  )

  useInteractionKeys()
  useAudioInit()
  useRoyalDiscoveryChime(districts.length)

  useLayoutEffect(() => {
    useGameStore.getState().setAppReady(false)
  }, [])

  useEffect(() => {
    resetElephantSpawn()
    useRoyalStore.getState().resetLotuses()

    let handledDeepLink = false
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const projectParam = params.get('project')
      const sectionParam = params.get('section')

      if (projectParam) {
        const matchIdx = projects.findIndex((p) => p.title.toLowerCase() === projectParam.toLowerCase())
        const gallery = districts.find((d) => d.id === 'project')
        if (matchIdx !== -1 && gallery) {
          cancelArrivalIntro()
          moveElephantToLandmark(gallery.position[0], gallery.position[1], gallery.facingYaw, gallery.approachDist)
          cameraModeState.snapPending = true
          useRoyalStore.getState().setNearProject(matchIdx, projects[matchIdx].title)
          useGameStore.getState().openPanel(`project::${projects[matchIdx].title}`)
          handledDeepLink = true
        }
      } else if (sectionParam) {
        const match = sections.find((s) => s.id.toLowerCase() === sectionParam.toLowerCase())
        const target = match ? districts.find((d) => d.id === (match.id as SectionId)) : undefined
        if (match && target) {
          cancelArrivalIntro()
          moveElephantToLandmark(target.position[0], target.position[1], target.facingYaw, target.approachDist)
          cameraModeState.snapPending = true
          useGameStore.getState().openPanel(match.id)
          handledDeepLink = true
        }
      }
    }

    if (!handledDeepLink) {
      startArrivalIntro()
    }

    return () => {
      stopRoyalTour(false)
      disposeRoyalAudio()
      const store = useRoyalStore.getState()
      store.setHudHidden(false)
      store.setDockCollapsed(false)
      store.setFestivalsOpen(false)
      store.setMapExpanded(false)
      store.setPortalOpen(false)
      store.setPassportOpen(false)
      store.setNearPortal(false)
      store.setNearProject(null, null)
      store.setWeatherMood('morning')
      store.setAartiActive(false)
      store.setSunHour(null)
      store.setTourToast(null)
      store.setActiveVista(null)
      store.setReelActive(false)
      store.setFollowTrain(false)
      store.setRideMode('elephant')
      store.setRideZoneNotice(null)
      store.setNetsLowered(false)
      store.resetFloatingDiyas()
      store.resetLotuses()
    }
  }, [])

  useEffect(() => {
    if (!lotusToastVisible) return
    const t = window.setTimeout(() => useRoyalStore.getState().dismissLotusToast(), 5600)
    return () => window.clearTimeout(t)
  }, [lotusToastVisible])

  useEffect(() => {
    if (!tourToast) return
    const t = window.setTimeout(() => useRoyalStore.getState().setTourToast(null), 5400)
    return () => window.clearTimeout(t)
  }, [tourToast])

  useEffect(() => {
    if (!activeVista) return
    useRoyalStore.getState().addStamp(activeVista.id)
    const t = window.setTimeout(() => useRoyalStore.getState().setActiveVista(null), 6200)
    return () => window.clearTimeout(t)
  }, [activeVista])

  useEffect(() => {
    if (!rideZoneNotice) return
    const t = window.setTimeout(() => useRoyalStore.getState().setRideZoneNotice(null), 2200)
    return () => window.clearTimeout(t)
  }, [rideZoneNotice])

  useEffect(() => {
    if (openSectionId) return
    useGameStore.getState().setControlsEnabled(!portalOpen && !passportOpen)
  }, [openSectionId, portalOpen, passportOpen])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      const store = useRoyalStore.getState()
      if (e.code === 'Escape') {
        if (store.festivalsOpen) {
          store.setFestivalsOpen(false)
          return
        }
        if (store.followTrain) {
          store.setFollowTrain(false)
          return
        }
        if (store.reelActive) {
          store.setReelActive(false)
          store.setActiveVista(null)
          return
        }
        if (store.activeVista) {
          store.setActiveVista(null)
          return
        }
        if (store.tourActive) {
          stopRoyalTour(true)
          return
        }
        if (store.passportOpen) {
          store.setPassportOpen(false)
          return
        }
        if (store.portalOpen) {
          store.setPortalOpen(false)
          return
        }
        if (cameraModeState.mode === 'birdseye') {
          toggleBirdseyeView()
        }
        return
      }
      const { controlsEnabled, openSectionId: activeSection } = useGameStore.getState()
      if (activeSection || !controlsEnabled) return
      if (e.code === 'KeyH') store.toggleHudHidden()
      else if (e.code === 'KeyB') {
        stopRoyalTour(false)
        cancelArrivalIntro()
        store.setReelActive(false)
        store.setFollowTrain(false)
        store.setActiveVista(null)
        toggleBirdseyeView()
      }
      else if (e.code === 'KeyP') captureRoyalPostcard()
      else if (e.code === 'KeyT') store.cycleWeatherMood()
      else if (e.code === 'KeyR') {
        stopRoyalTour(false)
        cancelArrivalIntro()
        store.setReelActive(false)
        store.setFollowTrain(false)
        store.setActiveVista(null)
        setCameraMode('follow')
        cameraModeState.orbitYaw = elephantState.yaw
        cameraModeState.orbitPitch = 0.305
        cameraModeState.orbitDistance = 16.2
        cameraModeState.recenterPending = false
        cameraModeState.snapPending = false
      } else if (e.code === 'KeyV') {
        stopRoyalTour(false)
        cancelArrivalIntro()
        const next = !store.reelActive
        store.setReelActive(next)
        if (!next) store.setActiveVista(null)
      } else if (e.code === 'KeyF') {
        if (Math.hypot(elephantState.position.x, elephantState.position.z + 46) < 12) {
          store.triggerBellRing()
          playBrassBellRing()
        }
        triggerElephantSalute()
        if (store.rideMode === 'tuktuk') playTukTukHorn()
        else if (store.rideMode === 'peacock') playPeacockCall()
        else if (store.rideMode === 'dolphin') playWaterSplash()
        else if (store.rideMode === 'tiger') playTigerRoar()
        else if (store.rideMode === 'camel') playCamelBells()
        else if (store.rideMode === 'yak') playYakBell()
        else playElephantTrumpet()
      } else if (e.code === 'KeyG' || ((e.code === 'KeyE' || e.code === 'Enter') && store.nearPortal && !nearBuildingId)) {
        store.setPortalOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nearBuildingId])

  const anyModalOpen = Boolean(openSectionId || portalOpen || passportOpen)

  return (
    <>
      <LoadingScreen kicker="Royal India" hint="Carving the Makrana marble & waking the royal elephant..." />
      <HtmlPortalContext.Provider value={htmlPortalRef}>
        <Scene />
      </HtmlPortalContext.Provider>
      <RoyalDiscoveryModal />
      <RoyalWorldPortalModal onEnterWorld={onEnterWorld} onExitWorld={onExitWorld} />
      <RoyalPassportDrawer />
      {!hudHidden && (
        <>
          <TouchControls />
          {!anyModalOpen && <RoyalTopBar />}
          {!anyModalOpen && <RoyalTourBanner />}
          {!anyModalOpen && <RoyalMinimap />}
          {!anyModalOpen && <RoyalCameraControls />}
          {!anyModalOpen && (() => {
            const nextDistrict = districts.find((d) => !visitedSectionIds.includes(d.id))
            if (!nextDistrict) {
              return (
                <a
                  href="/Ansh-Shukla-Resume.pdf"
                  target="_blank"
                  rel="noreferrer"
                  className="royal-next-chapter"
                  title="All 6 Portfolio Chapters explored — open Resume PDF"
                >
                  <span className="royal-next-chapter-count">6/6 ✓</span>
                  <span>Resume PDF ↗</span>
                </a>
              )
            }
            return (
              <button
                type="button"
                className="royal-next-chapter"
                onClick={() => {
                  stopRoyalTour(false)
                  cancelArrivalIntro()
                  moveElephantToLandmark(
                    nextDistrict.position[0],
                    nextDistrict.position[1],
                    nextDistrict.facingYaw,
                    nextDistrict.approachDist,
                  )
                  setCameraMode('follow')
                  cameraModeState.orbitYaw = nextDistrict.facingYaw
                  cameraModeState.snapPending = true
                }}
                title={`Jump to next Portfolio Chapter: ${nextDistrict.landmark}`}
              >
                <span className="royal-next-chapter-count">
                  {visitedSectionIds.length}/{districts.length}
                </span>
                <span>Next: {nextDistrict.label} →</span>
              </button>
            )
          })()}
          {!anyModalOpen && <ProximityPrompt stops={promptStops} onEnter={(id) => openPanel(id)} />}
          {!anyModalOpen && nearPortal && !nearBuildingId && (
            <button
              type="button"
              className="enter-prompt"
              onClick={() => useRoyalStore.getState().setPortalOpen(true)}
            >
              <span>Torana World Gateway</span>
              <strong>Press E or Tap</strong>
            </button>
          )}
          {!anyModalOpen && (
            <OnboardingHint
              desktopHint="WASD / Arrows · Drag orbit · B bird's-eye · R recenter · T mood · V reel · M map · G portal · F bell · H hide · E enter"
              touchHint="Joystick glides in any direction · Drag sky to look · Tap pavilion to enter"
            />
          )}
          {!anyModalOpen && rideZoneNotice && !activeVista && !followTrain && (
            <div className="royal-ride-pill" role="status" aria-live="polite">
              {rideZoneNotice}
            </div>
          )}
          {!anyModalOpen && !rideZoneNotice && !activeVista && !followTrain && (
            <div className="royal-region-pill" aria-live="off">
              <span className="royal-region-name">{regionLabel}</span>
              <span className="royal-region-sep" aria-hidden="true">·</span>
              <span className="royal-region-ride">{RIDE_MODE_LABELS[rideMode]}</span>
            </div>
          )}
          {!anyModalOpen && regionToast && !activeVista && !followTrain && (
            <div key={regionToast} className="royal-region-toast is-cinema" role="status" aria-live="polite">
              <span className="royal-region-toast-kicker">Now Entering</span>
              <span className="royal-region-toast-title">{regionToast.split('·')[0].trim()}</span>
              {REGION_TAGLINES[regionToast] && (
                <span className="royal-region-toast-sub">{REGION_TAGLINES[regionToast]}</span>
              )}
            </div>
          )}
          <AudioControl
            soundscapeName="State Folk Ensembles, Ragas, Surf & Bells"
            nowPlaying={getRoyalNowPlayingLabel(weatherMood, regionLabel)}
            showMusicToggle
          />
          <CompletionToast sectionIds={districts.filter((d) => getSection(d.id)).map((d) => d.id)} />
          {((activeVista && !anyModalOpen) || followTrain) && (
            <div className="royal-vista-toast" role="status" aria-live="polite">
              <div className="royal-vista-head">
                <span className="royal-vista-region">
                  {followTrain
                    ? 'HERITAGE VISIT · Darjeeling Foothills'
                    : `HERITAGE VISIT · ${activeVista?.region}`}
                </span>
                <button
                  type="button"
                  className="royal-vista-close"
                  onClick={() => {
                    useRoyalStore.getState().setFollowTrain(false)
                    if (reelActive) useRoyalStore.getState().setReelActive(false)
                    useRoyalStore.getState().setActiveVista(null)
                  }}
                  aria-label="Close vista plaque"
                >
                  ×
                </button>
              </div>
              <div className="royal-vista-title">
                {followTrain ? 'Himalayan Toy Train Viaduct' : activeVista?.title}
              </div>
              <div className="royal-vista-body">
                {followTrain
                  ? 'Gliding beside the heritage steam locomotive across nine arched stone spans.'
                  : activeVista?.note}
              </div>
              {(followTrain || activeVista?.id === 'toy-train') && (
                <div style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="royal-mini-btn"
                    onClick={() => useRoyalStore.getState().setFollowTrain(!followTrain)}
                  >
                    {followTrain ? 'Back to Ride' : 'Follow Train'}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className={`completion-toast royal-toast${lotusToastVisible ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">Royal Blessing Earned</div>
            <div className="completion-toast-body">
              All 5 Golden Lotuses gathered — your elephant now wears a golden halo and trots faster!
            </div>
          </div>
          <div className={`completion-toast royal-toast${tourToast ? '' : ' completion-toast-hidden'}`}>
            <div className="completion-toast-title">Procession Complete</div>
            <div className="completion-toast-body">{tourToast ?? ''}</div>
            <a
              href="/Ansh-Shukla-Resume.pdf"
              target="_blank"
              rel="noreferrer"
              className="royal-tour-btn is-resume"
              style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
            >
              Download Resume PDF
            </a>
          </div>
        </>
      )}
      {hudHidden && !anyModalOpen && (
        <button
          type="button"
          className="royal-hud-restore-btn"
          onClick={() => useRoyalStore.getState().setHudHidden(false)}
          aria-label="Show HUD"
        >
          Show HUD <kbd>H</kbd>
        </button>
      )}
      <div ref={htmlPortalRef} className="html-portal-layer" />
    </>
  )
}
