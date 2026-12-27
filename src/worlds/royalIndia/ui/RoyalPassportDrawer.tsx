import { useEffect } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro } from '../cameraMode'
import { districts, type SectionId } from '../districtLayout'
import { clearWalkTarget, elephantState, moveElephantToLandmark } from '../elephantState'
import { captureRoyalPostcard } from '../postcard'
import { useRoyalStore } from '../royalStore'
import { getHeritageVistaById } from '../scenicVistas'
import { getAutoRideForPosition, getDolphinRideHeight, getFlightFloorHeight, getTerrainHeight } from '../terrainHeight'
import { stopRoyalTour } from '../tour'

interface PassportStampMeta {
  id: SectionId
  stamp: string
  whyVisit: string
  builtHere: string
}

const MONUMENT_STAMPS: readonly PassportStampMeta[] = [
  {
    id: 'about',
    stamp: 'THANJAVUR',
    whyVisit: 'Towering Chola granite crafted to outlast a millennium.',
    builtHere: 'About Me · engineering journey & full-stack roots',
  },
  {
    id: 'skills',
    stamp: 'JAIPUR',
    whyVisit: 'Giant marble sundials mapping the sky to the second.',
    builtHere: 'Skills · Angular, TypeScript, Python, AI & geospatial',
  },
  {
    id: 'project',
    stamp: 'PINK CITY',
    whyVisit: 'Honeycomb sandstone palaces built to catch desert breeze.',
    builtHere: 'Projects · live web apps, SmartKart & LoreTrace',
  },
  {
    id: 'experience',
    stamp: 'KONARK',
    whyVisit: 'Stone sun-chariot wheels facing the Bay of Bengal sunrise.',
    builtHere: 'Experience · SaaS migrations, Cesium globes & leadership',
  },
  {
    id: 'education',
    stamp: 'ELLORA',
    whyVisit: 'Entire temple carved top-down from a single basalt cliff.',
    builtHere: 'Education · B.Tech CS (8.81) & GATE 2025 qualified',
  },
  {
    id: 'contact',
    stamp: 'MADURAI',
    whyVisit: 'Colorful gateway towers welcoming travelers from afar.',
    builtHere: 'Contact · let’s build something remarkable together',
  },
]

const WONDER_STAMPS: readonly { id: string; stamp: string; terrain: string; hook: string }[] = [
  { id: 'himalayan-summit', stamp: 'HIMALAYAS', terrain: '5,764 m Peak', hook: 'Switchback summit & sweeping snow ridges' },
  { id: 'alpine-lake', stamp: 'PANGONG', terrain: 'Alpine Lake', hook: 'Glacial turquoise mirror in mountain valleys' },
  { id: 'thar-dunes', stamp: 'THAR DUNES', terrain: 'Golden Desert', hook: 'Camel-ride wind-carved sand dune crests' },
  { id: 'gujarat-heritage', stamp: 'GUJARAT', terrain: 'Stepwell & Gir', hook: 'Modhera kund, Bhungas, Asiatic lions & Rann' },
  { id: 'sikkim-pagoda', stamp: 'SIKKIM', terrain: 'Cloud Hills', hook: 'Pagoda tiers & rhododendron foothills' },
  { id: 'root-bridge', stamp: 'MEGHALAYA', terrain: 'Rainforest', hook: 'Living fig-root span over monsoon ravines' },
  { id: 'kochi-nets', stamp: 'KERALA', terrain: 'Ocean & Beach', hook: 'Malabar shore, boardwalk & houseboats' },
  { id: 'heritage-andaman', stamp: 'ANDAMAN', terrain: 'Volcanic Isles', hook: 'Emerald bay islands & coral reefs' },
]

export function RoyalPassportDrawer() {
  const passportOpen = useRoyalStore((s) => s.passportOpen)
  const stampedVistas = useRoyalStore((s) => s.stampedVistas)
  const visited = useGameStore((s) => s.visitedSectionIds)

  useEffect(() => {
    if (!passportOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        useRoyalStore.getState().setPassportOpen(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [passportOpen])

  if (!passportOpen) return null

  const close = () => useRoyalStore.getState().setPassportOpen(false)

  const jumpDistrict = (id: SectionId) => {
    const d = districts.find((x) => x.id === id)
    if (!d) return
    stopRoyalTour(false)
    cancelArrivalIntro()
    moveElephantToLandmark(d.position[0], d.position[1], d.facingYaw, d.approachDist)
    cameraModeState.snapPending = true
    useRoyalStore.getState().setActiveVista(null)
    close()
  }

  const jumpVista = (id: string) => {
    const v = getHeritageVistaById(id)
    if (!v) return
    stopRoyalTour(false)
    cancelArrivalIntro()
    const autoRide = getAutoRideForPosition(v.elephantX, v.elephantZ)
    const y =
      autoRide === 'peacock'
        ? getFlightFloorHeight(v.elephantX, v.elephantZ)
        : autoRide === 'dolphin'
          ? getDolphinRideHeight(0)
          : getTerrainHeight(v.elephantX, v.elephantZ)
    elephantState.position.set(v.elephantX, y, v.elephantZ)
    elephantState.yaw = v.facingYaw
    elephantState.speed = 0
    clearWalkTarget()
    useRoyalStore.getState().setRideMode(autoRide)
    useRoyalStore.getState().addStamp(v.id)
    cameraModeState.mode = 'follow'
    cameraModeState.orbitYaw = v.facingYaw
    cameraModeState.orbitPitch = v.orbitPitch
    cameraModeState.orbitDistance = v.orbitDistance
    cameraModeState.snapPending = true
    useRoyalStore.getState().setActiveVista(v)
    close()
  }

  const totalStamps = visited.length + stampedVistas.filter((id) => WONDER_STAMPS.some((w) => w.id === id)).length

  return (
    <>
      <div className="royal-map-backdrop" onClick={close} aria-hidden="true" />
      <aside className="royal-passport" role="dialog" aria-label="India Explorer Passport">
        <header className="royal-passport-head">
          <div>
            <div className="royal-passport-kicker">Explorer’s Travel Log</div>
            <h2 className="royal-passport-title">Incredible India Passport</h2>
          </div>
          <div className="royal-passport-head-right">
            <span className="royal-passport-count">
              {totalStamps}/{MONUMENT_STAMPS.length + WONDER_STAMPS.length} Stamps
            </span>
            <button type="button" className="royal-mini-btn" onClick={close}>
              Close
            </button>
          </div>
        </header>

        <section className="royal-passport-section">
          <h3 className="royal-passport-sub">Portfolio Pavilions · {visited.length}/6</h3>
          <div className="royal-passport-grid">
            {MONUMENT_STAMPS.map((m) => {
              const d = districts.find((x) => x.id === m.id)!
              const stamped = visited.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`royal-stamp-card${stamped ? ' is-stamped' : ''}`}
                  onClick={() => jumpDistrict(m.id)}
                >
                  <span
                    className="royal-ink-stamp"
                    style={{ borderColor: stamped ? d.accentColor : 'rgba(244,199,92,0.3)', color: stamped ? d.accentColor : '#d9ccb4' }}
                  >
                    {m.stamp}
                  </span>
                  <div className="royal-stamp-body">
                    <strong>{d.landmark}</strong>
                    <span className="royal-stamp-why">{m.whyVisit}</span>
                    <span className="royal-stamp-work">{m.builtHere}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section className="royal-passport-section">
          <h3 className="royal-passport-sub">Geographic Wonders · Highs to Coastlines</h3>
          <div className="royal-passport-wonders">
            {WONDER_STAMPS.map((w) => {
              const stamped = stampedVistas.includes(w.id)
              return (
                <button
                  key={w.id}
                  type="button"
                  className={`royal-wonder-chip${stamped ? ' is-stamped' : ''}`}
                  onClick={() => jumpVista(w.id)}
                >
                  <span className="royal-wonder-name">
                    {stamped ? '✓ ' : ''}
                    {w.stamp}
                  </span>
                  <span className="royal-wonder-type">{w.terrain}</span>
                  <span className="royal-wonder-hook">{w.hook}</span>
                </button>
              )
            })}
          </div>
        </section>

        <footer className="royal-passport-foot">
          <button type="button" className="royal-tour-btn" onClick={() => captureRoyalPostcard()}>
            Save Postcard PNG
          </button>
          <a
            href="/Ansh-Shukla-Resume.pdf"
            target="_blank"
            rel="noreferrer"
            className="royal-tour-btn is-resume"
          >
            Download Resume PDF
          </a>
        </footer>
      </aside>
    </>
  )
}
