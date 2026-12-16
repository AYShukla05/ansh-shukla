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
  { pos: [-118, 26, 108], r: 10 },
  { pos: [-126, 25, 104], r: 7.5 },
  { pos: [-110, 24, 112], r: 8 },
  { pos: [-119, 31, 106], r: 6.5 },
]

const RIGHT_CLOUD_PUFFS: { pos: [number, number, number]; r: number }[] = [
  { pos: [132, 18, 62], r: 9.5 },
  { pos: [140, 17, 66], r: 7.2 },
  { pos: [124, 16, 58], r: 7.5 },
  { pos: [133, 23, 61], r: 6.2 },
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
          new Vector3(-118, 22 + lift * 0.15, 108),
          new Vector3(-62, 104 + lift * 0.85, 88),
          new Vector3(10, 134 + lift, 68),
          new Vector3(78, 98 + lift * 0.85, 62),
          new Vector3(132, 14 + lift * 0.15, 62),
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
      mat.emissiveIntensity = 0.28 + Math.sin(t * 1.1 - idx * 0.45) * 0.09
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
            emissiveIntensity={0.3}
            roughness={0.25}
            transparent
            opacity={0.46}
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
