import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  Shape,
  Vector3,
  type Group,
  type Mesh,
} from 'three'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { CandyEntranceSign } from './CandyEntranceSign'
import { interactionPulseState } from './navigation'
import { playSparkleBurstSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'
import {
  candy,
  caramelMaterialProps,
  icingMaterialProps,
  frostyMaterialProps,
  cookieMaterialProps,
  candyShellMaterialProps,
} from './materials/candyPalette'
import { BlobCluster, Cherry, IcingDripTrim, Sprinkles } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Toffee Beanstalk — the Experience landmark. Restructured into an organic
// twin-vine sugar beanstalk: smoothly tapered double-helix caramel & spun-gold
// vines, sculpted sweeping mint sugar-leaves, a continuous spiraling wafer
// ramp with a seamless peppermint handrail, hanging glowing jelly-pea pods,
// and a layered blossom & cloud-icing summit crown.

const D = getDistrict('experience')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const COLLIDER_RADIUS = 12

const H = 60
const TURNS = 3.0
const HELIX_R0 = 5.4

function mainVinePoint(t: number): Vector3 {
  const a = t * TURNS * Math.PI * 2
  const r = HELIX_R0 * (1 - t * 0.78)
  return new Vector3(Math.cos(a) * r, t * H, Math.sin(a) * r)
}

function tendrilVinePoint(t: number): Vector3 {
  const a = t * TURNS * Math.PI * 2 + Math.PI
  const r = (HELIX_R0 * 0.85) * (1 - t * 0.72) + 0.65
  return new Vector3(Math.cos(a) * r, t * H * 0.96, Math.sin(a) * r)
}

/** Builds a smooth seamless tapered tube along a CatmullRomCurve3. */
function createTaperedTubeGeometry(
  curve: CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number,
): BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const P = new Vector3()
  const normal = new Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    curve.getPointAt(t, P)
    const r = radiusStart * Math.pow(1 - t * 0.85, 0.7) + radiusEnd * t
    const N = frames.normals[i]
    const B = frames.binormals[i]

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2
      const sin = Math.sin(v)
      const cos = -Math.cos(v)
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize()

      positions.push(P.x + r * normal.x, P.y + r * normal.y, P.z + r * normal.z)
      uvs.push(j / radialSegments, t)
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j
      const b = (i + 1) * (radialSegments + 1) + j
      const c = (i + 1) * (radialSegments + 1) + (j + 1)
      const d = i * (radialSegments + 1) + (j + 1)
      indices.push(a, b, d, b, c, d)
    }
  }

  const geo = new BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.computeVertexNormals()
  return geo
}

/** Sculpted mint sugar-leaf geometry (curved teardrop blade with beveled rim). */
function createSugarLeafGeometry(): ExtrudeGeometry {
  const shape = new Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(1.2, 1.4, 3.8, 1.8, 6.2, 0.2)
  shape.bezierCurveTo(3.9, -1.6, 1.3, -1.3, 0, 0)

  const geo = new ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.14,
    bevelSegments: 3,
    curveSegments: 18,
  })
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted rounded blossom petal geometry for the summit crown. */
function createPetalGeometry(): ExtrudeGeometry {
  const shape = new Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(1.6, 1.4, 2.2, 3.6, 0, 5.2)
  shape.bezierCurveTo(-2.2, 3.6, -1.6, 1.4, 0, 0)

  const geo = new ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.22,
    bevelSegments: 3,
    curveSegments: 16,
  })
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

export function ToffeeBeanstalk() {
  const moteRefs = useRef<(Mesh | null)[]>([])
  const crownRef = useRef<Group>(null)
  const stalkRef = useRef<Group>(null)
  const petalDropRefs = useRef<(Mesh | null)[]>([])
  const petalSeeds = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        return {
          a,
          r: 2.5 + (i % 4) * 1.9,
          delay: (i % 5) * 0.14,
          fallSpeed: 9.5 + (i % 3) * 2.4,
          color:
            i % 3 === 0
              ? candy.strawberry
              : i % 3 === 1
                ? candy.candyOrange
                : candy.candyYellow,
        }
      }),
    [],
  )

  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS, { solidRadius: 6.2 })
    return () => {
      unregisterStructureCollider(id)
      document.body.style.cursor = ''
    }
  }, [])

  const handleBeanstalkClick = (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.beanstalkAt = performance.now()
    playSparkleBurstSound()
    useChocoStore.getState().showToast('Toffee Beanstalk breeze!')
  }

  const { mainTubeGeo, tendrilTubeGeo, railCurve, leafGeo, petalGeo, leaves, pods, steps, roots, crownPos } = useMemo(() => {
    const mainPts: Vector3[] = []
    const tendrilPts: Vector3[] = []
    const railPts: Vector3[] = []

    for (let i = 0; i <= 72; i++) {
      const t = i / 72
      const mp = mainVinePoint(t)
      mainPts.push(mp)
      tendrilPts.push(tendrilVinePoint(t))

      const a = t * TURNS * Math.PI * 2
      const helixR = HELIX_R0 * (1 - t * 0.78)
      const trunkR = 2.4 * Math.pow(1 - t * 0.85, 0.7) + 0.55
      const outerR = helixR + trunkR + 2.4
      railPts.push(new Vector3(Math.cos(a) * outerR, t * H + 1.35, Math.sin(a) * outerR))
    }

    const mainCurve = new CatmullRomCurve3(mainPts)
    const tendrilCurve = new CatmullRomCurve3(tendrilPts)
    const rCurve = new CatmullRomCurve3(railPts)

    const mTube = createTaperedTubeGeometry(mainCurve, 84, 14, 2.35, 0.6)
    const tTube = createTaperedTubeGeometry(tendrilCurve, 84, 10, 1.05, 0.28)
    const lGeo = createSugarLeafGeometry()
    const pGeo = createPetalGeometry()

    const leafData = [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86].map((t, idx) => {
      const p = mainVinePoint(t)
      const a = t * TURNS * Math.PI * 2 + (idx % 2 === 0 ? 0.5 : 2.6)
      const scale = 1.25 - t * 0.45
      return {
        pos: [p.x, p.y, p.z] as [number, number, number],
        rotY: -a,
        tiltZ: 0.22 + (idx % 3) * 0.08,
        scale,
        color: idx % 3 === 0 ? candy.mintRich : idx % 3 === 1 ? candy.mintDeep : candy.candyGreen,
      }
    })

    const podData = [0.24, 0.46, 0.67, 0.82].map((t, idx) => {
      const p = tendrilVinePoint(t)
      const a = t * TURNS * Math.PI * 2 + Math.PI + 0.4
      const out = 2.5
      return {
        stemTop: [p.x, p.y, p.z] as [number, number, number],
        pos: [p.x + Math.cos(a) * out, p.y - 1.8, p.z + Math.sin(a) * out] as [number, number, number],
        rotY: -a,
        peaColor: [candy.candyYellow, candy.candyTeal, candy.candyPink, candy.candyOrange][idx],
        shellColor: [candy.mintRich, candy.strawberryDeep, candy.candyPurple, candy.mintDeep][idx],
      }
    })

    const stepCount = 96
    const stepData = Array.from({ length: stepCount }, (_, i) => {
      const t = i / (stepCount - 1)
      const a = t * TURNS * Math.PI * 2
      const helixR = HELIX_R0 * (1 - t * 0.78)
      const trunkR = 2.4 * Math.pow(1 - t * 0.85, 0.7) + 0.55
      const treadR = helixR + trunkR + 1.1
      return {
        pos: [Math.cos(a) * treadR, t * H, Math.sin(a) * treadR] as [number, number, number],
        rotY: -a,
        post: i % 4 === 0,
      }
    })

    const rootCurves = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.25
      const p0 = new Vector3(Math.cos(a) * 4.4, 2.2, Math.sin(a) * 4.4)
      const p1 = new Vector3(Math.cos(a + 0.14) * 7.6, 0.7, Math.sin(a + 0.14) * 7.6)
      const p2 = new Vector3(Math.cos(a + 0.05) * 10.6, -0.8, Math.sin(a + 0.05) * 10.6)
      return new CatmullRomCurve3([p0, p1, p2])
    })

    return {
      mainTubeGeo: mTube,
      tendrilTubeGeo: tTube,
      railCurve: rCurve,
      leafGeo: lGeo,
      petalGeo: pGeo,
      leaves: leafData,
      pods: podData,
      steps: stepData,
      roots: rootCurves,
      crownPos: mainVinePoint(1),
    }
  }, [])

  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    const age = (performance.now() - interactionPulseState.beanstalkAt) / 1000
    const swayActive = age >= 0 && age < 2.6
    moteRefs.current.forEach((mote, i) => {
      if (!mote) return
      const a = i * 2.1 + now * 0.5
      const frac = 0.1 + (i / 12) * 0.72
      const rr = 8.2 - frac * 5.2
      mote.position.set(
        Math.cos(a) * rr,
        5 + frac * (H - 8) + Math.sin(now * 1.9 + i) * 0.75,
        Math.sin(a) * rr,
      )
    })
    if (crownRef.current) {
      crownRef.current.rotation.y = Math.sin(now * 0.35) * 0.12 + (swayActive ? Math.sin(age * 11) * Math.exp(-age * 1.7) * 0.38 : 0)
    }
    if (stalkRef.current) {
      if (swayActive) {
        const amp = Math.exp(-age * 1.75) * 0.065
        stalkRef.current.rotation.z = Math.sin(age * 9.5) * amp
        stalkRef.current.rotation.x = Math.cos(age * 7.8) * amp * 0.6
      } else {
        stalkRef.current.rotation.set(0, 0, 0)
      }
    }
    for (let i = 0; i < petalDropRefs.current.length; i++) {
      const m = petalDropRefs.current[i]
      if (!m) continue
      const s = petalSeeds[i]
      const local = age - s.delay
      const falling = local > 0 && local < 3.0
      m.visible = falling
      if (!falling) continue
      const ang = s.a + local * 1.4
      const rad = s.r + local * 2.2
      m.position.set(
        crownPos.x + Math.cos(ang) * rad,
        Math.max(1.4, H + 1.5 - local * s.fallSpeed),
        crownPos.z + Math.sin(ang) * rad,
      )
      m.rotation.set(local * 3.8 + i, local * 2.6, local * 4.4)
      m.scale.setScalar(Math.max(0.01, 1 - local / 3.0))
    }
  })

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* lush mint-frosted earth mound & cookie base */}
      <mesh position={[0, -0.6, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[9.2, 11.4, 3.2, 32]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <mesh position={[0, 1.0, 0]} receiveShadow>
        <cylinderGeometry args={[8.6, 8.8, 0.52, 32]} />
        <meshStandardMaterial {...icingMaterialProps(candy.mint)} />
      </mesh>
      <IcingDripTrim points={circleRimPoints(8.8, 28)} y={1.12} beadRadius={0.4} droop={0.85} color={candy.cream} />

      {/* organic curved toffee roots gripping the earth */}
      {roots.map((rc, i) => (
        <mesh key={i} castShadow receiveShadow>
          <tubeGeometry args={[rc, 16, 0.85 - (i % 2) * 0.15, 10, false]} />
          <meshStandardMaterial {...caramelMaterialProps(i % 2 ? candy.toffee : candy.caramelDeep)} />
        </mesh>
      ))}
      <Sprinkles count={95} area={8.2} y={1.32} seed={12} length={0.7} thickness={0.16} />

      {/* orbiting golden sugar fireflies */}
      {Array.from({ length: 12 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            moteRefs.current[i] = el
          }}
        >
          <sphereGeometry args={[0.28, 10, 8]} />
          <meshStandardMaterial color={candy.goldBright} emissive={candy.goldBright} emissiveIntensity={1.55} roughness={0.25} />
        </mesh>
      ))}

      {/* smooth double-helix vines & clickable swaying stalk */}
      <group
        ref={stalkRef}
        onClick={handleBeanstalkClick}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      >
      <mesh geometry={mainTubeGeo} castShadow receiveShadow>
        <meshStandardMaterial {...caramelMaterialProps(candy.toffee)} />
      </mesh>
      <mesh geometry={tendrilTubeGeo} castShadow receiveShadow>
        <meshStandardMaterial {...candyShellMaterialProps(candy.gold)} />
      </mesh>

      {/* continuous spiraling wafer ramp + piped peppermint handrail */}
      {steps.map((s, i) => (
        <group key={i} position={s.pos} rotation={[0, s.rotY, 0]}>
          <mesh position={[0, -0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.9, 0.42, 1.35]} />
            <meshStandardMaterial {...cookieMaterialProps(i % 2 === 0 ? candy.graham : candy.caramel)} />
          </mesh>
          {s.post && (
            <mesh position={[1.3, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.12, 1.7, 8]} />
              <meshStandardMaterial {...icingMaterialProps(candy.candyRed)} />
            </mesh>
          )}
        </group>
      ))}
      <mesh castShadow>
        <tubeGeometry args={[railCurve, 120, 0.14, 8, false]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>

      {/* sweeping sculpted sugar-leaves */}
      {leaves.map((leaf, i) => (
        <group key={i} position={leaf.pos} rotation={[0, leaf.rotY, leaf.tiltZ]} scale={leaf.scale}>
          <mesh geometry={leafGeo} castShadow receiveShadow>
            <meshStandardMaterial {...frostyMaterialProps(leaf.color)} side={DoubleSide} />
          </mesh>
          {/* glowing sugar-dew pearl on leaf */}
          <mesh position={[4.6, 0.38, 0.1]}>
            <sphereGeometry args={[0.24, 10, 8]} />
            <meshStandardMaterial color={candy.cream} emissive={candy.candyYellow} emissiveIntensity={0.65} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* hanging glowing jelly-pea pods attached by caramel stems */}
      {pods.map((pod, i) => {
        const stemCurve = new CatmullRomCurve3([
          new Vector3(...pod.stemTop),
          new Vector3((pod.stemTop[0] + pod.pos[0]) / 2, pod.stemTop[1] + 0.4, (pod.stemTop[2] + pod.pos[2]) / 2),
          new Vector3(pod.pos[0], pod.pos[1] + 1.5, pod.pos[2]),
        ])
        return (
          <group key={i}>
            <mesh castShadow>
              <tubeGeometry args={[stemCurve, 10, 0.16, 8, false]} />
              <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} />
            </mesh>
            <group position={pod.pos} rotation={[0, pod.rotY, 0]}>
              {/* split pod shell cradle */}
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <capsuleGeometry args={[1.25, 2.2, 8, 16,]} />
                <meshStandardMaterial {...frostyMaterialProps(pod.shellColor)} />
              </mesh>
              <mesh position={[0, 0.2, 0.95]} rotation={[0, 0, Math.PI / 2]}>
                <capsuleGeometry args={[0.78, 1.85, 8, 12]} />
                <meshStandardMaterial color={candy.chocolateDeep} roughness={0.6} />
              </mesh>
              {/* glowing candied jelly peas nested inside */}
              {[-0.85, 0, 0.85].map((px, k) => (
                <mesh key={k} position={[px, 0.12, 1.05]}>
                  <sphereGeometry args={[0.48, 12, 10]} />
                  <meshStandardMaterial
                    color={pod.peaColor}
                    emissive={pod.peaColor}
                    emissiveIntensity={1.25}
                    roughness={0.22}
                  />
                </mesh>
              ))}
            </group>
          </group>
        )
      })}

      {/* grand layered blossom & cloud-icing summit crown */}
      <group ref={crownRef} position={[crownPos.x, H + 1.4, crownPos.z]}>
        {/* cloud-icing collar floating around the blossom */}
        <BlobCluster position={[0, -0.8, 0]} baseRadius={2.6} satelliteCount={7} spread={1.2} colors={[candy.cloudLight, candy.cloudPink]} materialKind="frosty" seed={4} />
        {/* outer petal ring */}
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <group key={i} rotation={[0, a, 0]}>
              <mesh geometry={petalGeo} position={[0, 0.2, 1.2]} rotation={[-0.38, 0, 0]} castShadow>
                <meshStandardMaterial {...frostyMaterialProps(i % 2 === 0 ? candy.strawberryDeep : candy.candyOrange)} side={DoubleSide} />
              </mesh>
            </group>
          )
        })}
        {/* inner golden stamen dome + cherry finial */}
        <mesh position={[0, 1.2, 0]} castShadow>
          <sphereGeometry args={[2.1, 18, 14]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyYellow)} />
        </mesh>
        <BlobCluster position={[0, 2.2, 0]} baseRadius={1.35} satelliteCount={6} spread={0.75} colors={[candy.candyYellow, candy.goldBright]} materialKind="candyShell" seed={5} />
        <Cherry radius={0.78} position={[0, 4.1, 0]} />
      </group>
      </group>

      {/* Falling pastel blossom petals triggered on click */}
      {petalSeeds.map((s, i) => (
        <mesh
          key={`pt-${i}`}
          ref={(el) => {
            petalDropRefs.current[i] = el
          }}
          visible={false}
        >
          <circleGeometry args={[0.72, 8]} />
          <meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={0.45} side={DoubleSide} />
        </mesh>
      ))}

      <CandyEntranceSign label="EXPERIENCE · BEANSTALK" position={[-5.2, 1.0, -9.2]} rotationY={Math.PI + 0.55} postColor={candy.candyYellow} />
    </group>
  )
}
