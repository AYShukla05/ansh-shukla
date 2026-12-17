import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ExtrudeGeometry, Shape, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerSolidCircles, registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { CandyEntranceSign } from './CandyEntranceSign'
import { createSwirlTexture } from './materials/proceduralTextures'
import { interactionPulseState } from './navigation'
import { playChimneyPuffSound } from './chocoAudio'
import { useChocoStore } from './chocoStore'
import {
  candy,
  cookieMaterialProps,
  icingMaterialProps,
  candyShellMaterialProps,
  frostyMaterialProps,
  caramelMaterialProps,
  waffleMaterialProps,
  candyStripeMaterialProps,
} from './materials/candyPalette'
import {
  ArchWindow,
  BlobCluster,
  Bunting,
  Cherry,
  GumdropRow,
  IcingDripTrim,
  CandyStripePost,
  ScallopEdge,
  SwirlCone,
} from './materials/detailKit'
import { circleRimPoints, rectPerimeterPoints } from './materials/trimPoints'

// Gingerbread Village — the About landmark. A cosy hamlet around a mint-icing
// green: a central BAKERY with a domed brick oven and a steaming chimney, four
// gingerbread cottages with iced dripping roofs and glowing windows, a couple
// of candy market stalls, candy-cane lamp posts with glowing gumdrop lanterns,
// bunting overhead, and a piped-icing kerb round the whole green. Brought up to
// the Candy Castle's detail bar — a real focal structure plus layered dressing,
// not just three plain cottages.

const D = getDistrict('about')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const COLLIDER_RADIUS = 20

function Cottage({
  position,
  rotation = 0,
  w = 7,
  d = 6,
  h = 5,
  body = candy.gingerbread,
  roof = candy.strawberryDeep,
}: {
  position: [number, number, number]
  rotation?: number
  w?: number
  d?: number
  h?: number
  body?: string
  roof?: string
}) {
  const eave = useMemo<[number, number][]>(() => rectPerimeterPoints(w + 0.6, d + 0.6, 0.7), [w, d])
  const ridgeH = h + Math.min(w, d) * 0.55
  const gableGeo = useMemo(() => {
    const s = new Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(0, ridgeH - h)
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
    g.translate(0, 0, -d / 2)
    g.computeVertexNormals()
    return g
  }, [w, d, h, ridgeH])
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* dough body */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial {...cookieMaterialProps(body)} />
      </mesh>
      {/* true triangular gable prism closing roof eaves seamlessly */}
      <mesh geometry={gableGeo} position={[0, h, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...cookieMaterialProps(body)} />
      </mesh>
      {/* two roof slabs meeting at a ridge */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[(s * w) / 4, (h + ridgeH) / 2, 0]}
          rotation={[0, 0, (s * -Math.atan2(ridgeH - h, w / 2)) || 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[Math.hypot(w / 2, ridgeH - h) + 0.6, 0.5, d + 1.4]} />
          <meshStandardMaterial {...frostyMaterialProps(roof)} />
        </mesh>
      ))}
      {/* thick icing along both eaves + the ridge */}
      <IcingDripTrim points={eave.map(([x, z]) => [x, z])} y={h + 0.1} beadRadius={0.34} droop={0.7} />
      <IcingDripTrim
        points={Array.from({ length: 14 }, (_, i) => [-w / 2 + (i / 13) * w, 0])}
        y={ridgeH}
        beadRadius={0.32}
        droop={0.4}
      />
      {/* gumdrop roof dots */}
      <GumdropRow points={Array.from({ length: 6 }, (_, i) => [-w / 2 + 0.8 + (i / 5) * (w - 1.6), -d / 2 - 0.4])} y={h + (ridgeH - h) * 0.4} radius={0.28} />
      {/* door with candy-cane posts */}
      <mesh position={[0, 1.7, d / 2 + 0.05]} castShadow>
        <boxGeometry args={[1.8, 3.4, 0.3]} />
        <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} />
      </mesh>
      <CandyStripePost height={3.8} radius={0.18} position={[-1.1, 0, d / 2 + 0.1]} />
      <CandyStripePost height={3.8} radius={0.18} position={[1.1, 0, d / 2 + 0.1]} />
      <mesh position={[0, 3.9, d / 2 + 0.1]} castShadow>
        <sphereGeometry args={[0.4, 12, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
      {/* front windows */}
      <ArchWindow position={[-w / 2 + 1.4, 2.6, d / 2 + 0.06]} axis="z" dir={1} width={1.1} height={1.7} />
      <ArchWindow position={[w / 2 - 1.4, 2.6, d / 2 + 0.06]} axis="z" dir={1} width={1.1} height={1.7} />
      {/* candy-button studs on the front wall */}
      {[
        [-w / 2 + 0.7, 4], [w / 2 - 0.7, 4], [-w / 2 + 0.7, 1.2], [w / 2 - 0.7, 1.2], [0, 4.4],
      ].map(([x, y], i) => (
        <mesh key={i} position={[x, y, d / 2 + 0.06]} castShadow>
          <sphereGeometry args={[0.24, 10, 9]} />
          <meshStandardMaterial {...candyShellMaterialProps([candy.candyTeal, candy.candyYellow, candy.candyRed, candy.candyBlue, candy.mintRich][i])} />
        </mesh>
      ))}
      {/* chimney + soft smoke puff */}
      <mesh position={[w / 2 - 1.6, ridgeH + 0.4, -d / 4]} castShadow>
        <boxGeometry args={[1, 2.2, 1]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      <BlobCluster position={[w / 2 - 1.6, ridgeH + 2.4, -d / 4]} baseRadius={0.8} satelliteCount={4} spread={0.7} colors={[candy.cloudLight, candy.cloudPink]} seed={3} castShadow={false} />
    </group>
  )
}

// --- the central bakery: gingerbread hall + domed brick oven + chimney -------
function Bakery() {
  const lollyRef = useRef<Group>(null)
  const puffRefs = useRef<Array<Mesh | null>>([])
  const puffSeeds = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        delay: i * 0.08,
        dx: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 3) * 0.45) + 0.5,
        dz: ((i % 3) - 1) * 0.65,
        pink: i % 2 === 1,
      })),
    [],
  )
  const swirlTex = useMemo(() => createSwirlTexture(candy.strawberryRich), [])
  const w = 11
  const d = 8.5
  const h = 6.5
  const ridgeH = h + 4.2
  const eave = useMemo<[number, number][]>(() => rectPerimeterPoints(w + 0.8, d + 0.8, 0.7), [])
  const bakeryGableGeo = useMemo(() => {
    const s = new Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(0, ridgeH - h)
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
    g.translate(0, 0, -d / 2)
    g.computeVertexNormals()
    return g
  }, [w, d, h, ridgeH])

  useFrame((_, delta) => {
    const age = (performance.now() - interactionPulseState.bakeryAt) / 1000
    const boost = age >= 0 && age < 2.2 ? Math.exp(-age * 1.8) * 6.5 : 0
    if (lollyRef.current) lollyRef.current.rotation.y += delta * (0.9 + boost)
    for (let i = 0; i < puffRefs.current.length; i++) {
      const m = puffRefs.current[i]
      if (!m) continue
      const s = puffSeeds[i]
      const local = age - s.delay
      const active = local > 0 && local < 1.9
      m.visible = active
      if (!active) continue
      const p = local / 1.9
      m.position.set(-w / 2 - 0.4 + s.dx * local, 10.0 + local * 4.4, 0.5 + s.dz * local)
      m.scale.setScalar(0.55 + p * 1.15)
      const mat = m.material as MeshStandardMaterial
      mat.opacity = Math.sin(p * Math.PI) * 0.78
    }
  })

  const handleBakeryClick = (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 5) return
    e.stopPropagation()
    interactionPulseState.bakeryAt = performance.now()
    playChimneyPuffSound()
    useChocoStore.getState().showToast('Fresh gingerbread from the bakery!')
  }

  return (
    <group
      position={[0, 0.8, -4]}
      onClick={handleBakeryClick}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      {puffSeeds.map((s, i) => (
        <mesh
          key={`bp-${i}`}
          ref={(el) => {
            puffRefs.current[i] = el
          }}
          visible={false}
        >
          <sphereGeometry args={[0.95, 10, 8]} />
          <meshStandardMaterial
            color={s.pink ? candy.strawberry : candy.cloudLight}
            emissive={s.pink ? candy.candyPink : candy.cream}
            emissiveIntensity={s.pink ? 0.35 : 0.15}
            transparent
            opacity={0.6}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* dough hall + chocolate half-timbered corner framing */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {[
        [-w / 2 - 0.04, -d / 2 - 0.04],
        [w / 2 + 0.04, -d / 2 - 0.04],
        [-w / 2 - 0.04, d / 2 + 0.04],
        [w / 2 + 0.04, d / 2 + 0.04],
      ].map(([tx, tz], i) => (
        <mesh key={i} position={[tx, h / 2, tz]} castShadow>
          <boxGeometry args={[0.62, h + 0.1, 0.62]} />
          <meshStandardMaterial {...icingMaterialProps(candy.chocolateMilk)} />
        </mesh>
      ))}
      {/* waffle-lattice band round the middle */}
      <mesh position={[0, h * 0.5, 0]} castShadow>
        <boxGeometry args={[w + 0.3, 1.4, d + 0.3]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
      </mesh>
      {/* true triangular gable prism + twin roof slabs */}
      <mesh geometry={bakeryGableGeo} position={[0, h, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 4, (h + ridgeH) / 2, 0]} rotation={[0, 0, s * -Math.atan2(ridgeH - h, w / 2)]} castShadow receiveShadow>
          <boxGeometry args={[Math.hypot(w / 2, ridgeH - h) + 0.8, 0.55, d + 1.8]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.strawberryRich)} />
        </mesh>
      ))}
      <IcingDripTrim points={eave} y={h + 0.15} beadRadius={0.42} droop={1} />
      <IcingDripTrim points={Array.from({ length: 16 }, (_, i) => [-w / 2 + (i / 15) * w, 0])} y={ridgeH} beadRadius={0.36} droop={0.5} />
      <GumdropRow points={Array.from({ length: 9 }, (_, i) => [-w / 2 + 1 + (i / 8) * (w - 2), -d / 2 - 0.5])} y={h + 1.4} radius={0.34} />

      {/* big glowing display window + door under a candy-stripe awning */}
      <ArchWindow position={[-2.6, 3, d / 2 + 0.08]} axis="z" dir={1} width={3.4} height={4} />
      <mesh position={[3, 2.4, d / 2 + 0.06]} castShadow>
        <boxGeometry args={[2.4, 4.8, 0.35]} />
        <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[0, 5.4, d / 2 + 1.5]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[w - 1, 0.3, 3.4]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberryDeep, 10)} />
      </mesh>
      <ScallopEdge length={w - 1.4} count={12} radius={0.42} position={[0, 4.4, d / 2 + 3]} />
      {[-4, 4].map((x) => (
        <group key={x}>
          <CandyStripePost height={4.6} radius={0.16} position={[x, 0, d / 2 + 2.9]} />
          <mesh position={[x, 4.15, d / 2 + 3.15]}>
            <sphereGeometry args={[0.36, 12, 10]} />
            <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.35} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* pastel frosted stepping pads leading onto the green */}
      {[candy.strawberry, candy.mint, candy.vanillaDeep].map((tint, i) => (
        <mesh key={i} position={[i % 2 === 0 ? 0.5 : -0.4, 0.04, d / 2 + 4.5 + i * 1.9]} receiveShadow>
          <cylinderGeometry args={[1.05, 1.15, 0.12, 14]} />
          <meshStandardMaterial {...icingMaterialProps(tint)} />
        </mesh>
      ))}
      {/* spinning peppermint swirl lollipop sign mounted above the bakery gable */}
      <group ref={lollyRef} position={[0, 7.4, d / 2 + 1.1]}>
        <mesh position={[0, -0.9, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 1.8, 8]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.1, 1.1, 0.35, 22]} />
          <meshStandardMaterial map={swirlTex} roughness={0.28} />
        </mesh>
      </group>
      {/* hanging cupcake sign on a bracket */}
      <mesh position={[w / 2 + 0.1, 5, d / 2 - 1]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 2.4, 6]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
      <group position={[w / 2 + 1.2, 3.6, d / 2 - 1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.7, 0.5, 0.8, 14]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.candyPink, candy.cream, 10)} />
        </mesh>
        <SwirlCone baseRadius={0.7} height={1} turns={2.4} rings={7} color={candy.cream} position={[0, 0.3, 0]} />
        <Cherry radius={0.2} position={[0, 1.5, 0]} />
      </group>

      {/* domed brick oven bulging from the left flank + a fat chimney */}
      <group position={[-w / 2 - 1.6, 0, 1]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <sphereGeometry args={[2.8, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
        </mesh>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[2.9, 3.1, 1.8, 20]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
        </mesh>
        <IcingDripTrim points={circleRimPoints(2.95, 16)} y={2} beadRadius={0.3} droop={0.5} />
        {/* glowing oven mouth */}
        <mesh position={[0, 1.5, 2.5]} castShadow>
          <boxGeometry args={[2, 1.6, 0.6]} />
          <meshStandardMaterial color={candy.candyOrange} emissive={candy.candyOrange} emissiveIntensity={1.3} roughness={0.4} />
        </mesh>
        <mesh position={[1.2, 6, -0.5]} castShadow>
          <cylinderGeometry args={[1, 1.2, 6.5, 14]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
        </mesh>
        <mesh position={[1.2, 9.4, -0.5]} castShadow>
          <torusGeometry args={[1.15, 0.3, 8, 16]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
        <BlobCluster position={[1.2, 11.5, -0.5]} baseRadius={1.2} satelliteCount={5} spread={0.8} colors={[candy.cloudLight, candy.cloudPink]} seed={11} castShadow={false} />
        <BlobCluster position={[2.4, 14, 0]} baseRadius={0.9} satelliteCount={4} spread={0.9} colors={[candy.cloudLight, candy.cloudPink]} seed={13} castShadow={false} />
      </group>

      {/* frosting-swirl roof finial + cherry */}
      <SwirlCone baseRadius={2.2} height={3.4} turns={2.6} rings={12} color={candy.cream} position={[0, ridgeH - 0.4, 0]} />
      <Cherry radius={0.6} position={[0, ridgeH + 3.4, 0]} />
    </group>
  )
}

// --- a little candy market stall -------------------------------------------
function MarketStall({ position, rotation = 0, tint = candy.candyTeal }: { position: [number, number, number]; rotation?: number; tint: string }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* counter */}
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 2, 2.2]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <mesh position={[0, 2.1, 0]} castShadow>
        <boxGeometry args={[4.8, 0.35, 2.6]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      {/* four posts + a candy-stripe canopy */}
      {[[-2, -1], [2, -1], [-2, 1], [2, 1]].map(([x, z], i) => (
        <CandyStripePost key={i} height={4.6} radius={0.16} position={[x, 0, z]} />
      ))}
      <mesh position={[0, 5, 0]} rotation={[0, 0, 0]} castShadow>
        <boxGeometry args={[5.6, 0.3, 3.4]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, tint, 12)} />
      </mesh>
      <ScallopEdge length={5.2} count={11} radius={0.34} position={[0, 4.9, 1.7]} />
      {/* wares: gumball heaps + a lollipop */}
      <BlobCluster position={[-1.2, 2.5, 0]} baseRadius={0.6} satelliteCount={6} spread={1.1} colors={[candy.candyRed, candy.candyYellow, candy.candyPurple, candy.candyGreen]} materialKind="candyShell" seed={position[0] + position[2]} />
      <BlobCluster position={[1.3, 2.5, 0.3]} baseRadius={0.55} satelliteCount={5} spread={1} colors={[candy.candyTeal, candy.candyPink, candy.candyOrange]} materialKind="candyShell" seed={position[0] * 3 + 7} />
    </group>
  )
}

// --- candy-cane lamp post with a glowing gumdrop lantern -------------------
function LampPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <CandyStripePost height={5} radius={0.16} />
      <mesh position={[0, 5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 1.4, 6]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0.7, 4.8, 0]} castShadow>
        <sphereGeometry args={[0.55, 14, 12]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.4} roughness={0.35} />
      </mesh>
      <mesh position={[0.7, 5.35, 0]} castShadow>
        <coneGeometry args={[0.4, 0.5, 10]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
    </group>
  )
}

export function GingerbreadVillage() {
  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS, { solid: false })
    const clearBuildings = registerSolidCircles([
      { x: CX, z: CZ, radius: 5.2 },
      { x: CX - 11, z: CZ + 6, radius: 3.6 },
      { x: CX + 10.5, z: CZ + 5, radius: 3.2 },
      { x: CX - 11.5, z: CZ - 6, radius: 3.4 },
      { x: CX + 11, z: CZ - 6, radius: 3.2 },
    ])
    return () => {
      unregisterStructureCollider(id)
      clearBuildings()
      document.body.style.cursor = ''
    }
  }, [])

  const rim = useMemo(() => circleRimPoints(16, 40), [])
  const gumRim = useMemo(() => circleRimPoints(15.4, 18), [])
  const lamps = useMemo<[number, number, number][]>(
    () => [
      [13, 0.6, 9],
      [-13, 0.6, 8],
      [14, 0.6, -6],
      [-14, 0.6, -7],
    ],
    [],
  )

  return (
    <group position={[CX, GROUND, CZ]}>
      {/* dough green the hamlet sits on, sunk into the terrain */}
      <mesh position={[0, -0.9, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[17, 18.5, 3, 44]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <mesh position={[0, 0.65, 0]} receiveShadow>
        <cylinderGeometry args={[16.4, 16.6, 0.4, 44]} />
        <meshStandardMaterial {...icingMaterialProps(candy.mint)} />
      </mesh>
      {/* piped-icing kerb + gumdrop studs round the whole green */}
      <IcingDripTrim points={rim} y={0.8} beadRadius={0.5} droop={1} color={candy.cream} />
      <GumdropRow points={gumRim} y={0.9} radius={0.4} />

      <Bakery />

      <Cottage position={[-11, 0.8, 6]} rotation={0.35} w={7.5} d={6} h={5} roof={candy.strawberryDeep} />
      <Cottage position={[10.5, 0.8, 5]} rotation={-0.5} w={6} d={5.5} h={4.4} body={candy.gingerbreadDeep} roof={candy.candyPurple} />
      <Cottage position={[-11.5, 0.8, -6]} rotation={0.7} w={6.8} d={5.5} h={4.8} roof={candy.candyBlue} />
      <Cottage position={[11, 0.8, -6]} rotation={-0.8} w={6.4} d={5} h={4.6} body={candy.gingerbreadDeep} roof={candy.mintRich} />

      <MarketStall position={[-4, 0.8, 9]} rotation={0.15} tint={candy.candyTeal} />
      <MarketStall position={[5.5, 0.8, 9.5]} rotation={-0.2} tint={candy.candyPink} />

      {lamps.map((p, i) => (
        <LampPost key={i} position={p} />
      ))}

      {/* candy-cane fence ring with a gap toward the path (+Z front) */}
      {circleRimPoints(16, 30).map(([x, z], i) => {
        if (z > 11) return null
        return <CandyStripePost key={i} height={2} radius={0.14} position={[x, 0.6, z]} ball ballColor={candy.candyRed} />
      })}

      {/* bunting strung across the green between the front lamp posts */}
      <Bunting from={[-13, 5.2, 9]} to={[13, 5.2, 9]} count={16} sag={2.4} />

      {/* a couple of lollipop trees on the green */}
      {[[13, -11], [-13, -11]].map(([x, z], i) => (
        <group key={i} position={[x, 0.6, z]}>
          <CandyStripePost height={4} radius={0.22} position={[0, 0, 0]} colorA={candy.gingerbread} colorB={candy.gingerbread} />
          <BlobCluster position={[0, 5.2, 0]} baseRadius={1.6} satelliteCount={6} spread={1} colors={[candy.strawberry, candy.strawberryDeep, candy.mintDeep]} seed={i + 10} />
          <Cherry radius={0.4} position={[0, 6.8, 0]} />
        </group>
      ))}

      <CandyEntranceSign label="ABOUT · VILLAGE" position={[4.8, 0.7, 15.6]} rotationY={0.4} postColor={candy.strawberryDeep} />
    </group>
  )
}
