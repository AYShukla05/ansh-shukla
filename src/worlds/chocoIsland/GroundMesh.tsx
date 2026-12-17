import { useCallback, useEffect, useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { BufferAttribute, Color, PlaneGeometry, RepeatWrapping } from 'three'
import { getTerrainHeight, getGroundColor, COAST_MAX_RADIUS } from './terrainHeight'
import { createGroundTextures } from './materials/proceduralTextures'
import { tryWalkToClick } from './navigation'

const SIZE = COAST_MAX_RADIUS * 2 + 120
const SEGMENTS = 620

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

  useEffect(() => () => geometry.dispose(), [geometry])

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    tryWalkToClick(e, -0.25)
  }, [])

  return (
    <mesh geometry={geometry} receiveShadow castShadow onClick={handleClick}>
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
