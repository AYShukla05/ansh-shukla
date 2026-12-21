import { districts, projectPavilions } from './districtLayout'
import { cancelArrivalIntro, teleportToSpot, teleportToSummit } from './travelerState'
import { useOrigamiStore } from './origamiStore'
import { useGameStore } from '../../store/useGameStore'
import { playKotoChime } from './origamiAudio'

export interface TourStop {
  id: string
  label: string
  x: number
  z: number
  lookAtX: number
  lookAtZ: number
  openSection?: string
  summit?: boolean
}

function buildTourStops(): TourStop[] {
  const stops: TourStop[] = []
  const order = ['about', 'skills', 'experience', 'education', 'contact'] as const

  for (const id of order) {
    const d = districts.find((entry) => entry.id === id)
    if (!d) continue
    stops.push({
      id: d.id,
      label: d.label,
      x: d.approach[0],
      z: d.approach[1],
      lookAtX: d.position[0],
      lookAtZ: d.position[1],
      openSection: d.id,
    })

    // Right after Skills, glide across every dynamic Floating Project Barge!
    if (id === 'skills') {
      for (const pav of projectPavilions) {
        stops.push({
          id: `project-${pav.index}`,
          label: `Project · ${pav.shortTitle}`,
          x: pav.approach[0],
          z: pav.approach[1],
          lookAtX: pav.position[0],
          lookAtZ: pav.position[1],
          openSection: `project::${pav.title}`,
        })
      }
    }
  }

  stops.push({
    id: 'summit',
    label: 'Waterfall Bell Shrine · Summit Overlook',
    x: 20,
    z: -51,
    lookAtX: -6,
    lookAtZ: 18,
    summit: true,
  })

  return stops
}

export const origamiTourStops: TourStop[] = buildTourStops()

export function goToTourStop(index: number): void {
  const clamped = ((index % origamiTourStops.length) + origamiTourStops.length) % origamiTourStops.length
  const stop = origamiTourStops[clamped]
  cancelArrivalIntro()
  useGameStore.getState().closePanel()
  useOrigamiStore.getState().setPortalOpen(false)

  if (stop.summit) {
    teleportToSummit()
  } else {
    teleportToSpot(stop.x, stop.z, stop.lookAtX, stop.lookAtZ)
  }
  useOrigamiStore.getState().setTourState(true, clamped, stop.label)
  playKotoChime(clamped, false)
}

export function startOrigamiTour(): void {
  goToTourStop(0)
}

export function nextOrigamiTourStop(): void {
  goToTourStop(useOrigamiStore.getState().tourIndex + 1)
}

export function prevOrigamiTourStop(): void {
  goToTourStop(useOrigamiStore.getState().tourIndex - 1)
}

export function stopOrigamiTour(_resetNotice = false): void {
  useOrigamiStore.getState().setTourState(false, 0, null)
}
