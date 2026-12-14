import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, Color, RingGeometry, type Mesh } from 'three'
import { COAST_MIN_RADIUS } from './terrainHeight'
import { candy } from './materials/candyPalette'
import { createRippleTexture } from './materials/proceduralTextures'

const OUTER_RADIUS = 1600
// Inner edge sits inside the coastline's real minimum radius so the ring
// never leaves a bare seafloor gap where a bay pulls the coast inward.
const INNER_RADIUS = COAST_MIN_RADIUS - 70

const SHALLOW = new Color(candy.oceanShallow)
const DEEP = new Color(candy.oceanDeep)
const FOAM = new Color(candy.oceanFoam)
// Depth gradient runs across this world-radius band — chosen so the pale
// sugar-aqua actually reads in the near-shore water a viewer sees past the
// beach, not just in the sliver hidden under the island.
const SHORE_R = COAST_MIN_RADIUS + 35
const GRADIENT_SPAN = 340

/** A glossy candy sea around the island: a radial depth gradient (pale sugar-
 * aqua at the shore easing to deep blueberry offshore, with a bright wash
 * right at the waterline), a slow vertical bob and a scrolling ripple normal
 * so the surface catches moving light instead of reading as a flat slab.
 * ShorelineSurf.tsx lays the sugar-foam band over the land/water seam. */
export function Ocean() {
  const meshRef = useRef<Mesh>(null)
  const ripple = useMemo(() => {
    const t = createRippleTexture(256)
    t.repeat.set(60, 60)
    return t
  }, [])

  const geometry = useMemo(() => {
    const geo = new RingGeometry(INNER_RADIUS, OUTER_RADIUS, 160, 10)
    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i))
      const t = Math.min(1, Math.max(0, (r - SHORE_R) / GRADIENT_SPAN))
      c.copy(SHALLOW).lerp(DEEP, t * t)
      // a bright sugar-wash band hugging the shore
      c.lerp(FOAM, Math.max(0, 1 - Math.abs(r - SHORE_R) / 70) * 0.55)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    return geo
  }, [])

  useFrame(({ clock }) => {
    const e = clock.elapsedTime
    if (meshRef.current) meshRef.current.position.y = Math.sin(e * 0.5) * 0.15 - 1.2
    ripple.offset.set(e * 0.012, e * 0.008)
  })

  return (
    <mesh ref={meshRef} geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]} receiveShadow>
      <meshPhysicalMaterial
        vertexColors
        roughness={0.22}
        metalness={0.04}
        clearcoat={0.5}
        clearcoatRoughness={0.32}
        bumpMap={ripple}
        bumpScale={0.08}
        envMapIntensity={0.4}
        transparent
        opacity={0.93}
      />
    </mesh>
  )
}
