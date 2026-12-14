import { useEffect, useMemo } from 'react'
import { getDistrict } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import {
  candy,
  cookieMaterialProps,
  icingMaterialProps,
  candyShellMaterialProps,
  frostyMaterialProps,
  caramelMaterialProps,
} from './materials/candyPalette'
import { BlobCluster, Cherry, GumdropRow, IcingDripTrim, CandyStripePost, Pennant, SwirlCone } from './materials/detailKit'
import { circleRimPoints, rectPerimeterPoints } from './materials/trimPoints'

// Toffee Tinker's Workshop — the Skills landmark. A big two-storey
// gingerbread workshop hall with a clock/gear tower, tiered iced roofs,
// round toffee "gear" windows, a rooftop rack of coloured gumballs, a
// steaming caramel chimney and a candy-cane porch.

const D = getDistrict('skills')!
const [CX, CZ] = D.position
const GROUND = getTerrainHeight(CX, CZ)
const COLLIDER_RADIUS = 18

function GearWindow({ position, r = 1.3, axis = 'z', dir = 1 }: { position: [number, number, number]; r?: number; axis?: 'x' | 'z'; dir?: 1 | -1 }) {
  const rotY = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0, 0.05]}>
        <circleGeometry args={[r, 24]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.1} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.12]} castShadow>
        <torusGeometry args={[r, 0.16, 10, 24]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.toffee)} />
      </mesh>
      {/* gear teeth */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * (r + 0.18), Math.sin(a) * (r + 0.18), 0.12]} rotation={[0, 0, a]} castShadow>
            <boxGeometry args={[0.34, 0.24, 0.3]} />
            <meshStandardMaterial {...caramelMaterialProps(candy.toffee)} />
          </mesh>
        )
      })}
      {/* spokes */}
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} rotation={[0, 0, (i / 4) * Math.PI]} position={[0, 0, 0.1]}>
          <boxGeometry args={[r * 1.8, 0.14, 0.14]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} />
        </mesh>
      ))}
    </group>
  )
}

function GabledBlock({ w, d, h, body, roof }: { w: number; d: number; h: number; body: string; roof: string }) {
  const ridgeH = h + Math.min(w, d) * 0.5
  const eave = useMemo<[number, number][]>(() => rectPerimeterPoints(w + 0.6, d + 0.6, 0.7), [w, d])
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial {...cookieMaterialProps(body)} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, h + (ridgeH - h) / 2 - 0.3, (s * d) / 2 - s * 0.25]} castShadow>
          <boxGeometry args={[w * 0.55, ridgeH - h, 0.5]} />
          <meshStandardMaterial {...cookieMaterialProps(body)} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 4, (h + ridgeH) / 2, 0]} rotation={[0, 0, s * -Math.atan2(ridgeH - h, w / 2)]} castShadow receiveShadow>
          <boxGeometry args={[Math.hypot(w / 2, ridgeH - h) + 0.7, 0.5, d + 1.6]} />
          <meshStandardMaterial {...frostyMaterialProps(roof)} />
        </mesh>
      ))}
      <IcingDripTrim points={eave} y={h + 0.1} beadRadius={0.36} droop={0.8} />
      <IcingDripTrim points={Array.from({ length: 16 }, (_, i) => [-w / 2 + (i / 15) * w, 0])} y={ridgeH} beadRadius={0.34} droop={0.4} />
      <GumdropRow points={Array.from({ length: 7 }, (_, i) => [-w / 2 + 1 + (i / 6) * (w - 2), -d / 2 - 0.5])} y={h + (ridgeH - h) * 0.4} radius={0.3} />
    </group>
  )
}

export function ToffeeTinkerWorkshop() {
  useEffect(() => {
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS)
    return () => unregisterStructureCollider(id)
  }, [])

  const gumballRack = useMemo(() => [candy.candyRed, candy.candyBlue, candy.candyYellow, candy.candyTeal, candy.candyPurple, candy.candyOrange, candy.candyGreen], [])

  return (
    <group position={[CX, GROUND, CZ]} rotation={[0, -0.3, 0]}>
      {/* graham slab base sunk into terrain */}
      <mesh position={[0, -1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[16, 17.5, 3, 40]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      <mesh position={[0, 0.55, 0]} receiveShadow>
        <cylinderGeometry args={[15.4, 15.6, 0.4, 40]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>

      {/* main hall */}
      <group position={[0, 0.7, -1]}>
        <GabledBlock w={16} d={11} h={8} body={candy.gingerbread} roof={candy.strawberryDeep} />
        {/* front porch */}
        <group position={[0, 0, 6.5]}>
          <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
            <boxGeometry args={[9, 0.5, 4]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
          </mesh>
          {[-3.5, 3.5].map((x) => (
            <CandyStripePost key={x} height={4.4} radius={0.24} position={[x, 0.5, 1.6]} />
          ))}
          <mesh position={[0, 4.9, 0.4]} rotation={[0, 0, 0]} castShadow>
            <boxGeometry args={[9.4, 0.5, 4.6]} />
            <meshStandardMaterial {...frostyMaterialProps(candy.candyBlue)} />
          </mesh>
          <mesh position={[0, 2.4, -0.2]} castShadow>
            <boxGeometry args={[2.4, 4.4, 0.4]} />
            <meshStandardMaterial {...icingMaterialProps(candy.chocolate)} />
          </mesh>
        </group>
        {/* front gear windows flanking the porch */}
        <GearWindow position={[-6, 4.6, 5.55]} r={1.5} />
        <GearWindow position={[6, 4.6, 5.55]} r={1.5} />
        <GearWindow position={[0, 10.5, 5.55]} r={1.2} />
        {/* side gear windows */}
        <GearWindow position={[8.05, 4.4, 0]} r={1.3} axis="x" dir={1} />
        <GearWindow position={[-8.05, 4.4, 0]} r={1.3} axis="x" dir={-1} />
        {/* rooftop gumball rack */}
        <group position={[0, 13.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[13, 0.4, 0.6]} />
            <meshStandardMaterial {...caramelMaterialProps(candy.toffee)} />
          </mesh>
          {gumballRack.map((c, i) => (
            <mesh key={i} position={[-6 + (i / 6) * 12, 0.9, 0]} castShadow>
              <sphereGeometry args={[0.9, 16, 14]} />
              <meshStandardMaterial {...candyShellMaterialProps(c)} />
            </mesh>
          ))}
        </group>
      </group>

      {/* clock / gear tower rising from the hall's front-right corner */}
      <group position={[6.5, 0.7, 4]}>
        <mesh position={[0, 11, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.5, 22, 5.5]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
        </mesh>
        <IcingDripTrim points={rectPerimeterPoints(6, 6, 0.7)} y={22} beadRadius={0.34} droop={0.8} />
        <GearWindow position={[0, 17, 2.8]} r={1.7} />
        <GearWindow position={[2.8, 17, 0]} r={1.7} axis="x" dir={1} />
        <SwirlCone position={[0, 22.4, 0]} baseRadius={4} height={6} turns={2.8} rings={14} color={candy.candyPurple} />
        <GumdropRow points={circleRimPoints(3, 8)} y={24} radius={0.34} />
        <Cherry radius={0.6} position={[0, 28, 0]} />
        <Pennant poleHeight={3.4} color={candy.candyPurple} position={[0, 28.3, 0]} />
      </group>

      {/* steaming caramel chimney */}
      <group position={[-6, 0.7, -3]}>
        <mesh position={[0, 10, 0]} castShadow>
          <cylinderGeometry args={[1.3, 1.6, 20, 16]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} />
        </mesh>
        <mesh position={[0, 20.2, 0]} castShadow>
          <torusGeometry args={[1.5, 0.4, 10, 20]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.toffee)} />
        </mesh>
        <BlobCluster position={[0, 23, 0]} baseRadius={1.3} satelliteCount={5} spread={0.8} colors={[candy.cloudLight, candy.cloudPink]} seed={7} castShadow={false} />
        <BlobCluster position={[1.2, 26, 0.5]} baseRadius={1} satelliteCount={4} spread={0.9} colors={[candy.cloudLight, candy.cloudPink]} seed={9} castShadow={false} />
      </group>
    </group>
  )
}
