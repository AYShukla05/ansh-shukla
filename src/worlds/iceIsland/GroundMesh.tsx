import { useMemo } from 'react'
import { BufferAttribute, Color, PlaneGeometry, RepeatWrapping, TubeGeometry } from 'three'
import {
  COAST_MAX_RADIUS,
  MELTWATER_CURVE,
  getGroundColor,
  getTerrainHeight,
} from './terrainHeight'
import { createSnowGroundTextures } from './proceduralTextures'
import { LAGOON_CENTER, LAGOON_RX, LAGOON_RZ, LAGOON_Y } from './islandConfig'
import { tryWalkToClick } from './penguinState'
import { ice } from './palette'

const SIZE = COAST_MAX_RADIUS * 2 + 110
const SEGMENTS = 440

const { map: SNOW_MAP, bumpMap: SNOW_BUMP, roughnessMap: SNOW_ROUGH } = createSnowGroundTextures()
for (const [tex, tile] of [
  [SNOW_MAP, 10],
  [SNOW_BUMP, 14],
  [SNOW_ROUGH, 30],
] as const) {
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(SIZE / tile, SIZE / tile)
  tex.needsUpdate = true
}

export function GroundMesh() {
  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS)
    geo.rotateX(-Math.PI / 2)

    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const c = new Color()

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const y = getTerrainHeight(x, z)
      pos.setY(i, y)
      c.copy(getGroundColor(x, z, y))
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    geo.setAttribute('color', new BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [])

  // Follow terrain height slightly above the meltwater stream bed as a glossy turquoise ice ribbon
  const meltRibbonGeo = useMemo(() => {
    const lifted = MELTWATER_CURVE.getSpacedPoints(32).map((p) => {
      const ty = getTerrainHeight(p.x, p.z)
      return p.clone().setY(ty + 0.18)
    })
    const curve = MELTWATER_CURVE.clone()
    curve.points = lifted
    const tube = new TubeGeometry(curve, 36, 1.85, 6, false)
    tube.scale(1, 0.16, 1)
    return tube
  }, [])

  return (
    <group>
      <mesh
        geometry={geometry}
        receiveShadow
        castShadow
        onClick={(e) => {
          tryWalkToClick(e, -0.35)
        }}
      >
        <meshStandardMaterial
          vertexColors
          map={SNOW_MAP}
          roughness={0.78}
          roughnessMap={SNOW_ROUGH}
          metalness={0.05}
          envMapIntensity={0.38}
          bumpMap={SNOW_BUMP}
          bumpScale={0.34}
        />
      </mesh>
      {/* Glossy mirror-ice sheen over the central Frozen Lagoon */}
      <mesh
        position={[LAGOON_CENTER[0], LAGOON_Y + 0.03, LAGOON_CENTER[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[LAGOON_RX * 0.94, LAGOON_RZ * 0.94, 1]}
        receiveShadow
        onClick={(e) => {
          tryWalkToClick(e, -0.35)
        }}
      >
        <circleGeometry args={[1, 48]} />
        <meshPhysicalMaterial
          color={ice.lagoonIce}
          roughness={0.07}
          metalness={0.12}
          clearcoat={1}
          clearcoatRoughness={0.06}
          transparent
          opacity={0.46}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      {/* Frozen glacial flour turquoise meltwater stream feeding the lagoon */}
      <mesh geometry={meltRibbonGeo} receiveShadow>
        <meshPhysicalMaterial
          color={ice.meltwater}
          emissive={ice.meltwaterEdge}
          emissiveIntensity={0.22}
          roughness={0.1}
          clearcoat={1}
          transparent
          opacity={0.78}
        />
      </mesh>
    </group>
  )
}
