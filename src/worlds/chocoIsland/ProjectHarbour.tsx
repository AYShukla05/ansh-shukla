import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group, type InstancedMesh, Matrix4, type Mesh, Quaternion, Vector3 } from 'three'
import {
  HARBOUR_CX as CX,
  HARBOUR_CZ as CZ,
  HARBOUR_GROUND as GROUND,
  WHARF_DIR,
  HARBOUR_WATER_Y as WATER_Y,
  DECK_Y,
  PLAZA_R,
  HARBOUR_COLLIDER_RADIUS as COLLIDER_RADIUS,
  PIER_PTS,
  FINGER_LEN,
  FINGER_W,
  BERTHS,
  bezPier as bez,
  harbourLocalToWorld,
} from './harbourLayout'
import { registerSolidCircles, registerStructureCollider, unregisterStructureCollider } from './structureColliders'
import { projects } from '../../content/projects'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore } from './chocoStore'
import { interactionPulseState, tryWalkToClick } from './navigation'
import { playShipHornSound } from './chocoAudio'
import {
  candy,
  cookieMaterialProps,
  icingMaterialProps,
  caramelMaterialProps,
  frostyMaterialProps,
  waffleMaterialProps,
  candyShellMaterialProps,
  candyStripeMaterialProps,
} from './materials/candyPalette'
import { createSignTexture, createSailTexture, createPlaqueTexture } from './materials/proceduralTextures'
import {
  Bunting,
  Cherry,
  CandyStripePost,
  SwirlCone,
  BlobCluster,
  GumdropRow,
  ScallopEdge,
  IcingDripTrim,
  Sprinkles,
  ArchWindow,
} from './materials/detailKit'

// =======================================================================
// Project Harbour — the Projects landmark, built to the "Choco Island –
// Project Port" reference: a warm gingerbread-and-royal-icing candy harbour
// where EACH SHIP IS ONE PROJECT. There are NO hollow reserved berths — just
// one dock per project; the curved pier runs on past the last one so it can
// obviously grow.
//
//  - it sits right ON the SE bay shoreline (HARBOUR_CENTER): the plaza +
//    PROJECTS gateway are on the last solid ground, everything else runs out
//    over the REAL world ocean.
//  - a candy-cane LIGHTHOUSE on a frosted-cake base + pink-frosted rock marks
//    the point.
//  - a CURVED main pier of rounded gingerbread planks, edged with thick,
//    dripping royal icing, on chocolate-stick piles.
//  - each project's galleon: a fat gingerbread-cookie hull with a scalloped
//    icing gunwale, icing-ringed candy-button portholes, a cherry on the beak,
//    chocolate-stick masts, big puffed fondant sails (piped swirl + an icing
//    emblem), a pennant; the name reads on a masthead lantern + the hull.
//  - dock clutter (barrels, gumdrop heaps, bollards, crates, rope coils,
//    lollipops, macarons) + bunting; cupcake buoys bob in the channel.
// =======================================================================

// Every ship: a glossy CHOCOLATE hull with thick vanilla-cream icing drips,
// wafer decking, candy-cane masts, and ONE identity colour (the sail stripes +
// the pennant + the name-plaque ribbon) per the ship reference sheet.
const SAIL_TINTS = [candy.candyPink, candy.candyBlue, candy.candyGreen, candy.candyPurple, candy.candyOrange, candy.candyTeal]
const GUM = [candy.candyRed, candy.candyYellow, candy.candyTeal, candy.candyPurple, candy.candyGreen, candy.candyPink]
const CANDY_MIX = [candy.candyRed, candy.candyYellow, candy.candyTeal, candy.candyPurple, candy.candyGreen, candy.candyPink, candy.candyOrange]
const isLive = (links: { label: string; href: string }[]) => links.some((l) => /live|demo|site/i.test(l.label))
const h2 = (i: number, s: number) => {
  const n = Math.sin(i * 91.7 + s * 47.3) * 6151.7
  return n - Math.floor(n)
}

// -----------------------------------------------------------------------
// Plank decking with a FAT piped-frosting kerb — the reference's signature
// "cake border" edge. `line` is a harbour/berth-local polyline; the deck is
// laid in boxes along it, a chocolate-wood plank strip, with scalloped cream
// frosting piped down the chosen side(s).
// -----------------------------------------------------------------------
function offsetLine(pts: [number, number][], d: number): [number, number][] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const L = Math.hypot(dx, dz) || 1
    return [p[0] + (dz / L) * d, p[1] + (-dx / L) * d]
  })
}
function resample(pts: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [pts[0]]
  let carry = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]
    const [x1, z1] = pts[i + 1]
    const segLen = Math.hypot(x1 - x0, z1 - z0)
    let d = step - carry
    while (d < segLen) {
      const f = d / segLen
      out.push([x0 + (x1 - x0) * f, z0 + (z1 - z0) * f])
      d += step
    }
    carry = segLen - (d - step)
  }
  return out
}

const _hm = new Matrix4()
const _hp = new Vector3()
const _hq = new Quaternion()
const _hqRoll = new Quaternion()
const _hs = new Vector3()
const _H_UP = new Vector3(0, 1, 0)
const _H_Z = new Vector3(0, 0, 1)

function FrostKerb({ line }: { line: [number, number][] }) {
  // Thick glossy royal-icing piped along the deck edge — instanced rounded
  // rails, scalloped dollops sitting proud, and drips spilling over the side.
  const rail = useMemo(() => {
    const pts = resample(line, 2.1)
    const segs: { x: number; z: number; len: number; angle: number }[] = []
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i]
      const [x1, z1] = pts[i + 1]
      segs.push({
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        len: Math.hypot(x1 - x0, z1 - z0) + 0.4,
        angle: Math.atan2(z1 - z0, x1 - x0),
      })
    }
    const drips = pts.filter((_, i) => i % 2 === 1)
    return { pts, segs, drips }
  }, [line])

  const icingMat = useMemo(() => icingMaterialProps(candy.marshmallow), [])
  const railRef = useRef<InstancedMesh>(null)
  const dollopRef = useRef<InstancedMesh>(null)
  const dripRef = useRef<InstancedMesh>(null)

  useEffect(() => {
    const rails = railRef.current
    if (rails && rail.segs.length > 0) {
      _hqRoll.setFromAxisAngle(_H_Z, Math.PI / 2)
      rail.segs.forEach((s, i) => {
        _hp.set(s.x, DECK_Y + 0.16, s.z)
        _hq.setFromAxisAngle(_H_UP, -s.angle).multiply(_hqRoll)
        _hs.set(1, s.len, 1)
        _hm.compose(_hp, _hq, _hs)
        rails.setMatrixAt(i, _hm)
      })
      rails.instanceMatrix.needsUpdate = true
      rails.computeBoundingSphere()
    }

    const dollops = dollopRef.current
    if (dollops && rail.pts.length > 0) {
      _hq.identity()
      rail.pts.forEach((p, i) => {
        const r = 0.44 + (i % 2 ? 0.08 : 0)
        _hp.set(p[0], DECK_Y + 0.24, p[1])
        _hs.setScalar(r)
        _hm.compose(_hp, _hq, _hs)
        dollops.setMatrixAt(i, _hm)
      })
      dollops.instanceMatrix.needsUpdate = true
      dollops.computeBoundingSphere()
    }

    const drips = dripRef.current
    if (drips && rail.drips.length > 0) {
      _hq.identity()
      _hs.set(1, 1.9, 1)
      rail.drips.forEach((p, i) => {
        _hp.set(p[0], DECK_Y - 0.26, p[1])
        _hm.compose(_hp, _hq, _hs)
        drips.setMatrixAt(i, _hm)
      })
      drips.instanceMatrix.needsUpdate = true
      drips.computeBoundingSphere()
    }
  }, [rail])

  return (
    <group>
      {rail.segs.length > 0 && (
        <instancedMesh key={`r-${rail.segs.length}`} ref={railRef} args={[undefined, undefined, rail.segs.length]} castShadow>
          <cylinderGeometry args={[0.4, 0.4, 1, 10]} />
          <meshStandardMaterial {...icingMat} />
        </instancedMesh>
      )}
      {rail.pts.length > 0 && (
        <instancedMesh key={`d-${rail.pts.length}`} ref={dollopRef} args={[undefined, undefined, rail.pts.length]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial {...icingMat} />
        </instancedMesh>
      )}
      {rail.drips.length > 0 && (
        <instancedMesh key={`p-${rail.drips.length}`} ref={dripRef} args={[undefined, undefined, rail.drips.length]} castShadow>
          <sphereGeometry args={[0.24, 10, 9]} />
          <meshStandardMaterial {...icingMat} />
        </instancedMesh>
      )}
    </group>
  )
}

function PlankPath({
  line,
  width,
  kerb = 'both',
}: {
  line: [number, number][]
  width: number
  kerb?: 'both' | 'outer' | 'none'
}) {
  const layout = useMemo(() => {
    const segs: { x: number; z: number; len: number; angle: number }[] = []
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, z0] = line[i]
      const [x1, z1] = line[i + 1]
      segs.push({
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        len: Math.hypot(x1 - x0, z1 - z0) + 0.6,
        angle: Math.atan2(z1 - z0, x1 - x0),
      })
    }
    const planks = resample(line, 1.5)
    const even: { x: number; z: number; angle: number }[] = []
    const odd: { x: number; z: number; angle: number }[] = []
    for (let i = 0; i < planks.length; i++) {
      const a = planks[Math.max(0, i - 1)]
      const b = planks[Math.min(planks.length - 1, i + 1)]
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      const entry = { x: planks[i][0], z: planks[i][1], angle }
      if (i % 2 === 0) even.push(entry)
      else odd.push(entry)
    }
    const outerKerb = kerb !== 'none' ? offsetLine(line, width / 2) : null
    const innerKerb = kerb === 'both' ? offsetLine(line, -width / 2) : null
    return { segs, even, odd, outerKerb, innerKerb }
  }, [line, width, kerb])

  const underMat = useMemo(() => cookieMaterialProps(candy.gingerbreadDeep), [])
  const deepMat = useMemo(() => cookieMaterialProps(candy.grahamDeep), [])
  const lightMat = useMemo(() => cookieMaterialProps(candy.graham), [])

  const underRef = useRef<InstancedMesh>(null)
  const evenRef = useRef<InstancedMesh>(null)
  const oddRef = useRef<InstancedMesh>(null)

  useEffect(() => {
    const under = underRef.current
    if (under && layout.segs.length > 0) {
      layout.segs.forEach((s, i) => {
        _hp.set(s.x, DECK_Y - 0.42, s.z)
        _hq.setFromAxisAngle(_H_UP, -s.angle)
        _hs.set(s.len, 1, 1)
        _hm.compose(_hp, _hq, _hs)
        under.setMatrixAt(i, _hm)
      })
      under.instanceMatrix.needsUpdate = true
      under.computeBoundingSphere()
    }

    const fillPlanks = (mesh: InstancedMesh | null, list: { x: number; z: number; angle: number }[]) => {
      if (!mesh || list.length === 0) return
      _hs.set(1, 1, 1)
      list.forEach((p, i) => {
        _hp.set(p.x, DECK_Y - 0.12, p.z)
        _hq.setFromAxisAngle(_H_UP, -p.angle)
        _hm.compose(_hp, _hq, _hs)
        mesh.setMatrixAt(i, _hm)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }

    fillPlanks(evenRef.current, layout.even)
    fillPlanks(oddRef.current, layout.odd)
  }, [layout])

  return (
    <group>
      {/* dark underside so the gaps between gingerbread planks read as shadow */}
      {layout.segs.length > 0 && (
        <instancedMesh
          key={`u-${layout.segs.length}`}
          ref={underRef}
          args={[undefined, undefined, layout.segs.length]}
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <boxGeometry args={[1, 0.5, width]} />
          <meshStandardMaterial {...underMat} />
        </instancedMesh>
      )}
      {/* rounded gingerbread-cracker planks laid across the deck with gaps */}
      {layout.even.length > 0 && (
        <instancedMesh
          key={`e-${layout.even.length}`}
          ref={evenRef}
          args={[undefined, undefined, layout.even.length]}
          castShadow
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <boxGeometry args={[1.15, 0.42, width]} />
          <meshStandardMaterial {...deepMat} />
        </instancedMesh>
      )}
      {layout.odd.length > 0 && (
        <instancedMesh
          key={`o-${layout.odd.length}`}
          ref={oddRef}
          args={[undefined, undefined, layout.odd.length]}
          castShadow
          receiveShadow
          onClick={(e) => {
            if (tryWalkToClick(e)) e.stopPropagation()
          }}
        >
          <boxGeometry args={[1.15, 0.42, width]} />
          <meshStandardMaterial {...lightMat} />
        </instancedMesh>
      )}
      {layout.outerKerb && <FrostKerb line={layout.outerKerb} />}
      {layout.innerKerb && <FrostKerb line={layout.innerKerb} />}
    </group>
  )
}

function Piling({ x, z, r = 0.5 }: { x: number; z: number; r?: number }) {
  // a glossy chocolate-stick pile with a rounded top, a dribble of icing and a
  // gumdrop stud
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, (DECK_Y + WATER_Y - 2.4) / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r * 1.12, DECK_Y - WATER_Y + 2.4, 12]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[0, DECK_Y - 0.15, 0]} castShadow>
        <sphereGeometry args={[r * 1.15, 12, 10]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[0, DECK_Y - 0.05, 0]} scale={[1, 0.55, 1]} castShadow>
        <sphereGeometry args={[r * 1.25, 12, 10]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      <mesh position={[0, DECK_Y + 0.35, 0]} castShadow>
        <sphereGeometry args={[r * 0.7, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
    </group>
  )
}

// -----------------------------------------------------------------------
// Dock clutter
// -----------------------------------------------------------------------
function ChocBarrel({ position, r = 0.9 }: { position: [number, number, number]; r?: number }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[r, r * 0.86, r * 2.3, 16]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.cocoa)} />
      </mesh>
      {[-0.7, 0.7].map((y) => (
        <mesh key={y} position={[0, y * r, 0]} castShadow>
          <torusGeometry args={[r * 1.03, r * 0.13, 8, 18]} />
          <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
        </mesh>
      ))}
      <mesh position={[0, r * 1.16, 0]}>
        <cylinderGeometry args={[r * 0.82, r * 0.82, 0.12, 16]} />
        <meshStandardMaterial {...icingMaterialProps(candy.caramel)} />
      </mesh>
    </group>
  )
}

function CandyBollard({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.44, 1.5, 14]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 4)} />
      </mesh>
      {/* cream drip cap + a pink gloss bead (ref detail sheet) */}
      <mesh position={[0, 1.55, 0]} scale={[1, 0.7, 1]} castShadow>
        <sphereGeometry args={[0.5, 14, 12]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 1.95, 0]} castShadow>
        <sphereGeometry args={[0.3, 12, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
      </mesh>
      <mesh position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.09, 6, 14]} />
        <meshStandardMaterial {...icingMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
    </group>
  )
}

function CrateStack({ position, seed = 0 }: { position: [number, number, number]; seed?: number }) {
  const boxes = useMemo(
    () =>
      Array.from({ length: 2 + Math.floor(h2(seed, 1) * 2) }, (_, i) => ({
        y: 0.9 + i * 1.7,
        rot: (h2(seed, i + 2) - 0.5) * 0.5,
        off: (h2(seed, i + 7) - 0.5) * 0.6,
        c: CANDY_MIX[Math.floor(h2(seed, i + 4) * CANDY_MIX.length)],
      })),
    [seed],
  )
  return (
    <group position={position}>
      {boxes.map((b, i) => (
        <mesh key={i} position={[b.off, b.y, b.off * 0.6]} rotation={[0, b.rot, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.7, 1.6, 1.7]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, b.c, 4)} />
        </mesh>
      ))}
    </group>
  )
}

function RopeCoil({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0, 0.22, 0.42].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.85 - i * 0.16, 0.2, 8, 22]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.candyPink, candy.cream, 10)} />
        </mesh>
      ))}
    </group>
  )
}

function Lolly({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 2.4, 8]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 8)} />
      </mesh>
      <mesh position={[0, 2.6, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.75, 0.75, 0.28, 20]} />
        <meshStandardMaterial {...candyShellMaterialProps(color)} />
      </mesh>
      <mesh position={[0, 2.6, 0.16]}>
        <torusGeometry args={[0.5, 0.12, 6, 18]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
    </group>
  )
}

function Macaron({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      {[-0.28, 0.28].map((y) => (
        <mesh key={y} position={[0, 0, y]} castShadow>
          <cylinderGeometry args={[0.7, 0.7, 0.34, 18]} />
          <meshStandardMaterial {...frostyMaterialProps(color)} />
        </mesh>
      ))}
      <mesh castShadow>
        <cylinderGeometry args={[0.58, 0.58, 0.34, 18]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
    </group>
  )
}

/** A seeded scatter of clutter down the pier-facing side of a finger dock. */
function DockClutter({ seed, length }: { seed: number; length: number }) {
  const items = useMemo(() => {
    const kinds = ['barrel', 'gum', 'bollard', 'crate', 'rope', 'lolly', 'macaron'] as const
    return Array.from({ length: 6 }, (_, i) => {
      const z = 2 + (i / 6) * (length - 3) + (h2(seed, i) - 0.5) * 1.4
      const side = h2(seed, i + 20) > 0.5 ? 1 : -1
      const x = side * (FINGER_W / 2 + 1.1 + h2(seed, i + 9) * 0.8)
      return { kind: kinds[Math.floor(h2(seed, i + 3) * kinds.length)], x, z, c: CANDY_MIX[Math.floor(h2(seed, i + 6) * CANDY_MIX.length)] }
    })
  }, [seed, length])
  return (
    <group>
      {items.map((it, i) => {
        const p: [number, number, number] = [it.x, DECK_Y, it.z]
        if (it.kind === 'barrel') return <ChocBarrel key={i} position={[it.x, DECK_Y + 1.05, it.z]} r={0.8} />
        if (it.kind === 'gum')
          return (
            <BlobCluster
              key={i}
              position={[it.x, DECK_Y + 0.5, it.z]}
              baseRadius={0.7}
              satelliteCount={6}
              spread={1.1}
              colors={CANDY_MIX}
              materialKind="candyShell"
              seed={seed * 10 + i}
            />
          )
        if (it.kind === 'bollard') return <CandyBollard key={i} position={p} />
        if (it.kind === 'crate') return <CrateStack key={i} position={p} seed={seed * 7 + i} />
        if (it.kind === 'rope') return <RopeCoil key={i} position={p} />
        if (it.kind === 'lolly') return <Lolly key={i} position={p} color={it.c} />
        return <Macaron key={i} position={[it.x, DECK_Y + 0.7, it.z]} color={it.c} />
      })}
    </group>
  )
}

// -----------------------------------------------------------------------
// A puffy candy sail: soft VERTICAL pink/cream stripes dusted with sprinkles,
// a candy-cane yard, a piped-icing hem. `plaque` slings the project's icing
// NAME MEDALLION across both faces.
// -----------------------------------------------------------------------
function BillowSail({ w, h, tint, y, plaque }: { w: number; h: number; tint: string; y: number; plaque?: string }) {
  const sailTex = useMemo(() => createSailTexture(tint), [tint])
  const plaqueTex = useMemo(() => (plaque ? createPlaqueTexture(plaque) : null), [plaque])
  const prx = Math.min(w, h) * 0.3
  return (
    <group position={[0, y, 0]}>
      {/* candy-cane yard */}
      <mesh position={[0, h / 2 + 0.2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, w + 1.4, 10]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 8)} />
      </mesh>
      {/* the puffed striped sail */}
      <mesh scale={[w / 1.6, h / 1.8, 2.2]} castShadow>
        <sphereGeometry args={[1, 26, 20, -0.8, 1.6, Math.PI / 2 - 0.95, 1.9]} />
        <meshStandardMaterial {...icingMaterialProps('#ffffff')} map={sailTex} roughness={0.68} side={2} />
      </mesh>
      {/* piped-icing hem along the foot */}
      <ScallopEdge length={w * 0.92} count={Math.max(5, Math.round(w * 0.9))} radius={0.34} position={[0, -h / 2 + 0.35, 1.1]} />
      {plaqueTex &&
        [1, -1].map((s) => (
          <group key={s} position={[0, 0.5, s * 1.55]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
            <mesh scale={[prx, prx * 0.82, 0.35]} castShadow>
              <sphereGeometry args={[1, 20, 16]} />
              <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
            </mesh>
            <mesh position={[0, 0, 0.4]}>
              <planeGeometry args={[prx * 2.4, prx * 1.95]} />
              <meshStandardMaterial map={plaqueTex} transparent roughness={0.7} />
            </mesh>
            {[-1, 1].map((d) => (
              <mesh key={d} position={[d * prx * 1.15, -prx * 0.3, 0.1]} rotation={[0, 0, d * 0.4]} castShadow>
                <boxGeometry args={[prx * 0.9, prx * 0.55, 0.4]} />
                <meshStandardMaterial {...icingMaterialProps(candy.candyPink)} />
              </mesh>
            ))}
          </group>
        ))}
    </group>
  )
}

// -- a small wafer ship's wheel on a chocolate pedestal --------------------
function ShipWheel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0.95, 0.42].map((r, i) => (
        <mesh key={i} rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[r, 0.12, 8, 22]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh key={`sp${i}`} position={[0, Math.sin(a) * 0.68, Math.cos(a) * 0.68]} rotation={[a, 0, 0]} castShadow>
            <boxGeometry args={[0.13, 1.5, 0.13]} />
            <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
          </mesh>
        )
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.52
        return (
          <mesh key={`h${i}`} position={[0, Math.sin(a) * 1.18, Math.cos(a) * 1.18]} castShadow>
            <sphereGeometry args={[0.14, 8, 6]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
          </mesh>
        )
      })}
      <mesh position={[0, -1.3, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.3, 1.6, 8]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
    </group>
  )
}

// -- a candy BEADED ROPE between two points -------------------------------
function BeadRope({ from, to, beads = 9 }: { from: [number, number, number]; to: [number, number, number]; beads?: number }) {
  return (
    <group>
      {Array.from({ length: beads }, (_, i) => {
        const t = (i + 0.5) / beads
        const p: [number, number, number] = [
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.5,
          from[2] + (to[2] - from[2]) * t,
        ]
        return (
          <mesh key={i} position={p} castShadow>
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial {...candyShellMaterialProps(i % 2 ? candy.candyPink : candy.cream)} />
          </mesh>
        )
      })}
    </group>
  )
}

// -- a full ring of dripping vanilla-cream icing around an ellipse --------
function SheerIcing({ rx, rz, y, r = 0.56 }: { rx: number; rz: number; y: number; r?: number }) {
  const n = 30
  const dripCount = Math.ceil(n / 2)
  const matProps = useMemo(() => icingMaterialProps(candy.cream), [])
  const beadRef = useRef<InstancedMesh>(null)
  const dripRef = useRef<InstancedMesh>(null)

  useEffect(() => {
    const beads = beadRef.current
    const drips = dripRef.current
    if (!beads || !drips) return
    _hq.identity()
    let di = 0
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const bx = Math.cos(a) * rx
      const bz = Math.sin(a) * rz
      _hp.set(bx, 0, bz)
      _hs.setScalar(r + (i % 2 ? 0.12 : 0))
      _hm.compose(_hp, _hq, _hs)
      beads.setMatrixAt(i, _hm)
      if (i % 2 === 0) {
        _hp.set(bx, -0.75, bz)
        _hs.set(1, 2.1, 1)
        _hm.compose(_hp, _hq, _hs)
        drips.setMatrixAt(di++, _hm)
      }
    }
    beads.instanceMatrix.needsUpdate = true
    beads.computeBoundingSphere()
    drips.instanceMatrix.needsUpdate = true
    drips.computeBoundingSphere()
  }, [rx, rz, r])

  return (
    <group position={[0, y, 0]}>
      <instancedMesh ref={beadRef} args={[undefined, undefined, n]} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial {...matProps} />
      </instancedMesh>
      <instancedMesh ref={dripRef} args={[undefined, undefined, dripCount]} castShadow>
        <sphereGeometry args={[0.3, 10, 8]} />
        <meshStandardMaterial {...matProps} />
      </instancedMesh>
    </group>
  )
}

// =======================================================================
// One project SHIP — a glossy CHOCOLATE candy boat with vanilla-cream icing
// drips, wafer decking, candy-cane masts and striped sails carrying the
// project's icing NAME MEDALLION. Local: +X = bow (seaward), -X = stern,
// dock on -Z. Hull is chocolate on every ship; the sail colour is the
// project identity.
// =======================================================================
function Galleon({ index, title, live }: { index: number; title: string; live: boolean }) {
  const ref = useRef<Group>(null)
  const confettiRefs = useRef<Array<Mesh | null>>([])
  const confettiSeeds = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return {
          vx: Math.cos(a) * (3.2 + (i % 3) * 1.4),
          vy: 7.5 + (i % 4) * 1.6,
          vz: Math.sin(a) * (2.6 + (i % 2) * 1.2),
          color:
            i % 4 === 0
              ? candy.crownGold
              : i % 4 === 1
                ? candy.candyPink
                : i % 4 === 2
                  ? candy.candyTeal
                  : candy.candyYellow,
        }
      }),
    [],
  )
  const plateTex = useMemo(
    () => createSignTexture(title, { bg: candy.graham, fg: candy.chocolateDeep, width: 900, height: 240 }),
    [title],
  )
  const tint = SAIL_TINTS[index % SAIL_TINTS.length]

  const RX = 10
  const RY = 2.7
  const RZ = 3.3
  const SHEER = 2.3

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime + index * 1.7
    const hornAt = interactionPulseState.shipHornAt[title] ?? -10000
    const age = (performance.now() - hornAt) / 1000
    const hornActive = age >= 0 && age < 2.0
    const bobBoost = hornActive ? Math.sin(age * 11) * Math.exp(-age * 2.1) * 0.75 : 0
    ref.current.position.y = WATER_Y + 1.5 + Math.sin(t * 0.8) * 0.12 + bobBoost
    ref.current.rotation.z = Math.sin(t * 0.55) * 0.03 + (hornActive ? Math.sin(age * 9) * Math.exp(-age * 2.2) * 0.08 : 0)
    ref.current.rotation.x = Math.sin(t * 0.45 + 1) * 0.02

    for (let i = 0; i < confettiRefs.current.length; i++) {
      const m = confettiRefs.current[i]
      if (!m) continue
      m.visible = hornActive
      if (!hornActive) continue
      const s = confettiSeeds[i]
      m.position.set(s.vx * age, 6.2 + s.vy * age - 5.2 * age * age, s.vz * age)
      m.rotation.set(age * 6 + i, age * 5, age * 4)
      m.scale.setScalar(Math.max(0.01, 1 - age / 2.0))
    }
  })

  const handleShipClick = (e: { delta: number; stopPropagation: () => void }) => {
    if (e.delta > 5) return
    const choco = useChocoStore.getState()
    if (choco.postcardMode || choco.telescopeActive || choco.sliding) return
    e.stopPropagation()
    interactionPulseState.shipHornAt[title] = performance.now()
    playShipHornSound()
    choco.showToast(`Boarding ${title}!`)
    useGameStore.getState().openPanel(`project::${title}`)
  }

  return (
    <group
      ref={ref}
      position={[0, WATER_Y + 1.5, 0]}
      onClick={handleShipClick}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
      }}
    >
      {confettiSeeds.map((s, i) => (
        <mesh
          key={`sc-${i}`}
          ref={(el) => {
            confettiRefs.current[i] = el
          }}
          visible={false}
        >
          <boxGeometry args={[0.38, 0.38, 0.1]} />
          <meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={0.65} />
        </mesh>
      ))}
      {/* dark chocolate keel + a glossy milk-chocolate belly */}
      <mesh position={[0, -1.7, 0]} scale={[RX * 0.94, 1.9, RZ * 0.8]} castShadow receiveShadow>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
      </mesh>
      <mesh position={[0, -0.4, 0]} scale={[RX, RY, RZ]} castShadow receiveShadow>
        <sphereGeometry args={[1, 32, 22]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      {/* a wafer strake band + two piped-icing seam lines round the planking */}
      <mesh position={[0, 0.5, 0]} scale={[RX * 1.006, 1, RZ * 1.006]} castShadow>
        <cylinderGeometry args={[1, 1, 0.9, 44, 1, true]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.graham)} side={2} />
      </mesh>
      {[-0.6, 1.5].map((yy, i) => (
        <mesh key={i} position={[0, yy, 0]} scale={[RX * 1.004, 1, RZ * 1.004]}>
          <cylinderGeometry args={[1, 1, 0.16, 44, 1, true]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} side={2} />
        </mesh>
      ))}

      {/* bulwark + the thick dripping vanilla-cream sheer, all the way round */}
      <mesh position={[0, SHEER + 0.85, 0]} scale={[RX * 0.9, 1, RZ * 0.9]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1, 1.7, 44, 1, true]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} side={2} />
      </mesh>
      <SheerIcing rx={RX * 0.9} rz={RZ * 0.9} y={SHEER + 1.7} />

      {/* wafer deck */}
      <mesh position={[0, SHEER + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[RX * 0.86, RZ * 0.86, 1]} receiveShadow>
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
      </mesh>
      <Sprinkles count={70} area={RX * 1.5} shape="box" y={SHEER + 0.2} seed={index * 4 + 1} />

      {/* gumdrop portholes ringed in icing, following the belly curve */}
      {[1, -1].map((s) =>
        [-6, -3, 0, 3, 6].map((px, i) => {
          const pz = s * RZ * 1.02 * Math.sqrt(Math.max(0.05, 1 - (px / (RX * 1.05)) ** 2))
          return (
            <group key={`${s}-${i}`} position={[px, 0.6, pz]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh castShadow>
                <torusGeometry args={[0.62, 0.16, 8, 18]} />
                <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
                <sphereGeometry args={[0.54, 14, 12]} />
                <meshStandardMaterial {...candyShellMaterialProps(GUM[(i + (s > 0 ? 0 : 2)) % GUM.length])} />
              </mesh>
            </group>
          )
        }),
      )}

      {/* chocolate transom + a wafer STERN PLATE with a pink bow */}
      <mesh position={[-RX + 0.5, 1.6, 0]} rotation={[0, 0, 0.35]} castShadow receiveShadow>
        <boxGeometry args={[1.2, 4.8, RZ * 1.75]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      <group position={[-RX + 0.05, 1.7, -RZ - 0.05]}>
        <mesh castShadow>
          <boxGeometry args={[0.5, 2, RZ * 1.5]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
        </mesh>
        <mesh position={[-0.3, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[RZ * 1.4, 1.7]} />
          <meshStandardMaterial map={plateTex} transparent roughness={0.7} />
        </mesh>
        {[-1, 1].map((d) => (
          <mesh key={d} position={[-0.2, 1.3, d * 0.9]} rotation={[d * 0.5, 0, 0.3]} castShadow>
            <coneGeometry args={[0.55, 1, 3]} />
            <meshStandardMaterial {...icingMaterialProps(candy.candyPink)} />
          </mesh>
        ))}
      </group>

      {/* low raised poop deck with a cream-iced edge + a lantern */}
      <mesh position={[-RX + 2.8, SHEER + 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 2.2, RZ * 1.4]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      <mesh position={[-RX + 2.8, SHEER + 2.3, 0]} castShadow>
        <boxGeometry args={[4, 0.5, RZ * 1.6]} />
        <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[-RX + 2.8, SHEER + 3, 0]} castShadow>
        <sphereGeometry args={[0.5, 14, 12]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={0.9} roughness={0.4} />
      </mesh>
      <ShipWheel position={[-RX + 4.6, SHEER + 1.2, 0]} />

      {/* chocolate bow stem + a CREAM-SWIRL figurehead with a pink doughnut */}
      <mesh position={[RX - 0.6, 1.9, 0]} rotation={[0, 0, -0.5]} castShadow>
        <cylinderGeometry args={[0.35, 1, 5, 14]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      <mesh position={[RX + 0.9, 3.9, 0]} rotation={[0, 0, -0.9]}>
        <torusGeometry args={[1.1, 0.32, 10, 18, Math.PI * 0.9]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      <mesh position={[RX + 1.7, 3.2, 0]} rotation={[0, 0, Math.PI / 2 + 0.32]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 4.4, 10]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
      </mesh>
      <group position={[RX + 1.5, 2.6, 0]} rotation={[Math.PI / 2, 0, 0.5]}>
        <SwirlCone baseRadius={1.15} height={1.9} turns={2.6} rings={9} color={candy.cream} />
        <mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.7, 0.34, 12, 20]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
        </mesh>
      </group>
      <BeadRope from={[RX - 1, 4.5, 0]} to={[RX + 2.6, 2.4, 0]} beads={7} />

      {/* deck clutter — wafer crates + a wafer barrel + a gumdrop heap */}
      {[
        [-2.2, 1.4, 0.4],
        [-3.6, 1, -0.6],
        [-3, 2.6, -0.1],
      ].map(([px, py, pz], i) => (
        <mesh key={i} position={[px, SHEER + py, pz]} rotation={[0, i * 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.4, 1.5]} />
          <meshStandardMaterial {...waffleMaterialProps(i === 1 ? candy.candyPink : candy.graham)} />
        </mesh>
      ))}
      <group position={[2.6, SHEER + 0.9, -0.6]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.8, 0.68, 1.9, 14]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
        </mesh>
        {[-0.6, 0.6].map((yy) => (
          <mesh key={yy} position={[0, yy, 0]} castShadow>
            <torusGeometry args={[0.85, 0.11, 8, 16]} />
            <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
          </mesh>
        ))}
      </group>
      <BlobCluster position={[0.5, SHEER + 0.6, 1.5]} baseRadius={0.5} satelliteCount={5} spread={1.1} colors={CANDY_MIX} materialKind="candyShell" seed={index * 3 + 2} />
      {/* a candy-cane deck post with a small pink flag */}
      <group position={[5.5, SHEER, 1]}>
        <mesh position={[0, 1.6, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 3.2, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 5)} />
        </mesh>
        <mesh position={[0.6, 2.7, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.4, 1.1, 3]} />
          <meshStandardMaterial color={candy.candyPink} roughness={0.5} side={2} />
        </mesh>
      </group>

      {/* MAIN MAST — candy-cane, the name-plaque course + a topsail, a
          crown pennant at the head + beaded stays */}
      <group position={[1.5, SHEER, 0]}>
        <mesh position={[0, 8, 0]} castShadow>
          <cylinderGeometry args={[0.34, 0.44, 17, 12]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 12)} />
        </mesh>
        <BillowSail w={9.5} h={8.6} tint={tint} y={3.9} plaque={title} />
        <BillowSail w={6} h={4.4} tint={tint} y={12} />
        <mesh position={[1.5, 16.6, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.85, 2.8, 3]} />
          <meshStandardMaterial color={live ? candy.candyGreen : tint} roughness={0.5} side={2} />
        </mesh>
        <mesh position={[1.5, 16.6, 0.02]} rotation={[0, 0, -Math.PI / 2]}>
          <circleGeometry args={[0.4, 5]} />
          <meshStandardMaterial color={candy.cream} roughness={0.5} side={2} />
        </mesh>
        <mesh position={[0, 17, 0]} castShadow>
          <sphereGeometry args={[0.36, 12, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
        </mesh>
      </group>
      {/* foremast */}
      <group position={[RX - 3.5, SHEER, 0]}>
        <mesh position={[0, 5, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.32, 11, 12]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 9)} />
        </mesh>
        <BillowSail w={5.8} h={5.2} tint={tint} y={2.9} />
      </group>
      <BeadRope from={[1.5, SHEER + 16, 0]} to={[RX - 1, SHEER + 3, 0]} beads={10} />
      <BeadRope from={[1.5, SHEER + 15, 0]} to={[-RX + 3.5, SHEER + 3, 0]} beads={9} />
    </group>
  )
}

// =======================================================================
// A CUPCAKE BUOY — a fluted wrapper, a piped cream swirl and a cherry, bobbing
// in the channel (ref: the little cupcakes floating around the ships).
// =======================================================================
function Buoy({ x, z, color = candy.candyPink, seed = 0, flag = false }: { x: number; z: number; color?: string; seed?: number; flag?: boolean }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.elapsedTime * 1.4 + seed
      ref.current.position.y = WATER_Y + 0.25 + Math.sin(t) * 0.16
      ref.current.rotation.z = Math.sin(t * 0.8) * 0.1
      ref.current.rotation.x = Math.cos(t * 0.7) * 0.08
    }
  })
  return (
    <group ref={ref} position={[x, WATER_Y + 0.25, z]}>
      {/* fluted wrapper */}
      <mesh castShadow>
        <cylinderGeometry args={[0.85, 0.58, 1, 16]} />
        <meshStandardMaterial {...candyStripeMaterialProps(color, candy.cream, 12)} />
      </mesh>
      {/* piped cream swirl top */}
      <SwirlCone baseRadius={0.8} height={1.2} turns={2.6} rings={9} color={candy.cream} position={[0, 0.5, 0]} />
      <Cherry radius={0.28} position={[0, 1.9, 0]} />
      {flag && (
        <>
          <mesh position={[0, 2.6, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 1.3, 6]} />
            <meshStandardMaterial {...caramelMaterialProps(candy.chocolate)} />
          </mesh>
          <mesh position={[0.35, 2.95, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.3, 0.8, 3]} />
            <meshStandardMaterial color={color} roughness={0.5} side={2} />
          </mesh>
        </>
      )}
    </group>
  )
}

// =======================================================================
// The graham LIGHTHOUSE on its icing-rimmed sugar promontory.
// =======================================================================
function Lighthouse({ position }: { position: [number, number, number] }) {
  const beam = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (beam.current) beam.current.rotation.y = clock.elapsedTime * 1.1
  })
  const railPosts = useMemo(
    () => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2),
    [],
  )
  const rimGums = useMemo(
    () => Array.from({ length: 22 }, (_, i) => (i / 22) * Math.PI * 2),
    [],
  )
  return (
    <group position={position}>
      {/* pink-frosted rock promontory + a dripping icing rim + candy studs */}
      <mesh position={[0, -0.9, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[8.5, 9.5, 2.2, 32]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.grahamDeep)} />
      </mesh>
      <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[8.6, 32]} />
        <meshStandardMaterial {...icingMaterialProps(candy.strawberry)} />
      </mesh>
      <IcingDripTrim
        points={rimGums.filter((_, i) => i % 2 === 0).map((a) => [Math.cos(a) * 8.7, Math.sin(a) * 8.7])}
        y={0.3}
        beadRadius={0.5}
        droop={0.6}
      />
      <GumdropRow points={rimGums.filter((_, i) => i % 3 === 0).map((a) => [Math.cos(a) * 7.7, Math.sin(a) * 7.7])} y={0.35} radius={0.36} />

      {/* base = a frosted cake tier: gingerbread drum, thick cream drip over the
          rim, a ring of gumdrop studs */}
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.3, 4, 3.4, 28]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow>
        <cylinderGeometry args={[3.55, 3.4, 0.9, 28]} />
        <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
      </mesh>
      <IcingDripTrim
        points={Array.from({ length: 20 }, (_, i) => {
          const a = (i / 20) * Math.PI * 2
          return [Math.cos(a) * 3.5, Math.sin(a) * 3.5]
        })}
        y={3.3}
        beadRadius={0.42}
        droop={0.7}
      />
      <GumdropRow
        points={Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return [Math.cos(a) * 3.5, Math.sin(a) * 3.5]
        })}
        y={2.3}
        radius={0.3}
      />
      {/* arched door + two lit windows up the shaft */}
      <ArchWindow width={1.6} height={2.6} position={[0, 1.9, 3.95]} axis="z" dir={1} glow={candy.chocolateDeep} frame={candy.cream} />
      <ArchWindow width={1} height={1.5} position={[0, 6.5, 2.9]} axis="z" dir={1} glow={candy.candyYellow} frame={candy.cream} />
      <ArchWindow width={1} height={1.5} position={[0, 10.5, 2.3]} axis="z" dir={1} glow={candy.candyYellow} frame={candy.cream} />

      {/* fat candy-cane shaft in three tapering drums with thick icing bands */}
      {[
        { y: 5.2, r0: 2.55, r1: 2.95, h: 4.4 },
        { y: 9.2, r0: 2.1, r1: 2.5, h: 4 },
        { y: 12.8, r0: 1.7, r1: 2.05, h: 3.6 },
      ].map((d, i) => (
        <group key={i}>
          <mesh position={[0, d.y, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[d.r0, d.r1, d.h, 28]} />
            <meshStandardMaterial {...candyStripeMaterialProps(candy.marshmallow, candy.candyRed, 5)} />
          </mesh>
          <mesh position={[0, d.y + d.h / 2, 0]} castShadow>
            <torusGeometry args={[d.r0 + 0.15, 0.36, 10, 28]} />
            <meshStandardMaterial {...icingMaterialProps(candy.marshmallow)} />
          </mesh>
        </group>
      ))}

      {/* gallery walkway + candy-rope railing */}
      <mesh position={[0, 14.7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.9, 2.9, 0.6, 24]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <mesh position={[0, 16, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[2.75, 0.14, 8, 28]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.candyPink, candy.cream, 14)} />
      </mesh>
      {railPosts.map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 2.75, 15.5, Math.sin(a) * 2.75]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 1.3, 6]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
      ))}

      {/* lantern room */}
      <mesh position={[0, 17.6, 0]} castShadow>
        <cylinderGeometry args={[1.75, 1.9, 2.6, 16]} />
        <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.3} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.cos((i / 4) * Math.PI * 2) * 1.8, 17.6, Math.sin((i / 4) * Math.PI * 2) * 1.8]} castShadow>
          <boxGeometry args={[0.22, 2.7, 0.22]} />
          <meshStandardMaterial {...icingMaterialProps(candy.cream)} />
        </mesh>
      ))}
      <mesh ref={beam} position={[0, 17.6, 0]}>
        <coneGeometry args={[2.6, 9, 4, 1, true]} />
        <meshStandardMaterial color={candy.candyYellow} transparent opacity={0.12} depthWrite={false} />
      </mesh>

      {/* domed red roof + finial */}
      <mesh position={[0, 19.4, 0]} castShadow>
        <sphereGeometry args={[2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
      </mesh>
      <mesh position={[0, 19.3, 0]}>
        <torusGeometry args={[2, 0.24, 8, 24]} />
        <meshStandardMaterial {...frostyMaterialProps(candy.cream)} />
      </mesh>
      <Cherry radius={0.7} position={[0, 21.6, 0]} />
    </group>
  )
}

// =======================================================================
function HarbourHut({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 4.8, 5.4]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>
      {/* candy-striped pyramid roof + scalloped eaves + cherry */}
      <mesh position={[0, 5.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[5.2, 3, 4]} />
        <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.strawberryRich, 5)} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <ScallopEdge key={i} length={6} count={7} radius={0.42} rotationY={(i / 4) * Math.PI * 2} position={[0, 4.8, 0]} />
      ))}
      <Cherry radius={0.6} position={[0, 7.7, 0]} />
      <ArchWindow width={1.5} height={2} position={[0, 2.4, 2.75]} axis="z" dir={1} glow={candy.candyYellow} frame={candy.cream} />
      <mesh position={[2.5, 1.8, 2.75]} castShadow>
        <boxGeometry args={[1.4, 3, 0.2]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbreadDeep)} />
      </mesh>
      <ChocBarrel position={[-3.9, 0.95, 1.5]} r={0.8} />
      <CandyStripePost height={5} radius={0.3} position={[4, 0, -1]} ball ballColor={candy.candyYellow} />
    </group>
  )
}

// =======================================================================
export function ProjectHarbour() {
  useEffect(() => {
    // Keep the broad harbour volume camera-only so the plaza and pier stay walkable
    const id = registerStructureCollider(CX, CZ, COLLIDER_RADIUS, { solid: false })
    const [lhX, lhZ] = harbourLocalToWorld(-20, 3)
    const [hutX, hutZ] = harbourLocalToWorld(13, -7)
    const [gateLX, gateLZ] = harbourLocalToWorld(-7, -PLAZA_R - 2)
    const [gateRX, gateRZ] = harbourLocalToWorld(7, -PLAZA_R - 2)
    const clearSolids = registerSolidCircles([
      { x: lhX, z: lhZ, radius: 4.6 },
      { x: hutX, z: hutZ, radius: 3.8 },
      { x: gateLX, z: gateLZ, radius: 0.85 },
      { x: gateRX, z: gateRZ, radius: 0.85 },
    ])
    return () => {
      unregisterStructureCollider(id)
      clearSolids()
    }
  }, [])
  const bannerSign = useMemo(() => createSignTexture('PROJECTS', { width: 768, height: 176 }), [])

  // scalloped icing rim along the sugar-sand frontage (harbour-local arc)
  const shoreArc = useMemo<[number, number][]>(
    () => Array.from({ length: 16 }, (_, i) => {
      const a = -0.5 + (i / 15) * 2.6
      return [Math.cos(a) * 22 - 2, Math.sin(a) * 12 + 3]
    }),
    [],
  )

  return (
    <group position={[CX, GROUND, CZ]} rotation={[0, WHARF_DIR, 0]}>
      {/* --- sugar-sand shore apron: a tinted graham dune, a glossy wet-sugar
          band at the tideline, a full scalloped cream frill facing the sea,
          gumdrop cobbles + quay clutter so it reads as a candy quay, not a
          plain beach --- */}
      <mesh position={[2, -1.1, 1]} receiveShadow castShadow>
        <cylinderGeometry args={[19, 22, 3, 44]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.sand)} />
      </mesh>
      <mesh position={[2, 0.42, 1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[19, 44]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.vanillaDeep)} />
      </mesh>
      {/* glossy wet-sugar tideline ring */}
      <mesh position={[2, 0.46, 1]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[15.5, 19, 44]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.caramel)} roughness={0.14} metalness={0.15} transparent opacity={0.5} />
      </mesh>
      <Sprinkles count={170} area={34} shape="disc" y={0.5} seed={7} />
      {/* full scalloped cream frill round the seaward arc of the apron */}
      {Array.from({ length: 9 }, (_, i) => {
        const a = -0.35 + (i / 8) * 3.0
        return (
          <ScallopEdge
            key={i}
            length={7.6}
            count={7}
            radius={0.5}
            rotationY={a}
            position={[2 + Math.cos(a) * 20, 0.5, 1 + Math.sin(a) * 12]}
          />
        )
      })}
      <IcingDripTrim points={shoreArc} y={0.55} beadRadius={0.7} droop={0.4} />
      {/* gumdrop cobbles + macarons strewn on the quay */}
      <GumdropRow points={[[-6, 12], [0, 14], [7, 12], [12, 8], [-11, 9], [15, 1], [-14, 3]]} y={0.7} radius={0.55} />
      {[[-9, 6], [9, 5], [3, 10]].map(([x, z], i) => (
        <Macaron key={i} position={[x, 0.9, z]} color={[candy.candyPink, candy.candyTeal, candy.candyYellow][i]} />
      ))}
      {/* a barrel pair + a striped quay parasol */}
      <ChocBarrel position={[-13, 1.15, -1]} r={0.85} />
      <ChocBarrel position={[-11.6, 1.05, 0.4]} r={0.7} />
      <group position={[12.5, 0.5, 6]}>
        <mesh position={[0, 2.6, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 5.2, 8]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 8)} />
        </mesh>
        <mesh position={[0, 5, 0]} scale={[1, 0.5, 1]} castShadow>
          <sphereGeometry args={[3.4, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyPink, 18)} />
        </mesh>
        <ScallopEdge length={6.4} count={13} radius={0.34} position={[0, 4.3, 0]} />
      </group>

      {/* --- landward plaza + PROJECTS gateway --- */}
      <mesh
        position={[0, 0.5, -3]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          if (tryWalkToClick(e)) e.stopPropagation()
        }}
      >
        <circleGeometry args={[PLAZA_R + 1, 40]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
      </mesh>
      <ScallopEdge length={2 * (PLAZA_R + 1)} count={26} radius={0.5} position={[0, 0.5, -3 + PLAZA_R + 1]} />
      <group position={[0, 0, -PLAZA_R - 2]}>
        <CandyStripePost height={10} radius={0.7} position={[-7, 0, 0]} ball ballColor={candy.candyTeal} />
        <CandyStripePost height={10} radius={0.7} position={[7, 0, 0]} ball ballColor={candy.candyPink} />
        <mesh position={[0, 10.4, 0]} castShadow>
          <boxGeometry args={[13, 2.6, 1]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.graham)} />
        </mesh>
        {[0.55, -0.55].map((zz, i) => (
          <mesh key={i} position={[0, 10.4, zz]} rotation={[0, i ? Math.PI : 0, 0]}>
            <planeGeometry args={[12, 2.2]} />
            <meshStandardMaterial map={bannerSign} roughness={0.7} />
          </mesh>
        ))}
        <GumdropRow points={[[-5, 0], [-2, 0], [2, 0], [5, 0]]} y={11.9} radius={0.5} />
        <Bunting from={[-7, 10.2, 0]} to={[7, 10.2, 0]} count={9} sag={1.5} />
        <Cherry radius={0.7} position={[0, 12.9, 0]} />
      </group>
      <Lolly position={[PLAZA_R - 3, 0.5, -PLAZA_R]} color={candy.candyPurple} />
      <Lolly position={[-PLAZA_R + 2, 0.5, -PLAZA_R + 3]} color={candy.candyTeal} />

      <Lighthouse position={[-20, 0.5, 3]} />
      <HarbourHut position={[13, 0.5, -7]} />

      {/* --- the curved main pier + its pilings + bunting posts --- */}
      <PlankPath line={PIER_PTS} width={7} kerb="both" />
      {resample(PIER_PTS, 7).map((p, i) => (
        <Piling key={i} x={p[0]} z={p[1]} r={0.55} />
      ))}
      {[0.28, 0.62, 0.92].map((t, i) => {
        const a = bez(Math.max(0.05, t - 0.02))
        const b = bez(Math.min(0.99, t + 0.02))
        const [px, pz] = bez(t)
        const nx = b[1] - a[1]
        const nz = -(b[0] - a[0])
        const L = Math.hypot(nx, nz) || 1
        return (
          <group key={i}>
            <CandyStripePost height={7} radius={0.28} position={[px - (nx / L) * 4, 0, pz - (nz / L) * 4]} colorA={candy.cream} colorB={candy.candyYellow} />
          </group>
        )
      })}
      <Bunting from={[bez(0.2)[0], 7, bez(0.2)[1]]} to={[bez(0.92)[0], 7, bez(0.92)[1]]} count={14} sag={2} />

      {/* --- one FINGER DOCK + one GALLEON per project --- */}
      {BERTHS.map((b, i) => {
        const project = projects[i]
        return (
          <group key={i} position={[b.root[0], 0, b.root[1]]} rotation={[0, b.yaw, 0]}>
            <PlankPath line={[[0, 0], [0, FINGER_LEN]]} width={FINGER_W} kerb="both" />
            <Piling x={0} z={FINGER_LEN - 1.5} r={0.42} />
            <Piling x={0} z={FINGER_LEN * 0.5} r={0.42} />
            <CandyBollard position={[-FINGER_W / 2 - 0.5, DECK_Y, 2.5]} />
            <CandyBollard position={[-FINGER_W / 2 - 0.5, DECK_Y, FINGER_LEN - 2]} />
            <DockClutter seed={i * 5 + 11} length={FINGER_LEN} />
            <group position={[FINGER_W / 2 + 4.6, 0, FINGER_LEN * 0.5]} rotation={[0, Math.PI / 2, 0]}>
              <Galleon index={i} title={project.title} live={isLive(project.links)} />
            </group>
          </group>
        )
      })}

      {/* --- candy buoys + floating gumdrops in the channel --- */}
      {[
        [bez(0.5)[0] + 16, bez(0.5)[1] + 14, candy.candyRed, 1, true],
        [bez(0.7)[0] + 12, bez(0.7)[1] + 20, candy.candyGreen, 2, true],
        [bez(0.35)[0] + 20, bez(0.35)[1] + 8, candy.candyYellow, 3, false],
        [bez(0.9)[0] + 6, bez(0.9)[1] + 22, candy.candyPurple, 4, false],
        [bez(0.15)[0] + 24, bez(0.15)[1] + 4, candy.candyPink, 5, true],
        [bez(0.6)[0] + 26, bez(0.6)[1] + 16, candy.candyTeal, 6, false],
      ].map(([x, z, c, seed, flag], i) => (
        <Buoy key={i} x={x as number} z={z as number} color={c as string} seed={seed as number} flag={flag as boolean} />
      ))}
      {[
        [bez(0.45)[0] + 10, bez(0.45)[1] + 10],
        [bez(0.8)[0] + 8, bez(0.8)[1] + 12],
        [bez(0.25)[0] + 14, bez(0.25)[1] + 6],
      ].map(([x, z], i) => (
        <FloatingGumdrop key={i} x={x} z={z} seed={i} />
      ))}
    </group>
  )
}

function FloatingGumdrop({ x, z, seed }: { x: number; z: number; seed: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = WATER_Y + 0.2 + Math.sin(clock.elapsedTime * 1.2 + seed) * 0.12
  })
  return (
    <group ref={ref} position={[x, WATER_Y + 0.2, z]}>
      <mesh castShadow>
        <sphereGeometry args={[0.9, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial {...candyShellMaterialProps(CANDY_MIX[seed % CANDY_MIX.length])} />
      </mesh>
    </group>
  )
}
