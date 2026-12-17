import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, TubeGeometry, Vector3, type Group, type MeshStandardMaterial } from 'three'
import { candy } from './materials/candyPalette'

const BAND_COLORS = [
  candy.strawberryDeep,
  candy.candyOrange,
  candy.candyYellow,
  candy.mintRich,
  candy.candyLavender,
]

const BAND_RADIUS = 1.95
const BAND_SPACING = 3.5

const LEFT_CLOUD_PUFFS: { pos: [number, number, number]; r: number }[] = [
  { pos: [-132, 22, 68], r: 10.5 },
  { pos: [-140, 21, 64], r: 7.8 },
  { pos: [-124, 20, 72], r: 8.2 },
  { pos: [-133, 27, 66], r: 6.8 },
]

const RIGHT_CLOUD_PUFFS: { pos: [number, number, number]; r: number }[] = [
  { pos: [156, 14, 30], r: 10 },
  { pos: [164, 13, 34], r: 7.5 },
  { pos: [148, 12, 26], r: 7.8 },
  { pos: [157, 19, 29], r: 6.4 },
]

/** Sweeping translucent pastel Rainbow Frosting Arch framing the sky from Cake
 *  Mountain's shoulder across the valley toward Cupcake Academy, anchored by
 *  fluffy marshmallow cloud tufts. */
export function RainbowArch() {
  const matRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const cloudsRef = useRef<Group>(null)

  const bandGeometries = useMemo(() => {
    return BAND_COLORS.map((_, idx) => {
      const lift = idx * BAND_SPACING
      const curve = new CatmullRomCurve3(
        [
          new Vector3(-132, 22 + lift * 0.15, 68),
          new Vector3(-54, 106 + lift * 0.85, 36),
          new Vector3(28, 134 + lift, 12),
          new Vector3(104, 96 + lift * 0.85, 14),
          new Vector3(156, 14 + lift * 0.15, 30),
        ],
        false,
        'catmullrom',
        0.5,
      )
      return new TubeGeometry(curve, 72, BAND_RADIUS, 10, false)
    })
  }, [])

  useEffect(() => {
    return () => {
      for (const geo of bandGeometries) geo.dispose()
    }
  }, [bandGeometries])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    matRefs.current.forEach((mat, idx) => {
      if (!mat) return
      mat.emissiveIntensity = 0.36 + Math.sin(t * 1.1 - idx * 0.45) * 0.09
    })
    if (cloudsRef.current) {
      cloudsRef.current.position.y = Math.sin(t * 0.6) * 0.7
    }
  })

  return (
    <group>
      {bandGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial
            ref={(el) => {
              matRefs.current[idx] = el
            }}
            color={BAND_COLORS[idx]}
            emissive={BAND_COLORS[idx]}
            emissiveIntensity={0.36}
            roughness={0.25}
            transparent
            opacity={0.56}
            depthWrite={false}
          />
        </mesh>
      ))}

      <group ref={cloudsRef}>
        {[...LEFT_CLOUD_PUFFS, ...RIGHT_CLOUD_PUFFS].map((puff, i) => (
          <mesh key={i} position={puff.pos}>
            <sphereGeometry args={[puff.r, 14, 12]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? candy.cloudLight : candy.cloudPink}
              roughness={0.94}
              metalness={0}
              fog={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
