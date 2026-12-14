import { useMemo } from 'react'
import { BufferAttribute, Color, PlaneGeometry, RepeatWrapping } from 'three'
import { getTerrainHeight, getGroundColor, COAST_MAX_RADIUS } from './terrainHeight'
import { createGroundTextures } from './materials/proceduralTextures'

// One continuous ground + mountain + riverbed mesh. Every vertex's height
// and colour come straight from terrainHeight.ts's pure functions — the
// same ones the character, camera and every landmark placement check use —
// so this mesh can never disagree with what the rest of the world believes
// the ground looks like. (Rebuild plan: "single continuous meshes".)

const SIZE = COAST_MAX_RADIUS * 2 + 120
// Resolution of the one continuous ground/mountain/riverbed mesh. Raised well
// past the old 340: at ~2.7 world-units per quad the land/water intersection
// and the mountain's frosting risers both rendered as a visible stair-step;
// ~1.5 u/quad lets the soft analytic height field in terrainHeight.ts read as
// the smooth, organic shape it already describes. One-time build cost only.
const SEGMENTS = 620

// A FROSTED-SUGAR surface: sanding-sugar sparkle + spatula-swirl shading (map),
// spread-frosting relief (bump), and a matte powdered-sugar / glazed-drift
// roughness split — so the pastel ground reads as sugary spread frosting, not a
// polished sheet. The large colour REGIONS live in terrainHeight.getGroundColor.
// Tiles mismatched (~9 / ~12 / ~34 u) so the repeat only ever reads as grain.
const { map: GROUND_MAP, bumpMap: GROUND_BUMP, roughnessMap: GROUND_ROUGH } = createGroundTextures()
for (const [tex, tile] of [
  [GROUND_MAP, 9],
  [GROUND_BUMP, 12],
  [GROUND_ROUGH, 34],
] as const) {
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(SIZE / tile, SIZE / tile)
  tex.needsUpdate = true
}

export function GroundMesh() {
  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS)
    geo.rotateX(-Math.PI / 2)

    const position = geo.attributes.position
    const colors = new Float32Array(position.count * 3)
    const color = new Color()

    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      const height = getTerrainHeight(x, z)
      position.setY(i, height)
      color.copy(getGroundColor(x, z, height))
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    }

    geo.setAttribute('color', new BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [])

  return (
    <mesh geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial
        vertexColors
        map={GROUND_MAP}
        roughness={0.7}
        roughnessMap={GROUND_ROUGH}
        metalness={0}
        envMapIntensity={0.22}
        bumpMap={GROUND_BUMP}
        bumpScale={0.4}
      />
    </mesh>
  )
}
