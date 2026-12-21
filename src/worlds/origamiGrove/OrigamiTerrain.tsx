import { useEffect, useMemo } from 'react'
import {
  Color,
  Float32BufferAttribute,
  PlaneGeometry,
} from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import {
  TERRAIN_SEGMENTS,
  TERRAIN_SIZE,
  WATER_LEVEL,
} from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { orig } from './palette'
import type { WashiTextureSet } from './origamiTextures'
import { setWalkTarget } from './travelerState'
import { useGameStore } from '../../store/useGameStore'
import { useOrigamiStore } from './origamiStore'
import { stopOrigamiTour } from './tour'

/**
 * Rich slope-classified faceted cliff mesas, terraced viewing landings,
 * and layered Hiroshige-style multi-peak indigo mountain silhouettes!
 */
export function OrigamiTerrain({ textures }: { textures: WashiTextureSet }) {
  const { terrainGeo, distantRanges } = useMemo(() => {
    const geo = new PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS)
    geo.rotateX(-Math.PI / 2)
    const nonIdx = geo.toNonIndexed()
    geo.dispose()

    const pos = nonIdx.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      pos.setY(i, getTerrainHeight(x, z))
    }
    nonIdx.computeVertexNormals()

    const norm = nonIdx.attributes.normal
    const colors = new Float32Array(pos.count * 3)
    const c = new Color()
    const cMossBright = new Color(orig.mossBright)
    const cMossMid = new Color(orig.mossMid)
    const cMossDeep = new Color(orig.mossDeep)
    const cCliffDark = new Color(orig.cliffDark)
    const cCliffMid = new Color(orig.cliffMid)
    const cCliffLight = new Color(orig.cliffLight)
    const cCedarPath = new Color(orig.cedarPath)
    const cBed = new Color('#091e36')
    const cShore = new Color('#38302c')

    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
      const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
      const ny = norm.getY(i)

      const jitter = (((Math.sin(cx * 11.7 + cz * 29.3) * 43758.5) % 1) + 1) % 1
      const shade = 0.87 + jitter * 0.22

      if (cy < WATER_LEVEL - 0.15) {
        c.copy(cBed)
      } else if (cy < WATER_LEVEL + 0.6) {
        c.copy(cShore).lerp(cCliffDark, 0.45)
      } else if (ny < 0.72) {
        // Dramatic dark basalt cliff faces with subtle strata banding!
        const hRatio = Math.min(1, Math.max(0, cy / 24))
        const strata = Math.sin(cy * 1.15) * 0.5 + 0.5
        c.copy(cCliffDark).lerp(cCliffMid, hRatio * 0.65 + strata * 0.24 + jitter * 0.14)
        if (ny > 0.52) c.lerp(cCliffLight, 0.36)
      } else {
        // Rich mossy terrace tops with alternating deep jade & sunlit moss facets
        const patch = Math.sin(cx * 0.065) * Math.cos(cz * 0.065)
        if (patch > 0.28) c.copy(cMossBright)
        else if (patch > -0.25) c.copy(cMossMid)
        else c.copy(cMossDeep).lerp(cMossMid, 0.55)

        // Warm cedar gravel clearings around every key terrace & switchback landing
        const dSpawn = Math.hypot(cx - -38, cz - 44)
        const dLotus = Math.hypot(cx - -12, cz - 24)
        const dMid = Math.hypot(cx - 5.5, cz - -6.5)
        const dLower = Math.hypot(cx - -18, cz - -26)
        const dTea = Math.hypot(cx - -46, cz - 7)
        const dSkills = Math.hypot(cx - -27, cz - -31)
        const dExp = Math.hypot(cx - 2, cz - -45)
        const dEdu = Math.hypot(cx - 21, cz - -54)
        const dMarket = Math.hypot(cx - 20, cz - 44)
        if (
          dSpawn < 10.5 ||
          dLotus < 5.5 ||
          dMid < 6.5 ||
          dLower < 6.0 ||
          dTea < 9.5 ||
          dSkills < 9.5 ||
          dExp < 12.5 ||
          dEdu < 8.5 ||
          dMarket < 11.5
        ) {
          c.lerp(cCedarPath, 0.72)
        }
      }

      c.multiplyScalar(shade)
      for (let v = 0; v < 3; v++) {
        colors[(i + v) * 3] = c.r
        colors[(i + v) * 3 + 1] = c.g
        colors[(i + v) * 3 + 2] = c.b
      }
    }

    nonIdx.setAttribute('color', new Float32BufferAttribute(colors, 3))

    // Multi-tiered woodblock mountain ridges (two overlapping rings of composite asymmetric peaks!)
    const ranges = Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2 + 0.1
      const isBack = i % 2 === 0
      const dist = isBack ? 195 + ((i * 29) % 48) : 142 + ((i * 37) % 34)
      const h = isBack ? 52 + ((i * 23) % 46) : 28 + ((i * 19) % 28)
      const rad = isBack ? 38 + ((i * 17) % 20) : 26 + ((i * 13) % 16)
      return {
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        h,
        rad,
        rot: a + Math.PI * 0.25,
        isBack,
        // Back ring blends softly with aerial mist; fore ring stays deeper slate-indigo
        bodyColor: isBack
          ? i % 4 === 0
            ? '#3b5170'
            : '#465d7d'
          : i % 3 === 0
            ? '#1f3047'
            : '#273a54',
        spurColor: isBack ? '#334866' : '#1a293e',
        capColor: isBack ? '#8ca0b5' : '#657c96',
      }
    })

    return { terrainGeo: nonIdx, distantRanges: ranges }
  }, [])

  useEffect(() => {
    return () => {
      terrainGeo.dispose()
    }
  }, [terrainGeo])

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (!useGameStore.getState().controlsEnabled) return
    if (e.delta > 6) return
    if (useOrigamiStore.getState().tourActive) stopOrigamiTour(true)
    setWalkTarget(e.point.x, e.point.z)
  }

  return (
    <group>
      {/* Main sculpted faceted canyon terrain */}
      <mesh
        geometry={terrainGeo}
        receiveShadow
        castShadow={false}
        onClick={handleGroundClick}
      >
        <meshStandardMaterial
          vertexColors
          map={textures.washiAlbedo}
          bumpMap={textures.creaseBump}
          bumpScale={0.09}
          roughness={0.86}
          metalness={0.02}
          flatShading
        />
      </mesh>

      {/* Multi-tiered asymmetric Hiroshige mountain ridges with flanking spurs & misted snow caps */}
      <group>
        {distantRanges.map((m, idx) => (
          <group key={idx} position={[m.x, WATER_LEVEL - 3.0, m.z]} rotation={[0, m.rot, 0]}>
            {/* Broad shoulder ridge base */}
            <mesh position={[0, m.h * 0.28, 0]} scale={[1.45, 0.72, 0.92]}>
              <coneGeometry args={[m.rad * 1.15, m.h * 0.72, 6]} />
              <meshStandardMaterial color={m.spurColor} roughness={0.94} flatShading />
            </mesh>
            {/* Primary folded asymmetric spire */}
            <mesh position={[m.rad * 0.08, m.h * 0.5, 0]} scale={[1.18, 1.0, 0.78]}>
              <coneGeometry args={[m.rad * 0.88, m.h, 5]} />
              <meshStandardMaterial color={m.bodyColor} roughness={0.9} flatShading />
            </mesh>
            {/* Secondary flanking spur peak */}
            <mesh position={[-m.rad * 0.58, m.h * 0.34, m.rad * 0.16]} rotation={[0, 0.65, 0.08]} scale={[1.08, 0.82, 0.76]}>
              <coneGeometry args={[m.rad * 0.58, m.h * 0.78, 5]} />
              <meshStandardMaterial color={m.spurColor} roughness={0.92} flatShading />
            </mesh>
            {/* Crisp diagonal snow/mist origami ridge cap on high back peaks */}
            {m.h > 42 && (
              <mesh position={[m.rad * 0.08, m.h * 0.83, 0]} scale={[1.18, 1.0, 0.78]}>
                <coneGeometry args={[m.rad * 0.31, m.h * 0.36, 5]} />
                <meshStandardMaterial color={m.capColor} roughness={0.88} flatShading />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}
