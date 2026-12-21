import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Group, MathUtils, MeshStandardMaterial, SRGBColorSpace } from 'three'
import {
  districts,
  projectPavilions,
  type DistrictStop,
  type ProjectPavilionSlot,
} from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { MOOD_PALETTES, orig } from './palette'
import { computeUnfoldTarget, subUnfold } from './unfoldMath'
import { travelerState } from './travelerState'
import { useOrigamiStore } from './origamiStore'
import { useGameStore } from '../../store/useGameStore'
import {
  FlaredRoof,
  LanternGarland,
  OrigamiCraneMesh,
  OrigamiKitsune,
  OrigamiLantern,
  OrigamiTorii,
} from './OrigamiKit'
import type { WashiTextureSet } from './origamiTextures'
import { sections } from '../../content/sections'
import { playPaperFoldSound } from './origamiAudio'
import { SPAWN_POS, WATER_LEVEL } from './islandConfig'

function useUnfoldRef(x: number, z: number, near = 26, far = 68, minRest = 0.45) {
  const unfoldRef = useRef(1)
  const openedRef = useRef(true)

  return (delta: number): number => {
    const dt = Math.min(delta, 0.05)
    const dist = Math.hypot(travelerState.x - x, travelerState.z - z)
    const override = useOrigamiStore.getState().unfoldAllOverride
    const target = computeUnfoldTarget(dist, near, far, override, minRest)
    const prev = unfoldRef.current
    unfoldRef.current = MathUtils.damp(prev, target, 4.2, dt)
    if (prev < 0.72 && unfoldRef.current >= 0.72 && !openedRef.current) {
      openedRef.current = true
      playPaperFoldSound(1.0 + (Math.abs(x) % 3) * 0.07)
    } else if (unfoldRef.current < 0.52) {
      openedRef.current = false
    }
    return unfoldRef.current
  }
}

/** Crisp dark-lacquer & gold procedural signboard for every dynamic project barge! */
function LacquerSign({
  text,
  accent,
  position,
}: {
  text: string
  accent: string
  position: [number, number, number]
}) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#21191a'
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = '#e5b142'
    ctx.lineWidth = 8
    ctx.strokeRect(10, 10, 492, 108)
    ctx.strokeStyle = accent
    ctx.lineWidth = 4
    ctx.strokeRect(22, 22, 468, 84)
    ctx.fillStyle = '#f8eed6'
    ctx.font = text.length > 14 ? 'bold 34px system-ui, -apple-system, sans-serif' : 'bold 46px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const label = text.length > 24 ? `${text.slice(0, 22)}…` : text
    ctx.fillText(label, 256, 66)

    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    return t
  }, [text, accent])

  useEffect(() => () => tex.dispose(), [tex])

  return (
    <mesh position={position} castShadow>
      <boxGeometry args={[4.4, 0.96, 0.18]} />
      <meshStandardMaterial map={tex} roughness={0.48} />
    </mesh>
  )
}

/** SW Arrival Pier welcoming visitors with a vermilion Torii, hanging lanterns & twin Origami Kitsune guardians! */
function ArrivalDock() {
  const y = getTerrainHeight(SPAWN_POS[0], SPAWN_POS[1])
  const yaw = Math.atan2(38, -88)
  return (
    <group position={[SPAWN_POS[0], y, SPAWN_POS[1]]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.08, 2.2]} receiveShadow>
        <boxGeometry args={[9.4, 0.3, 12.2]} />
        <meshStandardMaterial color={orig.cedarPath} roughness={0.8} flatShading />
      </mesh>
      <OrigamiTorii position={[0, -0.2, 5.4]} scale={0.95} />
      <LanternGarland from={[-4.2, 4.4, 5.4]} to={[4.2, 4.4, 5.4]} count={5} sag={0.85} />
      <OrigamiKitsune position={[-4.1, 0.15, 2.8]} rotationY={0.28} scale={0.86} />
      <OrigamiKitsune position={[4.1, 0.15, 2.8]} rotationY={-0.28} scale={0.86} />
    </group>
  )
}

/** About: Vermilion & Yakisugi Stilt Tea House cantilevered over the western lagoon with engawa porch! */
function AboutTeaHouse({ district, textures }: { district: DistrictStop; textures: WashiTextureSet }) {
  const roofRef = useRef<Group>(null)
  const shojiRef = useRef<MeshStandardMaterial>(null)
  const tickUnfold = useUnfoldRef(district.position[0], district.position[1])
  const baseY = getTerrainHeight(district.position[0], district.position[1])
  const yaw = Math.atan2(18 - district.position[0], 14 - district.position[1])
  const statsCount = Math.min(6, district.section.stats?.length ?? 4)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const u = tickUnfold(dt)
    if (roofRef.current) {
      roofRef.current.position.y = 4.6 + subUnfold(u, 0.1, 0.9) * 1.15
    }
    if (shojiRef.current) {
      shojiRef.current.emissiveIntensity = MathUtils.damp(
        shojiRef.current.emissiveIntensity,
        Math.max(0.32, MOOD_PALETTES[useOrigamiStore.getState().mood].lanternGlow * 0.42),
        4,
        dt,
      )
    }
  })

  return (
    <group
      position={[district.position[0], baseY, district.position[1]]}
      rotation={[0, yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        useGameStore.getState().openPanel('about')
      }}
    >
      {[-4.2, 0, 4.2].map((px) =>
        [2.2, 5.8].map((pz) => (
          <mesh key={`${px}-${pz}`} position={[px, -3.5, pz]} castShadow>
            <cylinderGeometry args={[0.32, 0.36, 7.6, 6]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.82} flatShading />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.35, 1.4]} castShadow receiveShadow>
        <boxGeometry args={[11.8, 0.72, 12.2]} />
        <meshStandardMaterial color={orig.cedarPath} map={textures.washiAlbedo} roughness={0.8} flatShading />
      </mesh>
      {/* Wrap-around crimson engawa balcony railings */}
      <mesh position={[0, 1.35, 7.3]} castShadow>
        <boxGeometry args={[11.8, 0.28, 0.32]} />
        <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
      </mesh>
      {[-5.7, 5.7].map((rx) => (
        <mesh key={rx} position={[rx, 1.35, 1.4]} castShadow>
          <boxGeometry args={[0.32, 0.28, 12.0]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 2.7, -0.4]} castShadow>
        <boxGeometry args={[8.2, 4.2, 6.8]} />
        <meshStandardMaterial
          ref={shojiRef}
          map={textures.shojiMap}
          emissive="#ffae4a"
          emissiveIntensity={0.45}
          roughness={0.72}
        />
      </mesh>
      {[-4.1, -1.6, 1.6, 4.1].map((px) => (
        <mesh key={px} position={[px, 2.75, 3.12]} castShadow>
          <boxGeometry args={[0.42, 4.4, 0.42]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.68} flatShading />
        </mesh>
      ))}
      {/* Deep recessed wooden doorway frame */}
      <mesh position={[0, 2.1, 3.05]}>
        <boxGeometry args={[2.8, 3.0, 0.16]} />
        <meshStandardMaterial color={orig.yakisugi} roughness={0.75} />
      </mesh>
      {[-0.95, 0, 0.95].map((nx) => (
        <mesh key={nx} position={[nx, 3.65, 3.45]} castShadow>
          <boxGeometry args={[0.82, 1.35, 0.08]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.7} flatShading />
        </mesh>
      ))}
      <group ref={roofRef} position={[0, 5.75, -0.2]}>
        <FlaredRoof width={7.4} height={3.8} color={orig.indigoDeep} sides={4} withFinial />
      </group>
      {Array.from({ length: statsCount }, (_, i) => {
        const sx = (i - (statsCount - 1) / 2) * 1.9
        return (
          <mesh key={i} position={[sx, 1.6, 5.2]} castShadow>
            <boxGeometry args={[0.78, 1.85, 0.36]} />
            <meshStandardMaterial color={orig.washiCream} roughness={0.78} flatShading />
          </mesh>
        )
      })}
      <LanternGarland from={[-5.2, 4.2, 6.2]} to={[5.2, 4.2, 6.2]} count={5} sag={0.95} />
    </group>
  )
}

/** Skills: Wind-Bell Sanctuary Pavilion + 1 dynamic hanging ema plaque rack per tagGroup! */
function SkillsSanctuary({ district, textures }: { district: DistrictStop; textures: WashiTextureSet }) {
  const groups = sections.find((s) => s.id === 'skills')?.tagGroups ?? []
  const coreRef = useRef<Group>(null)
  const tickUnfold = useUnfoldRef(district.position[0], district.position[1])
  const baseY = getTerrainHeight(district.position[0], district.position[1])
  const yaw = Math.atan2(8 - district.position[0], 12 - district.position[1])

  useFrame(({ clock }, delta) => {
    const u = tickUnfold(delta)
    if (coreRef.current) {
      coreRef.current.rotation.y = clock.elapsedTime * 0.32
      coreRef.current.scale.setScalar(0.62 + 0.38 * u)
    }
  })

  return (
    <group
      position={[district.position[0], baseY, district.position[1]]}
      rotation={[0, yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        useGameStore.getState().openPanel('skills')
      }}
    >
      {/* Sloped battered stone foundation */}
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[8.4, 9.8, 1.1, 8]} />
        <meshStandardMaterial color={orig.cliffMid} map={textures.washiAlbedo} roughness={0.84} flatShading />
      </mesh>
      <group position={[0, 0.7, -1.2]}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 3.1, 2.35, Math.sin(a) * 3.1]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 4.7, 6]} />
              <meshStandardMaterial color={orig.vermilion} roughness={0.58} flatShading />
            </mesh>
          )
        })}
        <group ref={coreRef} position={[0, 2.65, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[1.35, 0]} />
            <meshStandardMaterial color={orig.bambooBright} metalness={0.18} roughness={0.48} flatShading />
          </mesh>
          <mesh rotation={[0, Math.PI / 4, Math.PI / 4]}>
            <torusGeometry args={[2.0, 0.14, 4, 8]} />
            <meshStandardMaterial color={orig.goldBright} metalness={0.72} roughness={0.28} flatShading />
          </mesh>
        </group>
        <group position={[0, 4.75, 0]}>
          <FlaredRoof width={4.8} height={3.2} color={orig.pineDeep} sides={6} withFinial />
        </group>
      </group>
      {groups.map((grp, gi) => {
        const count = groups.length
        const span = Math.min(Math.PI * 0.92, count * 0.44)
        const a = count <= 1 ? 0 : -span / 2 + (gi / (count - 1)) * span
        const rx = Math.sin(a) * 6.8
        const rz = Math.cos(a) * 5.2 - 0.5
        const accent = orig.projectAccents[gi % orig.projectAccents.length]
        const charmCount = Math.min(5, (grp.coreTags ?? grp.tags).length)
        return (
          <group key={grp.label} position={[rx, 0.7, rz]} rotation={[0, a, 0]}>
            {[-1.55, 1.55].map((px) => (
              <mesh key={px} position={[px, 2.0, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.18, 4.0, 5]} />
                <meshStandardMaterial color={orig.yakisugi} roughness={0.76} flatShading />
              </mesh>
            ))}
            <mesh position={[0, 3.85, 0]} castShadow>
              <boxGeometry args={[3.7, 0.3, 0.34]} />
              <meshStandardMaterial color={accent} roughness={0.58} flatShading />
            </mesh>
            {Array.from({ length: charmCount }, (_, ci) => {
              const cx = (ci - (charmCount - 1) / 2) * 0.62
              return (
                <mesh key={ci} position={[cx, 2.75 - (ci % 2) * 0.32, 0.08]} castShadow>
                  <boxGeometry args={[0.42, 1.05, 0.08]} />
                  <meshStandardMaterial color={ci % 2 === 0 ? orig.washiCream : accent} roughness={0.68} flatShading />
                </mesh>
              )
            })}
          </group>
        )
      })}
    </group>
  )
}

/** Projects: Each entry in src/content/projects.ts floats on its own ornate Hexagonal Origami Barge! */
function ProjectFloatingBarge({
  slot,
  textures,
}: {
  slot: ProjectPavilionSlot
  textures: WashiTextureSet
}) {
  const roofRef = useRef<Group>(null)
  const shojiRef = useRef<MeshStandardMaterial>(null)
  const bobGroupRef = useRef<Group>(null)
  const tickUnfold = useUnfoldRef(slot.position[0], slot.position[1], 24, 62, 0.55)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const u = tickUnfold(dt)
    if (bobGroupRef.current) {
      bobGroupRef.current.position.y = slot.deckY + Math.sin(clock.elapsedTime * 1.15 + slot.index * 1.8) * 0.1
    }
    if (roofRef.current) {
      roofRef.current.position.y = 4.2 + subUnfold(u, 0.08, 0.92) * 0.85
    }
    if (shojiRef.current) {
      shojiRef.current.emissiveIntensity = MathUtils.damp(
        shojiRef.current.emissiveIntensity,
        Math.max(0.35, MOOD_PALETTES[useOrigamiStore.getState().mood].lanternGlow * 0.48),
        4.5,
        dt,
      )
    }
  })

  return (
    <group
      position={[slot.position[0], 0, slot.position[1]]}
      rotation={[0, slot.yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        useOrigamiStore.getState().setNearProject(slot.index, slot.title)
        useGameStore.getState().openPanel(`project::${slot.title}`)
      }}
    >
      <group ref={bobGroupRef} position={[0, slot.deckY, 0]}>
        <mesh position={[0, -0.75, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[7.4, 6.2, 2.2, 6]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.78} flatShading />
        </mesh>
        <mesh position={[0, 0.15, 0]} receiveShadow>
          <cylinderGeometry args={[7.6, 7.6, 0.34, 6]} />
          <meshStandardMaterial color={orig.cedarPath} map={textures.washiAlbedo} roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[7.7, 7.7, 0.16, 6]} />
          <meshStandardMaterial color={slot.accent} roughness={0.55} flatShading />
        </mesh>
        {/* Subtle timber deck border posts & doorway step */}
        <mesh position={[0, 0.5, 2.65]} receiveShadow>
          <boxGeometry args={[2.6, 0.24, 1.4]} />
          <meshStandardMaterial color={orig.cedarLight} roughness={0.78} flatShading />
        </mesh>
        <mesh position={[0, 2.25, -0.4]} castShadow>
          <boxGeometry args={[5.2, 3.6, 4.8]} />
          <meshStandardMaterial
            ref={shojiRef}
            map={textures.shojiMap}
            emissive="#ffbe68"
            emissiveIntensity={0.48}
            roughness={0.72}
          />
        </mesh>
        {[
          [-2.75, -2.9],
          [2.75, -2.9],
          [-2.75, 2.15],
          [2.75, 2.15],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 2.35, pz]} castShadow>
            <boxGeometry args={[0.42, 4.1, 0.42]} />
            <meshStandardMaterial color={slot.accent} roughness={0.52} flatShading />
          </mesh>
        ))}
        {/* Draped vermilion/accent doorway banner strips */}
        {[-0.8, 0.8].map((bx) => (
          <mesh key={bx} position={[bx, 2.85, 2.12]} castShadow>
            <boxGeometry args={[0.68, 0.85, 0.06]} />
            <meshStandardMaterial color={slot.accent} roughness={0.62} />
          </mesh>
        ))}
        <LacquerSign text={slot.shortTitle} accent={slot.accent} position={[0, 3.65, 2.8]} />
        <group ref={roofRef} position={[0, 5.05, -0.4]}>
          <FlaredRoof width={5.4} height={3.3} color={slot.accent} sides={4} withFinial />
        </group>
        <OrigamiLantern position={[-4.5, 0.32, 3.8]} scale={0.78} />
        <OrigamiLantern position={[4.5, 0.32, 3.8]} scale={0.78} />
      </group>
      <mesh position={[0, WATER_LEVEL + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[7.0, 7.7, 6]} />
        <meshBasicMaterial color="#f5e2c0" transparent opacity={0.32} />
      </mesh>
    </group>
  )
}

/**
 * Experience: Towering 3-Tiered Grand Lacquer Pagoda Citadel crowning the North Mesa!
 * Upgraded with battered sloped ishigaki stone walls, central front grand stairs,
 * wrap-around vermilion engawa balconies, recessed dark wood doors & twin guardian Kitsune!
 */
function ExperienceGrandPagoda({ district, textures }: { district: DistrictStop; textures: WashiTextureSet }) {
  const entries = sections.find((s) => s.id === 'experience')?.timeline ?? []
  const shojiRef = useRef<MeshStandardMaterial>(null)
  const baseY = getTerrainHeight(district.position[0], district.position[1])
  const yaw = Math.atan2(-12 - district.position[0], 24 - district.position[1])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (shojiRef.current) {
      shojiRef.current.emissiveIntensity = MathUtils.damp(
        shojiRef.current.emissiveIntensity,
        Math.max(0.38, MOOD_PALETTES[useOrigamiStore.getState().mood].lanternGlow * 0.48),
        4,
        dt,
      )
    }
  })

  return (
    <group
      position={[district.position[0], baseY, district.position[1]]}
      rotation={[0, yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        useGameStore.getState().openPanel('experience')
      }}
    >
      {/* Battered sloped Ishigaki stone castle retaining wall instead of a bare boxy slab! */}
      <mesh position={[0, -2.6, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.18, 1.0, 1.0]} receiveShadow castShadow>
        <cylinderGeometry args={[12.8, 15.6, 8.8, 4]} />
        <meshStandardMaterial color={orig.cliffDark} map={textures.washiAlbedo} roughness={0.88} flatShading />
      </mesh>
      {/* Inset stone rib pilasters catching warm sunlight across the retaining wall */}
      {[-7.2, -3.6, 3.6, 7.2].map((rx) => (
        <mesh key={rx} position={[rx, -1.6, 7.6]} rotation={[-0.22, 0, 0]} castShadow>
          <boxGeometry args={[0.9, 6.2, 0.65]} />
          <meshStandardMaterial color={orig.cliffMid} roughness={0.84} flatShading />
        </mesh>
      ))}
      {/* Mossy stone lip + vermilion terrace coping deck */}
      <mesh position={[0, 1.75, 0]} receiveShadow>
        <boxGeometry args={[18.8, 0.42, 15.2]} />
        <meshStandardMaterial color={orig.mossMid} roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 1.98, 0]} receiveShadow>
        <boxGeometry args={[17.4, 0.34, 13.8]} />
        <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
      </mesh>

      {/* Grand ascending front stone staircase cutting into the ishigaki wall */}
      {[0, 1, 2, 3, 4].map((si) => (
        <mesh key={si} position={[0, 0.1 + si * 0.42, 9.2 - si * 0.72]} receiveShadow castShadow>
          <boxGeometry args={[4.4, 0.44, 0.95]} />
          <meshStandardMaterial color={si % 2 === 0 ? orig.cliffLight : orig.cedarLight} roughness={0.8} flatShading />
        </mesh>
      ))}

      {/* Central monumental 3-tier indigo & vermilion Pagoda tower with engawa wrap-around porches! */}
      <group position={[0, 2.15, -1.0]}>
        {[
          { w: 7.4, h: 4.0, rw: 6.8, y: 0, roofColor: orig.indigoDeep },
          { w: 5.8, h: 3.4, rw: 5.5, y: 4.55, roofColor: orig.vermilionDark },
          { w: 4.2, h: 3.0, rw: 4.3, y: 8.35, roofColor: orig.indigoDeep },
        ].map((tier, idx) => (
          <group key={idx} position={[0, tier.y, 0]}>
            {/* Wrap-around vermilion engawa balcony deck + railing */}
            <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
              <boxGeometry args={[tier.w + 1.55, 0.28, tier.w + 1.55]} />
              <meshStandardMaterial color={orig.cedar} roughness={0.78} flatShading />
            </mesh>
            {[
              [0, (tier.w + 1.45) * 0.5, tier.w + 1.55, 0.2],
              [0, -(tier.w + 1.45) * 0.5, tier.w + 1.55, 0.2],
              [(tier.w + 1.45) * 0.5, 0, 0.2, tier.w + 1.55],
              [-(tier.w + 1.45) * 0.5, 0, 0.2, tier.w + 1.55],
            ].map(([bx, bz, bw, bd], bi) => (
              <mesh key={bi} position={[bx, 0.68, bz]} castShadow>
                <boxGeometry args={[bw, 0.18, bd]} />
                <meshStandardMaterial color={orig.vermilion} roughness={0.55} flatShading />
              </mesh>
            ))}

            {/* Glowing shoji core */}
            <mesh position={[0, tier.h * 0.5, 0]} castShadow>
              <boxGeometry args={[tier.w, tier.h, tier.w]} />
              <meshStandardMaterial
                ref={idx === 0 ? shojiRef : undefined}
                map={textures.shojiMap}
                emissive="#ffae4a"
                emissiveIntensity={0.48}
                roughness={0.72}
              />
            </mesh>
            {/* Dark recessed main entrance portal on ground tier */}
            {idx === 0 && (
              <mesh position={[0, 1.45, tier.w * 0.5 + 0.06]}>
                <boxGeometry args={[2.3, 2.75, 0.18]} />
                <meshStandardMaterial color={orig.yakisugi} roughness={0.76} />
              </mesh>
            )}
            {/* Corner structural vermilion pillars */}
            {[
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ].map(([sx, sz], pi) => (
              <mesh key={pi} position={[sx * tier.w * 0.5, tier.h * 0.5, sz * tier.w * 0.5]} castShadow>
                <boxGeometry args={[0.48, tier.h + 0.2, 0.48]} />
                <meshStandardMaterial color={orig.vermilion} roughness={0.54} flatShading />
              </mesh>
            ))}
            <group position={[0, tier.h, 0]}>
              <FlaredRoof width={tier.rw} height={2.55} color={tier.roofColor} sides={4} withFinial={idx === 2} />
            </group>
          </group>
        ))}
      </group>

      {/* Flanking folded gold-leaf Byobu story screens scaled dynamically to experience.timeline! */}
      {entries.map((entry, idx) => {
        const side = idx % 2 === 0 ? -1 : 1
        const ringIdx = Math.floor(idx / 2)
        const bx = side * (7.2 + ringIdx * 2.8)
        return (
          <group key={entry.title} position={[bx, 2.15, 1.5 - ringIdx * 2.4]} rotation={[0, -side * 0.35, 0]}>
            <mesh position={[0, 2.2, 0]} castShadow>
              <boxGeometry args={[2.2, 4.4, 0.28]} />
              <meshStandardMaterial color={orig.gold} metalness={0.44} roughness={0.4} flatShading />
            </mesh>
            <mesh position={[0, 2.2, 0.16]}>
              <boxGeometry args={[1.7, 3.6, 0.08]} />
              <meshStandardMaterial map={textures.shojiMap} roughness={0.74} />
            </mesh>
            <group position={[0, 4.5, 0]}>
              <FlaredRoof width={2.3} height={1.25} color={orig.yakisugi} sides={4} />
            </group>
          </group>
        )
      })}

      <OrigamiKitsune position={[-3.4, 2.15, 6.2]} rotationY={0.2} scale={0.92} />
      <OrigamiKitsune position={[3.4, 2.15, 6.2]} rotationY={-0.2} scale={0.92} />
      <OrigamiLantern position={[-6.8, 2.15, 5.4]} scale={1.0} />
      <OrigamiLantern position={[6.8, 2.15, 5.4]} scale={1.0} />
    </group>
  )
}

/** Education & Summit Overlook: Golden Crane Bell Shrine atop sloped ishigaki stone pedestal! */
function EducationBellShrine({ district }: { district: DistrictStop }) {
  const stats = sections.find((s) => s.id === 'education')?.stats ?? []
  const ringRef = useRef<Group>(null)
  const baseY = getTerrainHeight(district.position[0], district.position[1])
  const yaw = Math.atan2(-26, 72)

  useFrame(({ clock }) => {
    if (ringRef.current) ringRef.current.rotation.y = clock.elapsedTime * 0.32
  })

  return (
    <group
      position={[district.position[0], baseY, district.position[1]]}
      rotation={[0, yaw, 0]}
      onClick={(e) => {
        e.stopPropagation()
        useGameStore.getState().openPanel('education')
      }}
    >
      <mesh position={[0, -2.1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[6.4, 8.8, 6.8, 6]} />
        <meshStandardMaterial color={orig.cliffDark} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[0, 1.35, 0]} receiveShadow>
        <cylinderGeometry args={[6.6, 6.8, 0.36, 6]} />
        <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
      </mesh>
      {[
        [-2.2, -2.2],
        [2.2, -2.2],
        [-2.2, 2.2],
        [2.2, 2.2],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 3.2, pz]} castShadow>
          <cylinderGeometry args={[0.26, 0.34, 4.4, 6]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 3.1, 0]} castShadow>
        <cylinderGeometry args={[0.68, 1.05, 1.9, 8]} />
        <meshStandardMaterial color={orig.bronze} metalness={0.78} roughness={0.32} flatShading />
      </mesh>
      <group position={[0, 5.4, 0]}>
        <FlaredRoof width={4.8} height={3.0} color={orig.gold} sides={4} withFinial />
      </group>
      <group ref={ringRef} position={[0, 3.2, 0]}>
        {stats.map((st, idx) => {
          const a = (idx / Math.max(1, stats.length)) * Math.PI * 2
          return (
            <mesh key={st.label} position={[Math.cos(a) * 5.0, 0, Math.sin(a) * 5.0]} rotation={[0, -a, 0]}>
              <boxGeometry args={[0.92, 1.4, 0.18]} />
              <meshStandardMaterial color={orig.goldBright} metalness={0.68} roughness={0.28} flatShading />
            </mesh>
          )
        })}
      </group>
      <group position={[0, 9.9, 0]}>
        <OrigamiCraneMesh color={orig.goldBright} scale={2.4} flapSpeed={1.5} emissive />
      </group>
      <OrigamiTorii position={[0, 1.25, 5.4]} scale={0.78} />
    </group>
  )
}

/** Contact: Warm Night-Market Postbox Courtyard under swaying chochin garlands + World Compass Gate! */
function ContactMarketPlaza({ district, textures }: { district: DistrictStop; textures: WashiTextureSet }) {
  const compassRef = useRef<Group>(null)
  const baseY = getTerrainHeight(district.position[0], district.position[1])
  const yaw = Math.atan2(-16 - district.position[0], 18 - district.position[1])

  useFrame(({ clock }) => {
    if (compassRef.current) compassRef.current.rotation.y = clock.elapsedTime * 0.55
  })

  return (
    <group position={[district.position[0], baseY, district.position[1]]} rotation={[0, yaw, 0]}>
      <mesh
        position={[0, 0.25, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          useGameStore.getState().openPanel('contact')
        }}
      >
        <boxGeometry args={[17.5, 0.5, 13.5]} />
        <meshStandardMaterial color={orig.cliffMid} map={textures.washiAlbedo} roughness={0.84} flatShading />
      </mesh>
      {[
        [-7.2, -5.2],
        [7.2, -5.2],
        [-7.2, 5.2],
        [7.2, 5.2],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 2.8, pz]} castShadow>
          <cylinderGeometry args={[0.24, 0.28, 5.4, 6]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.78} flatShading />
        </mesh>
      ))}
      <LanternGarland from={[-7.2, 5.2, -5.2]} to={[7.2, 5.2, -5.2]} count={7} sag={1.15} />
      <LanternGarland from={[-7.2, 5.2, 5.2]} to={[7.2, 5.2, 5.2]} count={7} sag={1.15} />
      <group
        position={[-2.6, 0.5, -0.5]}
        onClick={(e) => {
          e.stopPropagation()
          useGameStore.getState().openPanel('contact')
        }}
      >
        <mesh position={[0, 1.5, 0]} castShadow>
          <boxGeometry args={[2.2, 3.0, 1.8]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.52} flatShading />
        </mesh>
        <mesh position={[0, 3.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.95, 1.15, 4]} />
          <meshStandardMaterial color={orig.vermilionDark} roughness={0.48} flatShading />
        </mesh>
        <mesh position={[0, 2.2, 0.92]}>
          <boxGeometry args={[1.3, 0.28, 0.08]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.7} />
        </mesh>
        <mesh position={[1.7, 3.2, 0.7]} rotation={[0.2, 0.7, -0.25]} castShadow>
          <coneGeometry args={[0.46, 1.5, 3]} />
          <meshStandardMaterial color={orig.washiIvory} roughness={0.68} flatShading />
        </mesh>
      </group>
      <group
        position={[4.6, 0.5, -1.2]}
        onClick={(e) => {
          e.stopPropagation()
          useOrigamiStore.getState().setPortalOpen(true)
        }}
      >
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.78, 1.05, 1.8, 6]} />
          <meshStandardMaterial color={orig.cliffDark} roughness={0.82} flatShading />
        </mesh>
        <group ref={compassRef} position={[0, 2.9, 0]}>
          <mesh>
            <torusGeometry args={[1.35, 0.16, 4, 8]} />
            <meshStandardMaterial color={orig.goldBright} metalness={0.78} roughness={0.25} flatShading />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.74, 0]} />
            <meshStandardMaterial
              color={orig.sakuraLight}
              emissive={orig.sakuraMid}
              emissiveIntensity={0.85}
              roughness={0.35}
              flatShading
            />
          </mesh>
        </group>
      </group>
      <OrigamiKitsune position={[-6.0, 0.5, 4.6]} rotationY={-0.35} scale={0.78} />
    </group>
  )
}

export function OrigamiDistricts({ textures }: { textures: WashiTextureSet }) {
  const about = districts.find((d) => d.id === 'about')
  const skills = districts.find((d) => d.id === 'skills')
  const exp = districts.find((d) => d.id === 'experience')
  const edu = districts.find((d) => d.id === 'education')
  const contact = districts.find((d) => d.id === 'contact')

  return (
    <group>
      <ArrivalDock />
      {about && <AboutTeaHouse district={about} textures={textures} />}
      {skills && <SkillsSanctuary district={skills} textures={textures} />}
      {projectPavilions.map((slot) => (
        <ProjectFloatingBarge key={slot.title} slot={slot} textures={textures} />
      ))}
      {exp && <ExperienceGrandPagoda district={exp} textures={textures} />}
      {edu && <EducationBellShrine district={edu} />}
      {contact && <ContactMarketPlaza district={contact} textures={textures} />}
    </group>
  )
}
