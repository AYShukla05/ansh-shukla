import { sections, type ProjectEntry, type SectionContent } from '../../content/sections'
import { projects } from '../../content/projects'
import { getTerrainHeight, registerWalkablePlatforms } from './terrainHeight'
import { WALKWAY_SPANS, type BridgeDeckBox } from './riverPath'
import { orig } from './palette'

export type SectionId = 'about' | 'skills' | 'project' | 'experience' | 'education' | 'contact'

export interface DistrictStop {
  id: SectionId
  label: string
  shortLabel: string
  position: [number, number]
  /** Approach spot where the visitor arrives facing the landmark */
  approach: [number, number]
  accent: string
  section: SectionContent
}

export interface ProjectPavilionSlot {
  index: number
  project: ProjectEntry
  title: string
  shortTitle: string
  /** World XZ position of this floating hexagonal barge in the eastern lagoon */
  position: [number, number]
  /** Deck height above the mirror lagoon */
  deckY: number
  /** Yaw facing across the lagoon toward the visitor approach */
  yaw: number
  accent: string
  approach: [number, number]
}

export interface CraneCollectibleSpec {
  id: string
  label: string
  position: [number, number, number]
}

/** Asymmetric terraced canyon districts — completely distinct from any radial island! */
const DISTRICT_DEFS: Array<{
  id: SectionId
  label: string
  shortLabel: string
  position: [number, number]
  approach: [number, number]
  accent: string
}> = [
  {
    id: 'about',
    label: 'About · Vermilion Stilt Tea House',
    shortLabel: 'About',
    position: [-46, 7],
    approach: [-37, 10],
    accent: orig.mossBright,
  },
  {
    id: 'skills',
    label: 'Skills · Senbon Torii & Wind-Bell Ridge',
    shortLabel: 'Skills',
    position: [-27, -31],
    approach: [-23, -22],
    accent: orig.bambooBright,
  },
  {
    id: 'project',
    label: 'Projects · Floating Lantern Archipelago',
    shortLabel: 'Projects',
    position: [32, 6],
    approach: [20, 6],
    accent: orig.vermilion,
  },
  {
    id: 'experience',
    label: 'Experience · Grand Byobu Pagoda Mesa',
    shortLabel: 'Experience',
    position: [2, -45],
    approach: [-5, -36],
    accent: orig.indigoLight,
  },
  {
    id: 'education',
    label: 'Education · Waterfall Bell Shrine',
    shortLabel: 'Education',
    position: [21, -54],
    approach: [17, -47],
    accent: orig.goldBright,
  },
  {
    id: 'contact',
    label: 'Contact · Lantern Market & World Compass',
    shortLabel: 'Contact',
    position: [20, 44],
    approach: [13, 36],
    accent: orig.sakuraMid,
  },
]

export const districts: DistrictStop[] = DISTRICT_DEFS.map((def) => {
  const section = sections.find((s) => s.id === def.id) ?? {
    id: def.id,
    title: def.shortLabel,
    description: '',
    tags: [],
    links: [],
  }
  return {
    id: def.id,
    label: def.label,
    shortLabel: def.shortLabel,
    position: def.position,
    approach: def.approach,
    accent: def.accent,
    section,
  }
})

/**
 * 100% scalable Eastern Lagoon Crescent Archipelago!
 * Every project in src/content/projects.ts automatically gets its own ornate floating
 * hexagonal origami barge island connected by curved folding footbridges.
 */
export const projectPavilions: ProjectPavilionSlot[] = (() => {
  const count = projects.length
  return projects.map((project, index) => {
    // Wide graceful crescent across the eastern mirror lagoon — plenty of water between every barge!
    const t = count <= 1 ? 0.5 : index / Math.max(1, count - 1)
    const arcSpan = Math.min(Math.PI * 0.92, 0.56 * Math.max(1, count - 1))
    const angle = -arcSpan * 0.5 + t * arcSpan // centered east (+X)
    const arcRadius = 35 + Math.max(0, count - 3) * 4.5
    const centerX = 12
    const centerZ = 6
    const px = centerX + Math.cos(angle) * arcRadius
    const pz = centerZ + Math.sin(angle) * arcRadius
    const deckY = 1.65 + (index % 2) * 0.35
    const yaw = Math.atan2(centerX - px, centerZ - pz)
    const appX = px + Math.sin(yaw) * 8.4
    const appZ = pz + Math.cos(yaw) * 8.4

    return {
      index,
      project,
      title: project.title,
      shortTitle: project.title.split('—')[0].split('-')[0].trim(),
      position: [px, pz],
      deckY,
      yaw,
      accent: orig.projectAccents[index % orig.projectAccents.length],
      approach: [appX, appZ],
    }
  })
})()

/** Bridges linking the East Lagoon entry directly to Barge #0 and chaining every project barge! */
export const projectBridgeSpans: BridgeDeckBox[] = (() => {
  const spans: BridgeDeckBox[] = []
  if (projectPavilions.length > 0) {
    const first = projectPavilions[0]
    spans.push({
      id: 'barge-link-entry',
      x0: 14,
      z0: 8,
      x1: first.position[0],
      z1: first.position[1],
      y0: 2.1,
      y1: first.deckY,
      halfWidth: 2.6,
      archHeight: 0.75,
    })
  }
  for (let i = 0; i < projectPavilions.length - 1; i++) {
    const a = projectPavilions[i]
    const b = projectPavilions[i + 1]
    spans.push({
      id: `barge-link-${i}`,
      x0: a.position[0],
      z0: a.position[1],
      x1: b.position[0],
      z1: b.position[1],
      y0: a.deckY,
      y1: b.deckY,
      halfWidth: 2.4,
      archHeight: 0.85,
    })
  }
  return spans
})()

export const allWalkwaySpans: BridgeDeckBox[] = [...WALKWAY_SPANS, ...projectBridgeSpans]

// Register every floating project barge & connecting bridge so player walks/stands cleanly without sinking!
registerWalkablePlatforms(
  projectPavilions.map((p) => ({ x: p.position[0], z: p.position[1], radius: 8.6, y: p.deckY })),
  projectBridgeSpans,
)

/** 5 Golden Paper Cranes rewarding exploration across cliffs, lagoon, barges & waterfall summit! */
export const goldenCranes: CraneCollectibleSpec[] = (() => {
  const lastProj = projectPavilions[projectPavilions.length - 1]
  const rawSpots: Array<{ id: string; label: string; x: number; z: number; yAbs?: number; hover: number }> = [
    { id: 'crane-lotus', label: 'Zigzag Lotus Crossing', x: -12, z: 24, hover: 3.1 },
    { id: 'crane-teahouse', label: 'Tea House Balcony', x: -41, z: 12, hover: 3.6 },
    { id: 'crane-torii', label: 'Senbon Torii Ridge', x: -29, z: -23, hover: 3.4 },
    {
      id: 'crane-archipelago',
      label: 'Floating Lantern Pier',
      x: lastProj ? lastProj.position[0] : 40,
      z: lastProj ? lastProj.position[1] : 18,
      yAbs: lastProj ? lastProj.deckY + 3.2 : 4.8,
      hover: 3.0,
    },
    { id: 'crane-waterfall', label: 'Waterfall Bell Summit', x: 20, z: -53, hover: 3.8 },
  ]
  return rawSpots.map((s) => ({
    id: s.id,
    label: s.label,
    position: [s.x, s.yAbs ?? Math.max(0, getTerrainHeight(s.x, s.z)) + s.hover, s.z],
  }))
})()

export function getDistrict(id: SectionId): DistrictStop | undefined {
  return districts.find((d) => d.id === id)
}
