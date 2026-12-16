import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { projects } from '../../../content/projects'
import { DioramaPedestal } from '../../../scene/preview/GlassSphere'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import {
  HARBOUR_CENTER,
  ISLAND_RADIUS,
  MOUNTAIN_CENTER,
  MOUNTAIN_PEAK_HEIGHT,
  SPAWN_POINT,
} from '../islandConfig'
import { districts, ambientLandmarks } from '../districtLayout'
import { riverCurve } from '../riverPath'
import { bridges } from '../bridgeLayout'
import { islandOutline } from '../terrainHeight'
import { candy } from '../materials/candyPalette'

const BASE_SCALE = 1.05 / ISLAND_RADIUS
const GROUND_Y = -0.44

export function ChocoIslandPreview() {
  const reducedMotion = usePrefersReducedMotion()
  const balloonsRef = useRef<THREE.Group>(null)
  const windmillBladesRef = useRef<THREE.Group>(null)

  const { scale, islandGeo, riverGeo } = useMemo(() => {
    const outline = islandOutline(64)
    let maxR = 1
    for (const [ox, oz] of outline) {
      const r = Math.hypot(ox, oz)
      if (r > maxR) maxR = r
    }
    // Keep the widest peninsula cleanly inside the 1.28 ocean rim
    const s = Math.min(BASE_SCALE, 1.14 / maxR)

    const shape = new THREE.Shape()
    outline.forEach(([ox, oz], idx) => {
      const px = ox * s
      const py = -oz * s
      if (idx === 0) shape.moveTo(px, py)
      else shape.lineTo(px, py)
    })
    shape.closePath()

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.014,
      bevelThickness: 0.012,
    })
    extrudeGeo.rotateX(-Math.PI / 2)

    const riverPts: THREE.Vector3[] = []
    const steps = 36
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 0.88
      const p = riverCurve.getPointAt(t)
      const yOffset = Math.max(0.056, p.y * s + 0.052)
      riverPts.push(new THREE.Vector3(p.x * s, yOffset, p.z * s))
    }
    const rCurve = new THREE.CatmullRomCurve3(riverPts)
    const rGeo = new THREE.TubeGeometry(rCurve, 40, 0.036, 8, false)

    return { scale: s, islandGeo: extrudeGeo, riverGeo: rGeo }
  }, [])

  const candyTrees = useMemo(() => {
    const palette = [
      candy.strawberry,
      candy.mintDeep,
      candy.candyLavender,
      candy.candyYellow,
      candy.candyPink,
    ]
    return [
      [-115, -18],
      [-55, -105],
      [25, -45],
      [115, 38],
      [28, 128],
      [-155, -90],
      [125, -125],
    ].map(([tx, tz], i) => ({
      pos: [tx * scale, 0.055, tz * scale] as [number, number, number],
      color: palette[i % palette.length],
    }))
  }, [scale])

  useFrame(({ clock }, delta) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (balloonsRef.current) {
      balloonsRef.current.children.forEach((b, idx) => {
        b.position.y = 0.72 + idx * 0.1 + Math.sin(t * 1.4 + idx * 1.8) * 0.05
      })
    }
    if (windmillBladesRef.current) {
      windmillBladesRef.current.rotation.z -= delta * 0.9
    }
  })

  const [mx, mz] = MOUNTAIN_CENTER
  const peakH = MOUNTAIN_PEAK_HEIGHT * scale

  return (
    <>
      <Sparkles
        count={24}
        scale={[1.9, 1.8, 1.9]}
        size={1.6}
        speed={0.28}
        opacity={0.65}
        color={candy.skyPink}
      />

      <group position={[0, GROUND_Y, 0]}>
        <DioramaPedestal
          topColor={candy.chocolate}
          bandColor={candy.caramel}
          glowColor={candy.candyPink}
        />

        {/* Turquoise candy ocean */}
        <mesh position={[0, 0.015, 0]}>
          <cylinderGeometry args={[1.28, 1.3, 0.03, 40]} />
          <meshStandardMaterial color={candy.ocean} roughness={0.22} />
        </mesh>

        {/* Real lobed Bonbon Isle landmass */}
        <mesh geometry={islandGeo} position={[0, 0.018, 0]}>
          <meshStandardMaterial color={candy.vanilla} roughness={0.75} />
        </mesh>

        {/* Winding chocolate cascade & river */}
        <mesh geometry={riverGeo} scale={[1, 0.55, 1]}>
          <meshPhysicalMaterial color={candy.chocolate} roughness={0.14} clearcoat={1} />
        </mesh>

        {/* Auto-placed wafer bridges */}
        {bridges.map((bridge, idx) => (
          <mesh
            key={idx}
            position={[bridge.x * scale, 0.072, bridge.z * scale]}
            rotation={[0, bridge.yaw, 0]}
          >
            <boxGeometry args={[bridge.width * scale * 1.4, 0.025, bridge.length * scale * 0.9]} />
            <meshStandardMaterial color={candy.graham} roughness={0.6} />
          </mesh>
        ))}

        {/* Stacked Cake Mountain + Cherry summit */}
        <group position={[mx * scale, 0.05, mz * scale]}>
          <mesh position={[0, peakH * 0.25, 0]}>
            <cylinderGeometry args={[0.21, 0.31, peakH * 0.5, 20]} />
            <meshStandardMaterial color={candy.strawberry} roughness={0.6} />
          </mesh>
          <mesh position={[0, peakH * 0.62, 0]}>
            <cylinderGeometry args={[0.13, 0.2, peakH * 0.36, 20]} />
            <meshStandardMaterial color={candy.vanilla} roughness={0.5} />
          </mesh>
          <mesh position={[0, peakH * 0.88, 0]}>
            <cylinderGeometry args={[0.07, 0.12, peakH * 0.22, 16]} />
            <meshStandardMaterial color={candy.cream} roughness={0.45} />
          </mesh>
          <mesh position={[0, peakH * 1.03, 0]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial color={candy.candyRed} roughness={0.2} />
          </mesh>
        </group>

        {/* Arrival Station on East shore */}
        <group position={[SPAWN_POINT[0] * scale, 0.055, SPAWN_POINT[1] * scale]}>
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[0.14, 0.1, 0.1]} />
            <meshStandardMaterial color={candy.gingerbread} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <coneGeometry args={[0.095, 0.07, 4]} />
            <meshStandardMaterial color={candy.candyRed} roughness={0.45} />
          </mesh>
        </group>

        {/* Interactive District Landmarks at their true coordinates */}
        {districts.map((d) => {
          const lx = d.position[0] * scale
          const lz = d.position[1] * scale

          if (d.id === 'contact') {
            // Candy Castle
            return (
              <group key={d.id} position={[lx, 0.055, lz]}>
                <mesh position={[0, 0.08, 0]}>
                  <boxGeometry args={[0.18, 0.16, 0.14]} />
                  <meshStandardMaterial color={candy.cream} roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <coneGeometry args={[0.06, 0.13, 10]} />
                  <meshStandardMaterial color={candy.candyPink} roughness={0.35} />
                </mesh>
                <mesh position={[-0.08, 0.18, 0.02]}>
                  <coneGeometry args={[0.04, 0.1, 10]} />
                  <meshStandardMaterial color={candy.candyPurple} roughness={0.35} />
                </mesh>
                <mesh position={[0.08, 0.18, 0.02]}>
                  <coneGeometry args={[0.04, 0.1, 10]} />
                  <meshStandardMaterial color={candy.candyBlue} roughness={0.35} />
                </mesh>
              </group>
            )
          }

          if (d.id === 'education') {
            // Cupcake Academy
            return (
              <group key={d.id} position={[lx, 0.055, lz]}>
                <mesh position={[0, 0.05, 0]}>
                  <cylinderGeometry args={[0.09, 0.075, 0.1, 12]} />
                  <meshStandardMaterial color={candy.candyLavender} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.11, 0]}>
                  <sphereGeometry args={[0.09, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color={candy.strawberry} roughness={0.38} />
                </mesh>
                <mesh position={[0, 0.2, 0]}>
                  <sphereGeometry args={[0.026, 8, 8]} />
                  <meshStandardMaterial color={candy.candyRed} />
                </mesh>
              </group>
            )
          }

          if (d.id === 'skills') {
            // Toffee Tinker's Workshop
            return (
              <group key={d.id} position={[lx, 0.055, lz]}>
                <mesh position={[0, 0.065, 0]}>
                  <boxGeometry args={[0.17, 0.13, 0.12]} />
                  <meshStandardMaterial color={candy.chocolateMilk} roughness={0.6} />
                </mesh>
                {[-0.04, 0.04].map((sx, i) => (
                  <mesh key={i} position={[sx, 0.16, -0.01]}>
                    <cylinderGeometry args={[0.018, 0.022, 0.08, 8]} />
                    <meshStandardMaterial color={candy.toffee} roughness={0.4} />
                  </mesh>
                ))}
              </group>
            )
          }

          if (d.id === 'experience') {
            // Toffee Beanstalk
            return (
              <group key={d.id} position={[lx, 0.055, lz]}>
                <mesh position={[0, 0.14, 0]}>
                  <cylinderGeometry args={[0.03, 0.05, 0.28, 8]} />
                  <meshStandardMaterial color={candy.candyGreen} roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.29, 0]}>
                  <sphereGeometry args={[0.055, 10, 10]} />
                  <meshStandardMaterial color={candy.goldBright} roughness={0.35} />
                </mesh>
              </group>
            )
          }

          if (d.id === 'project') {
            // Project Harbour + galleons (one per entry in projects.ts)
            const [hx, hz] = HARBOUR_CENTER
            return (
              <group key={d.id} position={[hx * scale, 0.04, hz * scale]}>
                <mesh position={[0, 0.025, -0.08]}>
                  <boxGeometry args={[0.13, 0.035, 0.22]} />
                  <meshStandardMaterial color={candy.graham} roughness={0.6} />
                </mesh>
                {projects.map((p, idx) => (
                  <group
                    key={p.title}
                    position={[(idx - (projects.length - 1) / 2) * 0.13, 0.025, -0.2]}
                  >
                    <mesh>
                      <boxGeometry args={[0.06, 0.035, 0.12]} />
                      <meshStandardMaterial color={candy.gingerbread} roughness={0.5} />
                    </mesh>
                    <mesh position={[0, 0.06, 0]}>
                      <boxGeometry args={[0.014, 0.095, 0.07]} />
                      <meshStandardMaterial
                        color={idx % 2 === 0 ? candy.candyPink : candy.candyBlue}
                        roughness={0.4}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            )
          }

          // Gingerbread Village ('about')
          return (
            <group key={d.id} position={[lx, 0.055, lz]}>
              <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[0.13, 0.1, 0.11]} />
                <meshStandardMaterial color={candy.gingerbread} roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.125, 0]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[0.1, 0.075, 4]} />
                <meshStandardMaterial color={candy.strawberry} roughness={0.45} />
              </mesh>
            </group>
          )
        })}

        {/* Candy Windmill */}
        {ambientLandmarks.map((a) => (
          <group key={a.id} position={[a.position[0] * scale, 0.055, a.position[1] * scale]}>
            <mesh position={[0, 0.085, 0]}>
              <cylinderGeometry args={[0.035, 0.055, 0.17, 10]} />
              <meshStandardMaterial color={candy.caramel} roughness={0.55} />
            </mesh>
            <group ref={windmillBladesRef} position={[0, 0.15, 0.045]}>
              <mesh>
                <boxGeometry args={[0.16, 0.022, 0.01]} />
                <meshStandardMaterial color={candy.cream} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.022, 0.16, 0.01]} />
                <meshStandardMaterial color={candy.candyPink} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Cotton-Candy Trees */}
        {candyTrees.map((t, i) => (
          <group key={i} position={t.pos}>
            <mesh position={[0, 0.035, 0]}>
              <cylinderGeometry args={[0.012, 0.018, 0.07, 6]} />
              <meshStandardMaterial color={candy.gingerbreadDeep} />
            </mesh>
            <mesh position={[0, 0.088, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial color={t.color} roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* Drifting Candy Balloons */}
        <group ref={balloonsRef}>
          {[
            [-0.55, 0.72, -0.2],
            [0.48, 0.82, -0.35],
            [0.35, 0.76, 0.42],
          ].map(([bx, by, bz], idx) => (
            <mesh key={idx} position={[bx, by, bz]}>
              <sphereGeometry args={[0.06, 10, 10]} />
              <meshStandardMaterial
                color={[candy.candyPink, candy.candyBlue, candy.candyYellow][idx]}
                roughness={0.35}
              />
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}
