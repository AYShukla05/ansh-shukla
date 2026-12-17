import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3 } from 'three'
import { SEA_LEVEL } from './islandConfig'
import { getTerrainHeight, islandOutline } from './terrainHeight'
import { fbm2D } from './noise'
import { ice } from './palette'

const SAMPLES = 240

function hash(i: number, salt: number): number {
  const n = Math.sin(i * 91.7 + salt * 47.3 + 11.1) * 43758.5453
  return n - Math.floor(n)
}

interface ShoreRock {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  rotY: number
  rotZ: number
  snowCap: boolean
}

interface IceShelfSlab {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  rotY: number
}

const _m = new Matrix4()
const _p = new Vector3()
const _s = new Vector3()
const _q = new Quaternion()
const _e = new Euler()

function RockInstanced({ items, color }: { items: ShoreRock[]; color: string }) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((b, i) => {
      _p.set(b.x, b.y, b.z)
      _e.set(0.12, b.rotY, b.rotZ)
      _q.setFromEuler(_e)
      _s.set(b.sx, b.sy, b.sz)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} roughness={0.88} metalness={0.05} />
    </instancedMesh>
  )
}

function ShelfInstanced({
  items,
  color,
  roughness,
  transparent = false,
  opacity = 1,
}: {
  items: IceShelfSlab[]
  color: string
  roughness: number
  transparent?: boolean
  opacity?: number
}) {
  const onRef = (mesh: InstancedMesh | null) => {
    if (!mesh || items.length === 0) return
    items.forEach((b, i) => {
      _p.set(b.x, b.y, b.z)
      _e.set(0, b.rotY, 0)
      _q.setFromEuler(_e)
      _s.set(b.rx, b.ry, b.rz)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  if (items.length === 0) return null
  return (
    <instancedMesh ref={onRef} args={[undefined, undefined, items.length]} receiveShadow>
      <cylinderGeometry args={[0.92, 1.0, 1.0, 6]} />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={0.05}
        transparent={transparent}
        opacity={opacity}
      />
    </instancedMesh>
  )
}

/**
 * Fiordland / Sub-Antarctic coastline dressing: instanced dark volcanic basalt
 * crags, snow-dusted sea stacks, and pulsing surf foam & brash-ice shelf slabs ringing the shore.
 */
export function ShorelineFjord() {
  const shelfGroupRef = useRef<Group>(null)
  const surfGroupRef = useRef<Group>(null)

  const { darkRocks, midRocks, snowCaps, iceSlabs, surfSlabs } = useMemo(() => {
    const outline = islandOutline(SAMPLES)
    const dir = new Vector3()
    const dRocks: ShoreRock[] = []
    const mRocks: ShoreRock[] = []
    const caps: ShoreRock[] = []
    const slabs: IceShelfSlab[] = []
    const surfs: IceShelfSlab[] = []

    for (let i = 0; i < outline.length; i++) {
      const [ox, oz] = outline[i]
      dir.set(ox, 0, oz).normalize()
      let wx = ox
      let wz = oz
      let found = false
      for (let step = 0; step < 30; step++) {
        if (getTerrainHeight(wx, wz) < SEA_LEVEL + 0.15) {
          found = true
          break
        }
        wx += dir.x * 2.2
        wz += dir.z * 2.2
      }
      if (!found) continue

      const clumping = 0.5 + 0.5 * fbm2D(wx * 0.05, wz * 0.05, 3)

      // Dark basalt fjord boulders at waterline
      if (clumping > 0.28) {
        const count = clumping > 0.66 ? 2 : 1
        for (let k = 0; k < count; k++) {
          const jx = (hash(i * 3 + k, 1) - 0.5) * 4.5
          const jz = (hash(i * 3 + k, 2) - 0.5) * 4.5
          const sx = 2.1 + hash(i * 3 + k, 3) * 2.6
          const sy = 1.6 + clumping * 2.4 + hash(i * 3 + k, 4) * 1.4
          const sz = 2.0 + hash(i * 3 + k, 5) * 2.4
          const rx = wx - dir.x * 1.5 + jx
          const rz = wz - dir.z * 1.5 + jz
          const item: ShoreRock = {
            x: rx,
            y: SEA_LEVEL + sy * 0.32,
            z: rz,
            sx,
            sy,
            sz,
            rotY: hash(i + k, 6) * Math.PI * 2,
            rotZ: (hash(i + k, 7) - 0.5) * 0.35,
            snowCap: sy > 2.3,
          }
          if ((i + k) % 2 === 0) dRocks.push(item)
          else mRocks.push(item)
          if (item.snowCap) {
            caps.push({
              ...item,
              y: item.y + sy * 0.62,
              sx: sx * 0.72,
              sy: sy * 0.25,
              sz: sz * 0.72,
            })
          }
        }
      }

      // Coastal brash-ice shelf slabs + frosty surf wash slightly seaward
      if (i % 2 === 0) {
        const rr = 2.8 + hash(i, 10) * 3.4
        slabs.push({
          x: wx + dir.x * (2.2 + hash(i, 11) * 2.5),
          y: SEA_LEVEL + 0.14,
          z: wz + dir.z * (2.2 + hash(i, 11) * 2.5),
          rx: rr,
          ry: 0.42,
          rz: rr * (0.7 + hash(i, 12) * 0.5),
          rotY: hash(i, 13) * Math.PI,
        })
      }
      surfs.push({
        x: wx + dir.x * 1.4,
        y: SEA_LEVEL + 0.06,
        z: wz + dir.z * 1.4,
        rx: 2.8 + hash(i, 15) * 2.0,
        ry: 0.18,
        rz: 2.8 + hash(i, 15) * 2.0,
        rotY: hash(i, 16) * Math.PI,
      })
    }

    return { darkRocks: dRocks, midRocks: mRocks, snowCaps: caps, iceSlabs: slabs, surfSlabs: surfs }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (shelfGroupRef.current) {
      shelfGroupRef.current.position.y = Math.sin(t * 0.65) * 0.08
    }
    if (surfGroupRef.current) {
      const surge = 1 + Math.sin(t * 1.05) * 0.0085
      surfGroupRef.current.scale.set(surge, 1, surge)
      surfGroupRef.current.position.y = Math.sin(t * 1.05 + 0.6) * 0.05
    }
  })

  return (
    <group>
      <RockInstanced items={darkRocks} color={ice.basaltDark} />
      <RockInstanced items={midRocks} color={ice.basaltMid} />
      <RockInstanced items={snowCaps} color={ice.snowBright} />
      <group ref={shelfGroupRef}>
        <ShelfInstanced items={iceSlabs} color={ice.glacierIce} roughness={0.28} />
      </group>
      <group ref={surfGroupRef}>
        <ShelfInstanced items={surfSlabs} color={ice.oceanFoam} roughness={0.85} transparent opacity={0.58} />
      </group>
    </group>
  )
}
