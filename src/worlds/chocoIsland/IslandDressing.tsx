import { useEffect, useMemo } from 'react'
import { ExtrudeGeometry, Shape } from 'three'
import { getTerrainHeight } from './terrainHeight'
import { dressingAnchors } from './districtLayout'
import { registerStructureCollider, unregisterStructureCollider } from './structureColliders'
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
import { CandyStripePost, SwirlCone, Cherry, BlobCluster, IcingDripTrim } from './materials/detailKit'
import { circleRimPoints } from './materials/trimPoints'

// Non-interactive filler that populates the coast and the open meadow so the
// island reads as a lived-in place: a cottage cluster by the Village, a
// bandstand gazebo on a meadow hill, a wishing well and a picnic spot out in
// the meadow, and carved signposts at the two path forks. (The lighthouse
// lives at the Project Harbour now — see ProjectHarbour.tsx.) Built entirely
// from detailKit parts + small local shapes. Footprints are in
// districtLayout.dressingAnchors so scatter/decor stay clear of them.

function anchor(id: string) {
  const a = dressingAnchors.find((d) => d.id === id)!
  return { x: a.x, z: a.z, y: getTerrainHeight(a.x, a.z) }
}

// --- cottage cluster -----------------------------------------------------
function Hut({ position, rot, roof }: { position: [number, number, number]; rot: number; roof: string }) {
  const gableGeo = useMemo(() => {
    const s = new Shape()
    s.moveTo(-3.1, 0)
    s.lineTo(3.1, 0)
    s.lineTo(0, 2.8)
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: 5.2, bevelEnabled: false })
    g.translate(0, 0, -2.6)
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[6, 4.8, 5]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      <mesh geometry={gableGeo} position={[0, 4.8, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.65, 6.2, 0]} rotation={[0, 0, s * -0.74]} castShadow>
          <boxGeometry args={[4.4, 0.44, 5.8]} />
          <meshStandardMaterial {...frostyMaterialProps(roof)} />
        </mesh>
      ))}
      <mesh position={[0, 1.4, 2.55]} castShadow>
        <boxGeometry args={[1.3, 2.5, 0.24]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[-1.7, 2.6, 2.55]}>
        <boxGeometry args={[1.2, 1.4, 0.2]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1} roughness={0.4} />
      </mesh>
      <mesh position={[1.7, 2.6, 2.55]}>
        <boxGeometry args={[1.2, 1.4, 0.2]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1} roughness={0.4} />
      </mesh>
      <mesh position={[1.8, 6.6, -1]} castShadow>
        <boxGeometry args={[0.95, 2, 0.95]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
    </group>
  )
}
function Cottages() {
  const { x, y, z } = anchor('cottages')
  return (
    <group position={[x, y, z]}>
      <Hut position={[-8, 0, 2]} rot={0.5} roof={candy.strawberryDeep} />
      <Hut position={[7, 0, -3]} rot={-0.7} roof={candy.mintRich} />
      <Hut position={[2, 0, 10]} rot={2.4} roof={candy.candyPurple} />
      <mesh position={[0, 0.1, 3]} receiveShadow>
        <cylinderGeometry args={[9, 9, 0.3, 20]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.candyGreen)} />
      </mesh>
    </group>
  )
}

// --- gazebo / bandstand ------------------------------------------------
function Gazebo() {
  const { x, y, z } = anchor('gazebo')
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[5.2, 5.6, 0.9, 6]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {/* circular inner wafer bench & warm hanging sugar lantern */}
      <mesh position={[0, 1.15, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[2.8, 0.35, 8, 20]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      <mesh position={[0, 4.4, 0]}>
        <sphereGeometry args={[0.55, 14, 12]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.35} roughness={0.25} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return <CandyStripePost key={i} height={4.5} position={[Math.cos(a) * 4.4, 0.8, Math.sin(a) * 4.4]} />
      })}
      <IcingDripTrim points={circleRimPoints(5.6, 18)} y={5.1} beadRadius={0.28} droop={0.42} />
      <SwirlCone baseRadius={6} height={4} turns={2.2} rings={12} color={candy.cream} position={[0, 5.2, 0]} />
      <Cherry radius={0.9} position={[0, 10, 0]} />
    </group>
  )
}

// --- wishing well -------------------------------------------------------
function WishingWell() {
  const { x, y, z } = anchor('well')
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.2, 2.4, 2.2, 20]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      <mesh position={[0, 2.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.9, 20]} />
        <meshStandardMaterial {...icingMaterialProps(candy.mintDeep)} roughness={0.1} metalness={0.2} />
      </mesh>
      {[-2.1, 2.1].map((px) => (
        <mesh key={px} position={[px, 3.2, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 4, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 5)} />
        </mesh>
      ))}
      <mesh position={[0, 5.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3, 1.8, 4]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.strawberry)} />
      </mesh>
      <mesh position={[0, 4.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.24, 0.24, 2.4, 8]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <Cherry radius={0.55} position={[0, 6.2, 0]} />
    </group>
  )
}

// --- picnic spot ------------------------------------------------------
function PicnicSpot() {
  const { x, y, z } = anchor('picnic')
  return (
    <group position={[x, y, z]} rotation={[0, 0.4, 0]}>
      {/* thick raised graham plinth + striped gingham blanket pad so sloping hills never clip it */}
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
        <boxGeometry args={[7.4, 0.45, 7.4]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <mesh position={[0, 0.42, 0]} receiveShadow castShadow>
        <boxGeometry args={[7, 0.18, 7]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 7)} />
      </mesh>
      {/* picnic basket with cream handle */}
      <group position={[1.4, 0.95, 1]}>
        <mesh castShadow>
          <boxGeometry args={[2, 1.1, 1.4]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.grahamDeep)} />
        </mesh>
        <mesh position={[0, 0.65, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.7, 0.08, 8, 16, Math.PI]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
      </group>
      {/* plush candy cushions + stacked macarons */}
      {[
        [-1.8, 0.68, -1.4],
        [-0.4, 0.65, 1.7],
        [1.9, 0.65, -1.6],
      ].map(([px, py, pz], i) => (
        <mesh key={i} position={[px, py, pz]} scale={[1.15, 0.62, 1.15]} castShadow>
          <sphereGeometry args={[0.55, 12, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps([candy.candyYellow, candy.mintDeep, candy.candyPurple][i])} />
        </mesh>
      ))}
    </group>
  )
}

// --- carved signposts at the two path forks ------------------------------
function Signposts() {
  return (
    <group>
      {['signpost-town', 'signpost-meadow'].map((id, i) => {
        const { x, y, z } = anchor(id)
        return (
          <group key={id} position={[x, y, z]}>
            <CandyStripePost height={4.2} radius={0.24} ball ballColor={candy.candyRed} />
            {[0.6, 1.4, 2.4].map((h, k) => (
              <mesh key={k} position={[0.9, 2.4 + h, 0]} rotation={[0, k * 0.9 - 0.9 + i, 0]} castShadow>
                <boxGeometry args={[2.2, 0.8, 0.16]} />
                <meshStandardMaterial {...icingMaterialProps([candy.strawberry, candy.mintDeep, candy.candyYellow][k])} />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

// --- gumdrop grove + a caramel pond (fills the NE lobe past the Academy) ---
function GumTree({ pos, scale = 1, tint }: { pos: [number, number, number]; scale?: number; tint: string }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.72, 3.6, 10]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      <BlobCluster
        position={[0, 5.2, 0]}
        baseRadius={2.4}
        satelliteCount={6}
        spread={1}
        colors={[tint, candy.candyPink, candy.mintDeep, candy.candyYellow]}
        materialKind="candyShell"
        seed={pos[0] * 3 + pos[2]}
      />
    </group>
  )
}
function GumdropGrove() {
  const { x, y, z } = anchor('grove')
  const trees = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.39
        const rr = 3 + (i % 3) * 5.5
        return {
          dx: Math.cos(a) * rr,
          dz: Math.sin(a) * rr * 0.85 - 3,
          s: 0.8 + (i % 4) * 0.18,
          t: [candy.strawberryDeep, candy.candyPurple, candy.candyTeal, candy.candyOrange][i % 4],
        }
      }),
    [],
  )
  return (
    <group position={[x, y, z]}>
      {trees.map((t, i) => (
        <GumTree key={i} pos={[t.dx, 0, t.dz]} scale={t.s} tint={t.t} />
      ))}
      {/* low gumdrop shrubs between the trees */}
      {[
        [-6, 4],
        [8, -1],
        [2, 7],
        [-10, -4],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.6, pz]} castShadow>
          <sphereGeometry args={[1.4 + (i % 2) * 0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
          <meshStandardMaterial {...candyShellMaterialProps([candy.candyGreen, candy.candyRed, candy.candyYellow, candy.candyPink][i])} />
        </mesh>
      ))}
      {/* glossy caramel pond with a piped cream rim + a couple of mint lily pads */}
      <mesh position={[12, 0.16, 9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6.5, 32]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} roughness={0.1} metalness={0.15} />
      </mesh>
      <mesh position={[12, 0.3, 9]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[6.5, 0.55, 10, 40]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      {[
        [11, 8],
        [14, 11],
        [10, 12],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.32, pz]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1 + (i % 2) * 0.4, 14]} />
          <meshStandardMaterial {...icingMaterialProps(candy.mintDeep)} />
        </mesh>
      ))}
    </group>
  )
}

// --- arrival cove: a little jetty + rowboat on the W edge of the peninsula ---
function ArrivalCove() {
  const { x, y, z } = anchor('cove')
  return (
    <group position={[x, y, z]}>
      {/* jetty deck reaching SW toward the water, on candy-cane piles */}
      <mesh position={[-4, 0.5, 2]} rotation={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[11, 0.5, 3.6]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      {[
        [-8.5, -0.5],
        [-2, 2],
        [-6, 3.6],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, -0.6, pz]} castShadow>
          <cylinderGeometry args={[0.32, 0.34, 3.4, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 5)} />
        </mesh>
      ))}
      {/* moored candy rowboat */}
      <group position={[-9.5, 0.1, -1.5]} rotation={[0, 0.5, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[1.1, 1.1, 4.4, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
        </mesh>
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[4, 0.25, 1.8]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
        </mesh>
        <mesh position={[-0.6, 0.9, 0]} rotation={[0.5, 0, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 3.4, 6]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
        </mesh>
        <Cherry radius={0.35} position={[1.7, 0.5, 0]} />
      </group>
      {/* a bench + a couple of jelly flowers on the bank */}
      <group position={[3, 0, -2]}>
        {[-1.6, 1.6].map((px) => (
          <mesh key={px} position={[px, 0.5, 0]} castShadow>
            <boxGeometry args={[0.4, 1, 0.4]} />
            <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
          </mesh>
        ))}
        <mesh position={[0, 1, 0]} castShadow>
          <boxGeometry args={[4, 0.3, 1.2]} />
          <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
        </mesh>
        <mesh position={[0, 1.7, -0.5]} castShadow>
          <boxGeometry args={[4, 0.9, 0.25]} />
          <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
        </mesh>
      </group>
      {[
        [5, 3, candy.candyYellow],
        [6.5, 1, candy.candyPink],
        [4, -5, candy.candyPurple],
      ].map(([px, pz, c], i) => (
        <JellyFlower key={i} pos={[px as number, 0, pz as number]} color={c as string} />
      ))}
    </group>
  )
}

// --- jelly-flower field + a scarecrow (E of the spawn avenue) ---
function JellyFlower({ pos, color, scale = 1 }: { pos: [number, number, number]; color: string; scale?: number }) {
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 1.8, 6]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyGreen)} />
      </mesh>
      <mesh position={[0.35, 1, 0]} rotation={[0, 0, -0.6]}>
        <sphereGeometry args={[0.3, 8, 6]} />
        <meshStandardMaterial {...icingMaterialProps(candy.candyGreen)} />
      </mesh>
      <mesh position={[0, 1.9, 0]} castShadow>
        <sphereGeometry args={[0.55, 14, 12]} />
        <meshStandardMaterial {...candyShellMaterialProps(color)} />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyYellow)} />
      </mesh>
    </group>
  )
}
function FlowerField() {
  const { x, y, z } = anchor('garden')
  const flowers = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const a = i * 2.399
        const rr = 2 + (i % 5) * 2.4
        return {
          dx: Math.cos(a) * rr,
          dz: Math.sin(a) * rr,
          c: [candy.candyPink, candy.candyYellow, candy.candyPurple, candy.candyRed, candy.candyTeal][i % 5],
          s: 0.8 + (i % 3) * 0.3,
        }
      }),
    [],
  )
  return (
    <group position={[x, y, z]}>
      {flowers.map((f, i) => (
        <JellyFlower key={i} pos={[f.dx, 0, f.dz]} color={f.c} scale={f.s} />
      ))}
      {[
        [-6, 5],
        [7, -4],
        [-4, -6],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.7, pz]} castShadow>
          <sphereGeometry args={[1.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
          <meshStandardMaterial {...candyShellMaterialProps([candy.candyGreen, candy.candyPurple, candy.candyOrange][i])} />
        </mesh>
      ))}
      {/* scarecrow — candy-cane cross, gumdrop head, cone hat, a pennant */}
      <group position={[2, 0, 1]}>
        <mesh position={[0, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 4.8, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
        </mesh>
        <mesh position={[0, 3.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 4, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
        </mesh>
        <mesh position={[0, 4.6, 0]} castShadow>
          <sphereGeometry args={[0.7, 16, 14]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyYellow)} />
        </mesh>
        <mesh position={[0, 5.3, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.7, 1.1, 4]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.strawberryRich)} />
        </mesh>
        <mesh position={[1.9, 3.9, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.4, 1.1, 3]} />
          <meshStandardMaterial color={candy.candyTeal} roughness={0.5} side={2} />
        </mesh>
      </group>
    </group>
  )
}

export function IslandDressing() {
  useEffect(() => {
    const entries: [number, number, number, number | false][] = [
      [anchor('cottages').x, anchor('cottages').z, 13, 9.5],
      [anchor('gazebo').x, anchor('gazebo').z, 5, 4.2],
      [anchor('well').x, anchor('well').z, 3, 2.2],
      [anchor('grove').x, anchor('grove').z, 8, 4.5],
      [anchor('cove').x, anchor('cove').z, 7, false],
    ]
    const ids = entries.map(([x, z, r, solidR]) =>
      registerStructureCollider(
        x,
        z,
        r,
        solidR === false ? { solid: false } : { solidRadius: solidR },
      ),
    )
    return () => ids.forEach(unregisterStructureCollider)
  }, [])

  return (
    <group>
      <Cottages />
      <Gazebo />
      <WishingWell />
      <PicnicSpot />
      <Signposts />
      <GumdropGrove />
      <ArrivalCove />
      <FlowerField />
    </group>
  )
}
