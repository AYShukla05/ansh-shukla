import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  RepeatWrapping,
  ShapeGeometry,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from 'three'
import { setWalkTarget } from './elephantState'
import { GujaratHeritage } from './GujaratHeritage'
import { IndianHorizon } from './IndianHorizon'
import { royal } from './palette'
import {
  buildIslandThreeShape,
  buildPeninsulaThreeShape,
  clampToWorldBounds,
  isInsideIndiaMainland,
  OFFSHORE_ISLANDS,
} from './peninsulaShape'
import { getRoyalTextures } from './proceduralTextures'
import { playWaterSplash } from './royalAudio'
import { useRoyalStore } from './royalStore'
import { clamp01, fbm, smoothstep } from './terrainBiomes'
import { getInteriorMountainHeight, getRiverBankFactor, getTerrainHeight, INDIA_LAKES, INDIA_RIVERS } from './terrainHeight'

/**
 * Single continuous FBM-blended vertex-colored mainland terrain & interior mountain mesh.
 * Eliminates harsh circular biome discs & solid white/desert borders:
 *  - North Himalayas & Arunachal blend emerald valleys -> pine slopes -> rocky granite -> snow strictly on highest peaks!
 *  - Thar Desert blends organically from olive plains -> warm savanna -> golden sand dunes.
 *  - Great Rann of Kutch fades seamlessly into crystalline hexagonal salt flats.
 */
function buildMainlandBiomeGeometry(): BufferGeometry {
  const segX = 172
  const segZ = 172
  const minX = -124
  const maxX = 228
  const minZ = -212
  const maxZ = 156

  const cols = segX + 1
  const rows = segZ + 1
  const count = cols * rows

  const positions = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const indices: number[] = []
  const insideFlags = new Uint8Array(count)
  const heights = new Float32Array(count)

  let ptr = 0
  for (let j = 0; j < rows; j++) {
    const vz = j / segZ
    const z = minZ + (maxZ - minZ) * vz
    for (let i = 0; i < cols; i++) {
      const vx = i / segX
      const x = minX + (maxX - minX) * vx
      const inside = isInsideIndiaMainland(x, z)
      insideFlags[ptr] = inside ? 1 : 0
      const h = inside ? getInteriorMountainHeight(x, z) : -0.46
      heights[ptr] = h
      positions[ptr * 3] = x
      positions[ptr * 3 + 1] = inside ? Math.max(-0.004, h) : -0.46
      positions[ptr * 3 + 2] = z
      uvs[ptr * 2] = vx * 26
      uvs[ptr * 2 + 1] = vz * 26
      ptr++
    }
  }

  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      // Skip fully ocean quads so coastline stays razor crisp with zero wasted triangles
      if (insideFlags[a] || insideFlags[b] || insideFlags[c] || insideFlags[d]) {
        indices.push(a, c, b, b, c, d)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  const normals = geo.getAttribute('normal') as BufferAttribute
  const colors = new Float32Array(count * 3)

  // Palette swatches for smooth noise-blended biogeography
  const cEmerald = new Color('#3c7a40')
  const cTropical = new Color('#2e6f3a')
  const cSalForest = new Color('#255831')
  const cSavanna = new Color('#7f944d')
  const cAlluvial = new Color('#b59a5e')
  const cDeccan = new Color('#6d6153')
  const cThar = new Color('#ddb06c')
  const cTharDeep = new Color('#c48f48')
  const cRannSalt = new Color('#eef4f9')
  const cDeodar = new Color('#27543a')
  const cAlpineRock = new Color('#5e6875')
  const cAlpineLight = new Color('#7c8796')
  const cSnow = new Color('#f1f6fc')
  const cBeach = new Color('#e4cc98')
  const cTmp = new Color()
  const cRegion = new Color()

  for (let k = 0; k < count; k++) {
    const x = positions[k * 3]
    const z = positions[k * 3 + 2]
    const h = heights[k]
    const ny = Math.max(0, normals.getY(k))

    // Domain warp noise so NO straight geographic line exists anywhere on India!
    const wx = (fbm(x * 0.032 + 2.4, z * 0.032 + 1.1, 3) - 0.5) * 28
    const wz = (fbm(x * 0.032 + 7.8, z * 0.032 + 5.3, 3) - 0.5) * 28
    const rx = x + wx
    const rz = z + wz
    const texNoise = fbm(x * 0.09 + 4.1, z * 0.09 + 2.9, 2)

    // Base lush heartland green with organic variation
    cTmp.copy(cEmerald).lerp(cTropical, texNoise * 0.55)

    // Central India Sal forests (Madhya Pradesh / Chhattisgarh)
    const salMask = Math.exp(-Math.pow((rx - 36) / 28, 2) - Math.pow((rz + 42) / 24, 2))
    cTmp.lerp(cSalForest, clamp01(salMask * 0.9))

    // Deccan basalt plateau (Maharashtra / Telangana)
    const deccanMask = Math.exp(-Math.pow((rx + 36) / 26, 2) - Math.pow((rz - 42) / 24, 2))
    cTmp.lerp(cDeccan, clamp01(deccanMask * 0.62))

    // Eastern Bengal/Odisha fertile golden alluvial plains
    const eastMask = Math.exp(-Math.pow((rx - 64) / 28, 2) - Math.pow((rz - 8) / 30, 2))
    cTmp.lerp(cSavanna.clone().lerp(cAlluvial, 0.55), clamp01(eastMask * 0.68))

    // Punjab fertile five-river wheat & mustard plains (mainland NW transitioning seamlessly across border)
    const punjabMask = Math.exp(-Math.pow((rx + 38) / 26, 2) - Math.pow((rz + 114) / 22, 2))
    if (punjabMask > 0.08) {
      const stripe = Math.sin(x * 0.24 + Math.cos(z * 0.18) * 1.2) * 0.5 + 0.5
      const crop = cRegion.copy(cSavanna).lerp(cAlluvial, 0.45 + stripe * 0.35)
      cTmp.lerp(crop, clamp01(punjabMask * 0.82))
    }

    // Gujarat Kathiawar / Gir dry forest & golden-olive savanna (strictly SOUTH of Rann of Kutch — NOT Thar Desert!)
    const girMask = Math.exp(-Math.pow((rx + 78) / 26, 2) - Math.pow((rz + 6) / 20, 2))
    cTmp.lerp(cSavanna, clamp01(girMask * 0.72))

    // Western Rajasthan Thar Desert — strictly NORTH of Rann of Kutch (z < -42)!
    const tharNorthGate = smoothstep(-40, -54, rz)
    const tharDist = Math.hypot((rx + 68) / 30, (rz + 72) / 30)
    const tharEdge = (1 - smoothstep(0.45, 1.32, tharDist)) * tharNorthGate
    const duneCrest = smoothstep(1.2, 4.4, h)
    const tharCol = cRegion.copy(cThar).lerp(cTharDeep, texNoise * 0.48 + (1 - duneCrest) * 0.35)
    tharCol.lerp(cBeach, duneCrest * 0.45)
    cTmp.lerp(cSavanna, smoothstep(0.05, 0.45, tharEdge) * (1 - smoothstep(0.45, 0.85, tharEdge)) * 0.65)
    cTmp.lerp(tharCol, smoothstep(0.28, 0.92, tharEdge))

    // Great Rann of Kutch shimmering crystalline salt crust (strictly separating Gujarat south & Thar north)
    const rannDist = Math.hypot((rx + 90) / 13.5, (rz + 35) / 9.5)
    const rannMask = 1 - smoothstep(0.45, 1.08, rannDist)
    cTmp.lerp(cRannSalt, rannMask * 0.86)

    // Warm golden southern tip & coastal sand drift
    const southMask = smoothstep(92, 134, rz)
    cTmp.lerp(cBeach, southMask * 0.34)

    // Himalayan elevation biome ramp (STRICTLY Kashmir, Ladakh, Himachal, Uttarakhand & Arunachal — NEVER Rajasthan/Punjab!):
    const isNorth = rz < -92 && rx >= -46
    const isArunachal = rx > 92 && rz < -28
    if (isNorth || isArunachal) {
      const mtnZone = Math.max(
        smoothstep(-92, -120, rz) * smoothstep(-46, -24, rx),
        smoothstep(92, 122, rx) * smoothstep(-28, -54, rz),
      )
      // Keep lower valleys verdant green (like Kashmir, Kullu, Tawang valleys!)
      const pineMask = smoothstep(0.9, 5.2, h) * mtnZone
      cTmp.lerp(cDeodar, pineMask * 0.78)
      // Rocky granite slopes on mid/steep elevations
      const rockMask = smoothstep(4.8, 10.2, h) * (0.45 + 0.55 * (1 - smoothstep(0.55, 0.88, ny)))
      cRegion.copy(cAlpineRock).lerp(cAlpineLight, texNoise * 0.55)
      cTmp.lerp(cRegion, clamp01(rockMask * mtnZone))
      // Crisp snow ONLY on highest peaks and gentler upward crests (never solid white plains!)
      const peakNoise = fbm(x * 0.08 + 1.3, z * 0.08 + 6.7, 2) * 2.2
      const snowMask =
        smoothstep(9.2 + peakNoise, 14.5 + peakNoise, h) *
        smoothstep(0.56, 0.84, ny) *
        mtnZone
      cTmp.lerp(cSnow, clamp01(snowMask * 0.96))
    } else if (h > 2.4) {
      // Western Ghats / Aravalli rocky & mossy crests
      const crestT = smoothstep(2.4, 7.6, h)
      const rockCol = x < -42 && z < -42 ? cAlpineLight : cDeodar
      cTmp.lerp(rockCol, crestT * 0.55)
    }

    // Soft sandy/pebble shoreline rim around India's carved alpine, oasis & coastal lakes
    for (const lake of INDIA_LAKES) {
      const dx = x - lake.cx
      const dz = z - lake.cz
      const c = Math.cos(-lake.rot)
      const s = Math.sin(-lake.rot)
      const norm = Math.hypot((dx * c - dz * s) / lake.rx, (dx * s + dz * c) / lake.rz)
      if (norm < 1.35) {
        const rim = 1 - smoothstep(0.75, 1.28, norm)
        cTmp.lerp(cBeach, rim * 0.65)
      }
    }

    // Soft warm sandy alluvial banks highlighting India's 8 great flowing river channels
    const riverBank = getRiverBankFactor(x, z)
    if (riverBank.inChannel > 0.05) {
      cTmp.lerp(cBeach, riverBank.inChannel * 0.58)
    }

    colors[k * 3] = cTmp.r
    colors[k * 3 + 1] = cTmp.g
    colors[k * 3 + 2] = cTmp.b
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}

/** Gently bobbing Kerala wooden kettuvallam houseboat sailing south off the Malabar coast */
function KeralaHouseboat() {
  const boatRef = useRef<Group>(null)
  const lampRef = useRef<MeshStandardMaterial>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (boatRef.current) {
      boatRef.current.position.x = -34 + Math.sin(t * 0.12) * 18
      boatRef.current.position.z = 148 + Math.cos(t * 0.12) * 6
      boatRef.current.position.y = -0.58 + Math.sin(t * 1.4) * 0.12
      boatRef.current.rotation.y = Math.cos(t * 0.12) > 0 ? 0.15 : Math.PI - 0.15
      boatRef.current.rotation.z = Math.sin(t * 1.1) * 0.03
    }
    if (lampRef.current) {
      const mood = useRoyalStore.getState().weatherMood
      lampRef.current.emissiveIntensity = mood === 'diwali' ? 2.4 : mood === 'sunset' ? 1.5 : 0.45
    }
  })

  return (
    <group ref={boatRef} position={[-34, -0.58, 148]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[10.5, 1.1, 2.8]} />
        <meshStandardMaterial color={royal.woodTeak} roughness={0.78} />
      </mesh>
      <mesh position={[6.1, 0.85, 0]} rotation={[0, 0, 0.42]}>
        <boxGeometry args={[2.6, 0.7, 1.8]} />
        <meshStandardMaterial color={royal.woodTeak} roughness={0.78} />
      </mesh>
      <mesh position={[-6.0, 0.8, 0]} rotation={[0, 0, -0.38]}>
        <boxGeometry args={[2.4, 0.65, 1.8]} />
        <meshStandardMaterial color={royal.woodTeak} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.85, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.55, 1.55, 7.2, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color={royal.thatchGold} roughness={0.92} />
      </mesh>
      <mesh position={[6.9, 1.9, 0]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshStandardMaterial ref={lampRef} color="#fde68a" emissive="#f59e0b" emissiveIntensity={0.45} />
      </mesh>
    </group>
  )
}

/** Slender wooden Kerala Chundan Vallam (Snake Boat) with trailing V-wake foam */
function KeralaSnakeBoat() {
  const ref = useRef<Group>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (ref.current) {
      ref.current.position.x = 68 + Math.sin(t * 0.16 + 1.2) * 20
      ref.current.position.z = 132 + Math.cos(t * 0.24) * 8
      ref.current.position.y = -0.66 + Math.sin(t * 1.8) * 0.08
      ref.current.rotation.y = Math.cos(t * 0.16 + 1.2) > 0 ? Math.PI + 0.1 : 0.1
    }
  })

  return (
    <group ref={ref} position={[68, -0.66, 132]}>
      <mesh castShadow position={[0, 0.34, 0]}>
        <boxGeometry args={[12.4, 0.56, 1.15]} />
        <meshStandardMaterial color="#3b2316" roughness={0.76} />
      </mesh>
      <mesh position={[-6.7, 1.45, 0]} rotation={[0, 0, -0.58]}>
        <boxGeometry args={[2.8, 0.42, 0.72]} />
        <meshStandardMaterial color="#4a2b1a" roughness={0.72} />
      </mesh>
      <mesh position={[-7.6, 2.35, 0]} rotation={[0, 0, -0.15]}>
        <boxGeometry args={[0.9, 1.1, 0.32]} />
        <meshStandardMaterial color={royal.gold} metalness={0.72} roughness={0.32} />
      </mesh>
      {[-3.2, -1.6, 0, 1.6, 3.2].map((ox, i) => (
        <mesh key={i} position={[ox, 0.92, 0]}>
          <cylinderGeometry args={[0.14, 0.2, 0.85, 6]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#fef3c7' : '#dc2626'} roughness={0.78} />
        </mesh>
      ))}
      {[-0.45, 0.45].map((wz, wi) => (
        <mesh key={wi} rotation={[-Math.PI / 2, 0, wz * 0.45]} position={[-9.8, -0.14, wz * 2.2]}>
          <planeGeometry args={[7.2, 0.42]} />
          <meshBasicMaterial color="#e0f7fa" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/** Interactive Kochi Cheena Vala cantilevered Chinese fishing nets seated right along the wooden pier */
function KochiFishingNets() {
  const pivotRefs = useRef<(Group | null)[]>([])
  const curDipRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const lowered = useRoyalStore.getState().netsLowered
    const targetDip = lowered ? 0.38 : 0.0
    curDipRef.current += (targetDip - curDipRef.current) * Math.min(1, dt * 2.2)
    pivotRefs.current.forEach((p, i) => {
      if (!p) return
      const sway = Math.sin(clock.elapsedTime * 0.85 + i * 1.4) * 0.035
      p.rotation.x = curDipRef.current + sway
    })
  })

  const handleToggle = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    useRoyalStore.getState().toggleNetsLowered()
    playWaterSplash()
  }

  return (
    <group
      position={[-38, -0.35, 144]}
      rotation={[0, -0.58, 0]}
      name="kochi-fishing-nets"
      onClick={handleToggle}
    >
      {[0, 12, 24].map((ox, i) => (
        <group key={i} position={[ox, 0, i === 1 ? 3.2 : 0]} rotation={[0, i * 0.1 - 0.08, 0]}>
          {[-2.2, 2.2].map((px) => (
            <mesh key={px} castShadow position={[px, 1.6, -2.0]}>
              <cylinderGeometry args={[0.24, 0.32, 4.8, 6]} />
              <meshStandardMaterial color="#4f3320" roughness={0.92} />
            </mesh>
          ))}
          <group
            ref={(g) => {
              pivotRefs.current[i] = g
            }}
            position={[0, 2.6, 0]}
          >
            <mesh castShadow position={[0, 2.6, 3.6]} rotation={[0.62, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.22, 13.5, 6]} />
              <meshStandardMaterial color="#6e4a2b" roughness={0.9} />
            </mesh>
            <mesh position={[-3.2, 3.6, 8.2]} rotation={[0.38, -0.45, -0.35]}>
              <cylinderGeometry args={[0.09, 0.14, 9.2, 5]} />
              <meshStandardMaterial color="#7a5332" roughness={0.9} />
            </mesh>
            <mesh position={[3.2, 3.6, 8.2]} rotation={[0.38, 0.45, 0.35]}>
              <cylinderGeometry args={[0.09, 0.14, 9.2, 5]} />
              <meshStandardMaterial color="#7a5332" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.6, 9.6]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[4.8, 3.8, 4]} />
              <meshBasicMaterial color="#1f2937" wireframe transparent opacity={0.58} />
            </mesh>
            <mesh position={[0, -0.6, -3.4]}>
              <dodecahedronGeometry args={[0.85, 0]} />
              <meshStandardMaterial color="#64748b" roughness={0.94} flatShading />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/** Lush tropical coconut palm with curving segmented trunk, coconuts & graceful arching fronds */
function CoastalPalm({
  x,
  y = 0.06,
  z,
  scale = 1,
  lean = 0.14,
}: {
  x: number
  y?: number
  z: number
  scale?: number
  lean?: number
}) {
  return (
    <group position={[x, y, z]} scale={[scale, scale, scale]} rotation={[0, x * 0.3 + z * 0.2, lean]}>
      <mesh castShadow position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.2, 0.35, 3.8, 8]} />
        <meshStandardMaterial color="#7c4a26" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0.28, 4.4, 0]} rotation={[0, 0, -0.15]}>
        <cylinderGeometry args={[0.15, 0.22, 3.0, 8]} />
        <meshStandardMaterial color="#87542d" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0.62, 6.4, 0]} rotation={[0, 0, -0.24]}>
        <cylinderGeometry args={[0.11, 0.15, 1.7, 7]} />
        <meshStandardMaterial color="#8b5a33" roughness={0.92} />
      </mesh>
      <group position={[0.82, 7.1, 0]}>
        {[0, 2.1, 4.2].map((ca, ci) => (
          <mesh key={ci} position={[Math.cos(ca) * 0.24, -0.22, Math.sin(ca) * 0.24]}>
            <sphereGeometry args={[0.18, 7, 7]} />
            <meshStandardMaterial color="#5c3a1e" roughness={0.85} />
          </mesh>
        ))}
        {[0, 0.89, 1.79, 2.68, 3.58, 4.48, 5.38].map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[1.1, 0.18, 0]} rotation={[0, 0, 0.16]}>
              <boxGeometry args={[2.2, 0.06, 0.56]} />
              <meshStandardMaterial color={i % 2 === 0 ? royal.palmGreen : '#2e6b3d'} roughness={0.8} />
            </mesh>
            <mesh position={[2.75, -0.32, 0]} rotation={[0, 0, -0.44]}>
              <boxGeometry args={[1.9, 0.05, 0.38]} />
              <meshStandardMaterial color={royal.palmGreen} roughness={0.84} />
            </mesh>
            <mesh position={[3.85, -1.05, 0]} rotation={[0, 0, -0.82]}>
              <boxGeometry args={[1.0, 0.04, 0.22]} />
              <meshStandardMaterial color="#3c7d48" roughness={0.86} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function createSoftRadialTexture(stops: [number, string][]): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2)
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new CanvasTexture(canvas)
}

/** Procedural craggy multi-peak volcanic karst geometry for Andaman & Nicobar islands */
function buildKarstIslandGeometry(rx: number, rz: number, height: number, seed: number): BufferGeometry {
  const seg = 22
  const geo = new BufferGeometry()
  const count = (seg + 1) * (seg + 1)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const indices: number[] = []
  const cSand = new Color('#efe2bc')
  const cMoss = new Color('#2d6e3d')
  const cJungle = new Color('#1f522d')
  const cCliff = new Color('#4d5852')
  const tmp = new Color()

  let p = 0
  for (let j = 0; j <= seg; j++) {
    const vz = (j / seg) * 2 - 1
    for (let i = 0; i <= seg; i++) {
      const vx = (i / seg) * 2 - 1
      const r = Math.hypot(vx, vz)
      const mask = Math.max(0, 1 - smoothstep(0.55, 1.0, r))
      const n1 = fbm(vx * 2.4 + seed, vz * 2.4 + seed * 1.7, 3)
      const n2 = Math.abs(fbm(vx * 4.5 + seed * 0.6, vz * 4.5 - seed, 2) - 0.5) * 2
      const ridge = Math.pow(mask, 1.25) * (0.42 + n1 * 0.85 + n2 * 0.35)
      const y = -0.35 + ridge * height
      positions[p * 3] = vx * rx
      positions[p * 3 + 1] = y
      positions[p * 3 + 2] = vz * rz

      if (y < 0.25) tmp.copy(cSand)
      else if (y < height * 0.38) tmp.copy(cMoss).lerp(cJungle, n1)
      else tmp.copy(cJungle).lerp(cCliff, smoothstep(height * 0.55, height * 0.92, y) * 0.55)
      colors[p * 3] = tmp.r
      colors[p * 3 + 1] = tmp.g
      colors[p * 3 + 2] = tmp.b
      p++
    }
  }
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i
      const b = a + 1
      const c = a + seg + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Procedural irregular ribbed basalt caldera for active Barren Island volcano */
function buildBarrenCalderaGeometry(): BufferGeometry {
  const seg = 28
  const geo = new BufferGeometry()
  const count = (seg + 1) * (seg + 1)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const indices: number[] = []
  const cShore = new Color('#2d3133')
  const cBasalt = new Color('#3f3936')
  const cAsh = new Color('#5c524c')
  const cMagma = new Color('#ff6b1a')
  const tmp = new Color()

  let p = 0
  for (let j = 0; j <= seg; j++) {
    const vz = (j / seg) * 2 - 1
    for (let i = 0; i <= seg; i++) {
      const vx = (i / seg) * 2 - 1
      const r = Math.hypot(vx, vz)
      const angle = Math.atan2(vz, vx)
      const ribs = Math.sin(angle * 7 + fbm(vx * 3, vz * 3, 2) * 3.2) * 0.5 + 0.5
      const outerMask = 1 - smoothstep(0.55, 1.0, r)
      const craterDip = 1 - smoothstep(0.06, 0.28, r)
      const rimNoise = fbm(vx * 4 + 2.1, vz * 4 - 1.4, 3) * 1.4
      const rawH = Math.pow(outerMask, 1.15) * (9.2 + ribs * 1.45 + rimNoise)
      const y = -0.5 + rawH - craterDip * 2.8
      positions[p * 3] = vx * 9.8
      positions[p * 3 + 1] = y
      positions[p * 3 + 2] = vz * 9.8

      if (r < 0.24) tmp.copy(cMagma).lerp(cAsh, smoothstep(0.08, 0.24, r))
      else if (y < 2.2) tmp.copy(cShore).lerp(cBasalt, smoothstep(0, 2.2, y))
      else tmp.copy(cBasalt).lerp(cAsh, ribs * 0.45 + rimNoise * 0.15)
      colors[p * 3] = tmp.r
      colors[p * 3 + 1] = tmp.g
      colors[p * 3 + 2] = tmp.b
      p++
    }
  }
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i
      const b = a + 1
      const c = a + seg + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Rich Sculpted Offshore Archipelagos:
 *  - Lakshadweep: luminous turquoise ring coral atoll, reef shelf, 4 palm islets, wooden jetty & beacon lighthouse!
 *  - Andaman & Nicobar: craggy volcanic karst chain, Radhanagar crescent beach, feathered coral reefs & ribbed Barren Island!
 *  - Sri Lanka: lush island with lighthouse overlooking Palk Strait.
 */
function OffshoreIslands({ onGroundClick }: { onGroundClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const sriLanka = OFFSHORE_ISLANDS.find((i) => i.id === 'sri-lanka')!
  const lakshadweep = OFFSHORE_ISLANDS.find((i) => i.id === 'lakshadweep')!
  const andaman = OFFSHORE_ISLANDS.find((i) => i.id === 'andaman')!
  const nicobar = OFFSHORE_ISLANDS.find((i) => i.id === 'nicobar')!
  const smokeRefs = useRef<(Group | null)[]>([])

  const reefTex = useMemo(
    () =>
      createSoftRadialTexture([
        [0.0, 'rgba(45, 212, 191, 0.72)'],
        [0.45, 'rgba(20, 184, 166, 0.45)'],
        [0.75, 'rgba(14, 165, 233, 0.2)'],
        [1.0, 'rgba(14, 165, 233, 0.0)'],
      ]),
    [],
  )
  const smokeTex = useMemo(
    () =>
      createSoftRadialTexture([
        [0.0, 'rgba(226, 232, 240, 0.56)'],
        [0.45, 'rgba(203, 213, 225, 0.34)'],
        [1.0, 'rgba(203, 213, 225, 0.0)'],
      ]),
    [],
  )
  const barrenGeo = useMemo(() => buildBarrenCalderaGeometry(), [])
  const karstDefs = useMemo(
    () => [
      { x: andaman.cx - 1.5, z: andaman.cz - 15.5, rx: 6.2, rz: 9.0, h: 6.0, palms: 3, seed: 1.4 },
      { x: andaman.cx + 0.6, z: andaman.cz - 1.2, rx: 7.8, rz: 10.6, h: 7.4, palms: 4, seed: 3.7 },
      { x: andaman.cx - 1.0, z: andaman.cz + 13.8, rx: 5.8, rz: 7.8, h: 5.2, palms: 3, seed: 5.9 },
      { x: andaman.cx + 12.2, z: andaman.cz + 4.0, rx: 5.0, rz: 7.2, h: 4.5, palms: 3, seed: 8.1 },
      { x: nicobar.cx, z: nicobar.cz - 4.0, rx: 5.8, rz: 7.2, h: 5.4, palms: 3, seed: 11.2 },
      { x: nicobar.cx + 2.4, z: nicobar.cz + 8.2, rx: 5.2, rz: 6.0, h: 4.8, palms: 2, seed: 14.5 },
    ],
    [andaman.cx, andaman.cz, nicobar.cx, nicobar.cz],
  )
  const karstGeos = useMemo(
    () => karstDefs.map((d) => buildKarstIslandGeometry(d.rx, d.rz, d.h, d.seed)),
    [karstDefs],
  )

  const sriGeos = useMemo(
    () => ({
      foam: new ShapeGeometry(buildIslandThreeShape(sriLanka, 4.8, 30)),
      sand: new ShapeGeometry(buildIslandThreeShape(sriLanka, 1.2, 28)),
      grass: new ShapeGeometry(buildIslandThreeShape(sriLanka, -2.6, 26)),
      cliff: new ExtrudeGeometry(buildIslandThreeShape(sriLanka, 1.4, 26), {
        depth: 1.6,
        bevelEnabled: true,
        bevelThickness: 0.2,
        bevelSize: 0.3,
        bevelSegments: 1,
      }),
    }),
    [sriLanka],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    smokeRefs.current.forEach((p, idx) => {
      if (!p) return
      const phase = (t * 0.28 + idx * 0.2) % 1
      p.position.y = 7.4 + phase * 14.5
      p.position.x = phase * 5.2 + Math.sin(t * 0.7 + idx) * 0.9
      const s = 1.6 + phase * 3.8
      p.scale.set(s, s, 1)
    })
  })

  return (
    <group name="india-offshore-islands">
      {/* 1. SRI LANKA */}
      <group name="island-sri-lanka">
        <mesh geometry={sriGeos.foam} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.8, 0]}>
          <meshBasicMaterial color="#e0f7fa" transparent opacity={0.44} depthWrite={false} />
        </mesh>
        <mesh geometry={sriGeos.cliff} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.9, 0]} receiveShadow>
          <meshStandardMaterial color="#b48a5b" roughness={0.9} />
        </mesh>
        <mesh geometry={sriGeos.sand} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow onClick={onGroundClick}>
          <meshStandardMaterial color={royal.beachSand} roughness={0.92} />
        </mesh>
        <mesh geometry={sriGeos.grass} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow onClick={onGroundClick}>
          <meshStandardMaterial color={royal.emeraldLawn} roughness={0.9} />
        </mesh>
        {Array.from({ length: sriLanka.palms }).map((_, pi) => {
          const ang = (pi / sriLanka.palms) * Math.PI * 2 + 0.5
          return (
            <CoastalPalm
              key={pi}
              x={sriLanka.cx + Math.cos(ang) * sriLanka.rx * 0.48}
              z={sriLanka.cz + Math.sin(ang) * sriLanka.rz * 0.48}
              scale={0.95 + (pi % 2) * 0.22}
            />
          )
        })}
        <group position={[sriLanka.cx - 4, 0.12, sriLanka.cz - 4]}>
          <mesh castShadow position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.85, 1.35, 6.4, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.55} />
          </mesh>
          <mesh position={[0, 4.2, 0]}>
            <cylinderGeometry args={[1.0, 1.08, 1.2, 10]} />
            <meshStandardMaterial color="#dc2626" roughness={0.6} />
          </mesh>
          <mesh position={[0, 6.8, 0]}>
            <sphereGeometry args={[0.72, 10, 10]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>
      </group>

      {/* 2. LAKSHADWEEP CORAL RING ATOLL (Turquoise lagoon, reef shelf, 4 palm islets, jetty & lighthouse) */}
      <group name="island-lakshadweep" position={[lakshadweep.cx, 0, lakshadweep.cz]}>
        {/* Outer cobalt reef shelf */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.84, 0]}>
          <ringGeometry args={[12.0, 22.0, 48]} />
          <meshBasicMaterial color="#0ea5e9" transparent opacity={0.34} depthWrite={false} />
        </mesh>
        {/* Glowing turquoise shallow coral lagoon pool inside the atoll */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]} onClick={onGroundClick}>
          <circleGeometry args={[14.8, 48]} />
          <meshBasicMaterial color="#2dd4bf" transparent opacity={0.68} depthWrite={false} />
        </mesh>
        {/* White coral surf ring around the barrier reef */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.75, 0]}>
          <ringGeometry args={[14.2, 15.6, 48]} />
          <meshBasicMaterial color="#ecfeff" transparent opacity={0.58} depthWrite={false} />
        </mesh>
        {/* Curving crescent sandbar islet (Agatti / Bangaram style) + 3 companion islets */}
        {[
          { x: -6.2, z: -2.4, rx: 5.2, rz: 9.2, rot: 0.25, palms: 3, lh: true },
          { x: 6.8, z: -5.8, rx: 3.8, rz: 4.6, rot: -0.4, palms: 2, lh: false },
          { x: 7.4, z: 4.8, rx: 4.2, rz: 5.2, rot: 0.35, palms: 2, lh: false },
          { x: -2.2, z: 9.2, rx: 4.4, rz: 3.2, rot: -0.15, palms: 2, lh: false },
        ].map((islet, ii) => (
          <group key={ii} position={[islet.x, 0, islet.z]} rotation={[0, islet.rot, 0]}>
            <mesh scale={[islet.rx, 0.72, islet.rz]} position={[0, -0.18, 0]} receiveShadow onClick={onGroundClick}>
              <sphereGeometry args={[1, 20, 12]} />
              <meshStandardMaterial color="#fbf4df" roughness={0.9} />
            </mesh>
            <mesh scale={[islet.rx * 0.68, 0.66, islet.rz * 0.68]} position={[0, -0.02, 0]} receiveShadow onClick={onGroundClick}>
              <sphereGeometry args={[1, 16, 10]} />
              <meshStandardMaterial color="#358246" roughness={0.88} />
            </mesh>
            {Array.from({ length: islet.palms }).map((_, pi) => (
              <CoastalPalm
                key={pi}
                x={Math.cos(pi * 2.1) * islet.rx * 0.32}
                y={0.4}
                z={Math.sin(pi * 2.1) * islet.rz * 0.36}
                scale={0.78 + (pi % 2) * 0.16}
                lean={pi % 2 === 0 ? 0.22 : -0.18}
              />
            ))}
            {islet.lh && (
              <>
                {/* Wooden lagoon jetty reaching into the turquoise waters */}
                <group position={[islet.rx + 1.4, 0.18, 0.5]}>
                  <mesh receiveShadow castShadow position={[0, 0, 0]}>
                    <boxGeometry args={[6.2, 0.22, 1.8]} />
                    <meshStandardMaterial color="#78492a" roughness={0.88} />
                  </mesh>
                  {[-2.2, 0.4, 2.6].map((jx) => (
                    <mesh key={jx} position={[jx, -0.55, 0]}>
                      <cylinderGeometry args={[0.16, 0.18, 1.2, 6]} />
                      <meshStandardMaterial color="#4a2c17" roughness={0.92} />
                    </mesh>
                  ))}
                </group>
                {/* Minicoy-inspired coastal lighthouse */}
                <group position={[-0.8, 0.48, -3.0]}>
                  <mesh castShadow position={[0, 3.0, 0]}>
                    <cylinderGeometry args={[0.68, 1.05, 6.0, 10]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 2.2, 0]}>
                    <cylinderGeometry args={[0.88, 0.94, 0.9, 10]} />
                    <meshStandardMaterial color="#dc2626" roughness={0.58} />
                  </mesh>
                  <mesh position={[0, 4.4, 0]}>
                    <cylinderGeometry args={[0.74, 0.8, 0.9, 10]} />
                    <meshStandardMaterial color="#dc2626" roughness={0.58} />
                  </mesh>
                  <mesh position={[0, 6.25, 0]}>
                    <sphereGeometry args={[0.56, 10, 10]} />
                    <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.9} />
                  </mesh>
                </group>
              </>
            )}
          </group>
        ))}
        {/* Tiny colorful coral reef patches beneath the clear lagoon */}
        {[
          [-1, -2, '#f97316'],
          [2.5, 1.5, '#ec4899'],
          [-2.8, 4.2, '#facc15'],
          [1.8, -5.0, '#38bdf8'],
        ].map(([rx, rz, rc], ci) => (
          <mesh key={ci} position={[rx as number, -0.72, rz as number]} scale={[1.8, 0.25, 1.4]}>
            <dodecahedronGeometry args={[0.9, 1]} />
            <meshBasicMaterial color={rc as string} transparent opacity={0.62} />
          </mesh>
        ))}
      </group>

      {/* 3. ANDAMAN & NICOBAR CRAGGY EMERALD KARST ARCHIPELAGO + RIBBED BARREN ISLAND CALDERA */}
      <group name="island-andaman-chain">
        {karstDefs.map((isle, idx) => (
          <group key={idx} position={[isle.x, 0, isle.z]} rotation={[0, -0.14 + idx * 0.08, 0]}>
            {/* Soft feathered turquoise coral reef halo */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.8, 0]}>
              <planeGeometry args={[isle.rx * 3.6, isle.rz * 3.2]} />
              <meshBasicMaterial map={reefTex} transparent opacity={0.85} depthWrite={false} />
            </mesh>
            {/* Craggy vertex-colored limestone & rainforest karst ridge */}
            <mesh geometry={karstGeos[idx]} castShadow receiveShadow onClick={onGroundClick}>
              <meshStandardMaterial vertexColors roughness={0.88} flatShading />
            </mesh>
            {Array.from({ length: isle.palms }).map((_, pi) => {
              const a = (pi / isle.palms) * Math.PI * 2 + 0.4
              return (
                <CoastalPalm
                  key={pi}
                  x={Math.cos(a) * isle.rx * 0.56}
                  y={0.28}
                  z={Math.sin(a) * isle.rz * 0.56}
                  scale={0.84 + (pi % 2) * 0.16}
                  lean={Math.cos(a) * 0.24}
                />
              )
            })}
          </group>
        ))}

        {/* Distant Active BARREN ISLAND Ribbed Caldera Volcano */}
        <group position={[andaman.cx + 29, -0.35, andaman.cz - 10]} name="barren-island-volcano">
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 0]}>
            <planeGeometry args={[28, 28]} />
            <meshBasicMaterial map={reefTex} transparent opacity={0.45} depthWrite={false} />
          </mesh>
          <mesh geometry={barrenGeo} castShadow receiveShadow>
            <meshStandardMaterial vertexColors roughness={0.94} flatShading />
          </mesh>
          {/* Recessed glowing lava crater & fissure sparks */}
          <mesh position={[0, 6.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.65, 16]} />
            <meshBasicMaterial color="#ff7a22" />
          </mesh>
          <pointLight position={[0, 8.2, 0]} color="#ff6b1a" intensity={18} distance={26} decay={2} />
          {/* Soft feathered volcanic steam plume billboards */}
          {[0, 1, 2, 3, 4].map((si) => (
            <group
              key={si}
              ref={(g) => {
                smokeRefs.current[si] = g
              }}
              position={[0, 8.0 + si * 2.5, 0]}
            >
              <mesh>
                <planeGeometry args={[3.2, 3.2]} />
                <meshBasicMaterial map={smokeTex} transparent opacity={0.55} depthWrite={false} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[3.2, 3.2]} />
                <meshBasicMaterial map={smokeTex} transparent opacity={0.55} depthWrite={false} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

/** Build a flat UV-mapped terrain-hugging river ribbon geometry along a smooth Catmull-Rom curve. */
function buildRiverRibbonGeometry(
  points: readonly (readonly [number, number])[],
  halfWidth: number,
  baseY: number,
  yLift: number,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(([px, pz]) => new Vector3(px, 0, pz)))
  const segs = 80
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const tmpPt = new Vector3()
  const tmpTan = new Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    curve.getPoint(t, tmpPt)
    curve.getTangent(t, tmpTan)
    const nx = -tmpTan.z
    const nz = tmpTan.x
    const len = Math.hypot(nx, nz) || 1
    const ox = (nx / len) * halfWidth * (0.86 + t * 0.36)
    const oz = (nz / len) * halfWidth * (0.86 + t * 0.36)
    const lx = tmpPt.x + ox
    const lz = tmpPt.z + oz
    const rx = tmpPt.x - ox
    const rz = tmpPt.z - oz
    // Seat water cleanly above its sandy bank and smooth riverbed samples without lifting onto adjacent dune crests
    const bedSample =
      (getTerrainHeight(tmpPt.x, tmpPt.z) +
        getTerrainHeight((tmpPt.x + lx) * 0.5, (tmpPt.z + lz) * 0.5) +
        getTerrainHeight((tmpPt.x + rx) * 0.5, (tmpPt.z + rz) * 0.5)) /
      3
    const cy = Math.max(baseY, bedSample) + yLift
    positions.push(lx, cy, lz, rx, cy, rz)
    const vFlow = t * (curve.getLength() / 16)
    uvs.push(0, vFlow, 1, vFlow)
    if (i < segs) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a carved sandstone-and-gold riverbank sign plaque identifying each sacred river. */
function makeRiverSignTexture(shortName: string, subtitle: string, sacred: boolean): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = sacred ? '#332011' : '#1e2c3a'
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = sacred ? '#f4c75c' : '#5eead4'
    ctx.lineWidth = 8
    ctx.strokeRect(8, 8, 496, 112)
    ctx.fillStyle = sacred ? '#fef3c7' : '#e0f2fe'
    ctx.font = 'bold 42px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText(shortName, 256, 62)
    ctx.fillStyle = sacred ? '#fbbf24' : '#7dd3fc'
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.fillText(subtitle, 256, 98)
  }
  const tex = new CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

/** Iconic carved lakes, India's 7 Sacred Flowing Rivers (Sapta Nadi) + Brahmaputra & Mahanadi,
 *  animated downstream currents, riverbank heritage plaques, and Triveni Sangam confluence altar. */
function IndiaLakesAndRivers() {
  const waterMats = useRef<(MeshStandardMaterial | null)[]>([])

  // Animated downstream current streak texture shared across all river ribbons
  const riverFlowTex = useMemo(() => {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const img = ctx.createImageData(size, size)
      for (let py = 0; py < size; py++) {
        const v = (py / size) * Math.PI * 2
        for (let px = 0; px < size; px++) {
          const u = px / size
          const edgeDist = Math.min(u, 1 - u) * 2 // 0 at banks, 1 at center
          const edgeFoam = Math.pow(Math.max(0, 1 - edgeDist * 4.5), 2.0) * 0.72
          const streak =
            Math.pow(Math.sin(u * Math.PI * 8 + Math.sin(v * 2) * 1.1) * 0.5 + 0.5, 2.4) *
            (0.5 + 0.5 * Math.sin(v * 3 + u * 9))
          const ripple = Math.sin(v * 6 + Math.cos(u * Math.PI * 6) * 1.5) * 0.14
          const glow = Math.min(1, Math.max(0, 0.25 + streak * 0.45 + ripple + edgeFoam))
          const idx = (py * size + px) * 4
          img.data[idx] = Math.round(140 + glow * 110)
          img.data[idx + 1] = Math.round(218 + glow * 37)
          img.data[idx + 2] = Math.round(235 + glow * 20)
          img.data[idx + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    }
    const tex = new CanvasTexture(canvas)
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.needsUpdate = true
    return tex
  }, [])

  const riverGeos = useMemo(
    () =>
      INDIA_RIVERS.map((r) => ({
        spec: r,
        geo: buildRiverRibbonGeometry(r.points, r.width * 0.74, r.waterY, 0.16),
        bankGeo: buildRiverRibbonGeometry(r.points, r.width * 0.74 + 1.15, r.waterY, 0.06),
        signTex: makeRiverSignTexture(
          r.shortName,
          r.sacred ? 'SAPTA NADI · SACRED RIVER' : 'MAJOR INDIAN RIVER',
          r.sacred,
        ),
        plaqueY: Math.max(
          0.08,
          getTerrainHeight(r.labelAt[0] + r.plaqueOffset[0], r.labelAt[1] + r.plaqueOffset[1]),
        ),
      })),
    [],
  )

  useEffect(() => {
    return () => {
      riverFlowTex.dispose()
      riverGeos.forEach((rg) => {
        rg.geo.dispose()
        rg.bankGeo.dispose()
        rg.signTex.dispose()
      })
    }
  }, [riverFlowTex, riverGeos])

  const forestStands = useMemo(() => {
    const pts: { x: number; y: number; z: number; s: number }[] = [
      { x: -38, y: 0, z: 48, s: 1.15 },
      { x: -42, y: 0, z: 62, s: 1.3 },
      { x: -34, y: 0, z: 74, s: 1.05 },
      { x: -45, y: 0, z: 86, s: 1.2 },
      { x: -36, y: 0, z: 98, s: 1.1 },
      { x: 46, y: 0, z: -38, s: 1.25 },
      { x: 54, y: 0, z: -30, s: 1.1 },
      { x: 62, y: 0, z: -22, s: 1.3 },
      { x: 42, y: 0, z: -60, s: 1.2 },
      { x: 64, y: 0, z: 8, s: 1.1 },
    ]
    return pts.map((p) => ({ ...p, y: Math.max(0, getTerrainHeight(p.x, p.z)) }))
  }, [])

  const desertRocks = useMemo(() => {
    const pts: { x: number; y: number; z: number; s: number; rot: number }[] = [
      { x: -72, y: 0, z: -56, s: 2.1, rot: 0.4 },
      { x: -84, y: 0, z: -68, s: 2.6, rot: 1.2 },
      { x: -64, y: 0, z: -76, s: 1.9, rot: 2.1 },
      { x: -90, y: 0, z: -48, s: 2.2, rot: 0.8 },
    ]
    return pts.map((p) => ({ ...p, y: Math.max(0, getTerrainHeight(p.x, p.z)) }))
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // Animate every river's water current smoothly downstream!
    riverFlowTex.offset.y = -(t * 0.24) % 1
    waterMats.current.forEach((m, i) => {
      if (!m) return
      m.roughness = 0.22 + Math.sin(t * 1.4 + i * 1.1) * 0.04
      m.emissiveIntensity = 0.16 + Math.sin(t * 2.0 + i) * 0.04
    })
  })

  const onRiverClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    useRoyalStore.getState().addFloatingDiya(e.point.x, e.point.z)
    playWaterSplash()
  }

  return (
    <group name="india-lakes-rivers-biomes">
      {/* Carved lakes: Pangong Alpine, Pichola Desert Oasis & Chilika Lagoon */}
      {INDIA_LAKES.map((lake, li) => (
        <group key={lake.id} position={[lake.cx, lake.waterY, lake.cz]} rotation={[0, lake.rot, 0]}>
          {/* Crisp inset shoreline ripple ring hugging the basin rim */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[lake.rx, lake.rz, 1]} position={[0, 0.015, 0]}>
            <ringGeometry args={[0.88, 0.99, 32]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.44} depthWrite={false} />
          </mesh>
          {/* Mirror-like turquoise lake surface */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[lake.rx, lake.rz, 1]} receiveShadow onClick={onRiverClick}>
            <circleGeometry args={[1, 32]} />
            <meshStandardMaterial
              ref={(m) => {
                waterMats.current[li] = m
              }}
              color={lake.color}
              emissive={lake.color}
              emissiveIntensity={0.14}
              roughness={0.22}
              metalness={0.22}
              envMapIntensity={0.45}
              transparent
              opacity={0.92}
            />
          </mesh>
          {/* Grounded faceted alpine boulder accents tucked into Pangong shore */}
          {lake.id === 'pangong' &&
            [-0.82, 0.68, 0.14].map((ang, bi) => {
              const lx = Math.cos(ang * Math.PI) * lake.rx * 1.02
              const lz = Math.sin(ang * Math.PI) * lake.rz * 1.02
              const cosR = Math.cos(lake.rot)
              const sinR = Math.sin(lake.rot)
              const wx = lake.cx + lx * cosR - lz * sinR
              const wz = lake.cz + lx * sinR + lz * cosR
              const groundY = getTerrainHeight(wx, wz)
              return (
                <mesh
                  key={bi}
                  castShadow
                  receiveShadow
                  position={[lx, groundY - lake.waterY - 0.15, lz]}
                  rotation={[0.2 * bi, 1.1 * bi, 0.15]}
                  scale={[1.3, 0.65, 0.95]}
                >
                  <dodecahedronGeometry args={[1.15, 0]} />
                  <meshStandardMaterial color="#6b7280" roughness={0.92} flatShading />
                </mesh>
              )
            })}
        </group>
      ))}

      {/* Winding flowing Sacred Rivers (Sapta Nadi + Brahmaputra + Mahanadi) with sandy banks & plaques */}
      {riverGeos.map(({ spec, geo, bankGeo, signTex, plaqueY }, ri) => (
        <group key={spec.id} name={`river-${spec.id}`}>
          <mesh geometry={bankGeo} receiveShadow>
            <meshStandardMaterial color="#d8bd8e" roughness={0.95} />
          </mesh>
          <mesh geometry={geo} receiveShadow onClick={onRiverClick}>
            <meshStandardMaterial
              ref={(m) => {
                waterMats.current[INDIA_LAKES.length + ri] = m
              }}
              map={riverFlowTex}
              color={spec.color}
              emissive={spec.color}
              emissiveIntensity={spec.sacred ? 0.22 : 0.15}
              roughness={0.22}
              metalness={0.18}
              envMapIntensity={0.42}
              transparent
              opacity={spec.id === 'saraswati' ? 0.82 : 0.94}
            />
          </mesh>
          {/* Tasteful carved sandstone-and-gold riverbank nameplate plaque */}
          <group
            position={[spec.labelAt[0] + spec.plaqueOffset[0], plaqueY, spec.labelAt[1] + spec.plaqueOffset[1]]}
            rotation={[0, spec.plaqueYaw, 0]}
          >
            <mesh castShadow position={[0, 1.1, 0]}>
              <boxGeometry args={[0.24, 2.2, 0.24]} />
              <meshStandardMaterial color={spec.sacred ? '#8f5a2c' : '#334155'} roughness={0.86} />
            </mesh>
            <mesh castShadow position={[0, 2.25, 0]}>
              <boxGeometry args={[4.4, 1.18, 0.22]} />
              <meshStandardMaterial color={spec.sacred ? '#3b2110' : '#1e293b'} roughness={0.72} />
            </mesh>
            <mesh position={[0, 2.25, 0.12]}>
              <planeGeometry args={[4.16, 1.0]} />
              <meshBasicMaterial map={signTex} />
            </mesh>
            <mesh position={[0, 2.25, -0.12]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[4.16, 1.0]} />
              <meshBasicMaterial map={signTex} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Glowing Triveni Sangam confluence altar where Ganga & Yamuna unite ([41, -53]) */}
      <group position={[41, Math.max(0.28, getTerrainHeight(41, -53) + 0.14), -53]} name="triveni-sangam-altar">
        <mesh>
          <cylinderGeometry args={[1.35, 1.85, 0.45, 12]} />
          <meshStandardMaterial color="#c9934c" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <octahedronGeometry args={[0.48, 1]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* Sculpted sandstone road bridges crossing the Yamuna, Narmada & Kaveri */}
      {[
        { x: 0, z: -74, yaw: 0.45, w: 6.2, l: 7.4 }, // Yamuna bridge
        { x: 0, z: -15, yaw: 0.14, w: 6.8, l: 7.8 }, // Narmada bridge
        { x: 0, z: 118, yaw: 0.42, w: 6.2, l: 7.2 }, // Kaveri bridge
      ].map((br, bi) => (
        <group key={bi} position={[br.x, Math.max(0.28, getTerrainHeight(br.x, br.z) + 0.12), br.z]} rotation={[0, br.yaw, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[br.w, 0.42, br.l]} />
            <meshStandardMaterial color="#c8a87e" roughness={0.82} />
          </mesh>
          {[-br.w * 0.46, br.w * 0.46].map((px) => (
            <mesh key={px} castShadow position={[px, 0.52, 0]}>
              <boxGeometry args={[0.38, 0.72, br.l]} />
              <meshStandardMaterial color="#a67c52" roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Lush Western Ghats & Central India forest canopy clusters */}
      <group name="india-forest-groves">
        {forestStands.map((f, fi) => (
          <group key={fi} position={[f.x, f.y - 0.12, f.z]} scale={[f.s, f.s, f.s]}>
            <mesh castShadow position={[0, 1.6, 0]}>
              <cylinderGeometry args={[0.24, 0.36, 3.2, 6]} />
              <meshStandardMaterial color="#59402e" roughness={0.94} />
            </mesh>
            <mesh castShadow position={[0, 3.7, 0]} scale={[1.15, 0.72, 1.05]}>
              <sphereGeometry args={[2.1, 10, 8]} />
              <meshStandardMaterial color={fi % 2 === 0 ? '#245831' : '#2e6b37'} roughness={0.88} />
            </mesh>
            <mesh castShadow position={[1.4, 3.2, 0.7]} scale={[0.92, 0.65, 0.9]}>
              <sphereGeometry args={[1.55, 9, 7]} />
              <meshStandardMaterial color="#3c7d3f" roughness={0.86} />
            </mesh>
            <mesh castShadow position={[-1.3, 3.1, -0.6]} scale={[0.9, 0.6, 0.92]}>
              <sphereGeometry args={[1.45, 9, 7]} />
              <meshStandardMaterial color="#1f4c2a" roughness={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Warm weathered faceted sandstone outcrops rooted into rolling Thar Desert dunes */}
      <group name="thar-desert-outcrops">
        {desertRocks.map((d, di) => (
          <group key={di} position={[d.x, d.y - 0.52, d.z]} rotation={[0, d.rot, 0]}>
            <mesh castShadow receiveShadow position={[0, d.s * 0.28, 0]} scale={[1.45, 0.55, 1.0]}>
              <dodecahedronGeometry args={[d.s * 0.88, 0]} />
              <meshStandardMaterial color="#b57a4a" roughness={0.93} flatShading />
            </mesh>
            <mesh castShadow receiveShadow position={[d.s * 0.92, d.s * 0.14, 0.35]} scale={[0.95, 0.45, 0.85]}>
              <dodecahedronGeometry args={[d.s * 0.56, 0]} />
              <meshStandardMaterial color="#c9935b" roughness={0.92} flatShading />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

export function PalaceGround() {
  const textures = useMemo(() => getRoyalTextures(), [])
  const courtMatRefs = useRef<(MeshStandardMaterial | null)[]>([])
  const waterRef = useRef<MeshStandardMaterial>(null)
  const waveRingRef = useRef<Group>(null)
  const waveRingOuterRef = useRef<Group>(null)
  const weatherMood = useRoyalStore((s) => s.weatherMood)

  // Sculpted authentic Map of India geometries built once from peninsulaShape.ts
  const { landGeo, beachGeo, cliffGeo, foamGeo, biomeGeo } = useMemo(() => {
    const landShape = buildPeninsulaThreeShape(144, 0)
    const land = new ShapeGeometry(landShape, 24)

    const beachShape = buildPeninsulaThreeShape(144, 4.2)
    const beach = new ShapeGeometry(beachShape, 24)

    const cliffShape = buildPeninsulaThreeShape(144, 4.5)
    const cliff = new ExtrudeGeometry(cliffShape, {
      depth: 2.0,
      bevelEnabled: true,
      bevelThickness: 0.3,
      bevelSize: 0.4,
      bevelSegments: 2,
    })

    const foamOuter = buildPeninsulaThreeShape(144, 9.8)
    const foamHole = buildPeninsulaThreeShape(144, 4.0)
    foamOuter.holes.push(foamHole)
    const foam = new ShapeGeometry(foamOuter, 20)

    const biome = buildMainlandBiomeGeometry()
    return { landGeo: land, beachGeo: beach, cliffGeo: cliff, foamGeo: foam, biomeGeo: biome }
  }, [])

  // Procedural tileable organic micro-grain bumpMap for crisp grass/rock/snow terrain tactility
  const terrainBumpTex = useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const img = ctx.createImageData(size, size)
      for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
          const idx = (py * size + px) * 4
          const fine = Math.sin(px * 0.49 + Math.cos(py * 0.37) * 2.1) * 18
          const pebble = ((px * 73856093) ^ (py * 19349663)) & 255
          const grain = (pebble / 255) * 62 - 31
          const v = Math.max(0, Math.min(255, Math.round(128 + fine + grain)))
          img.data[idx] = v
          img.data[idx + 1] = v
          img.data[idx + 2] = v
          img.data[idx + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    }
    const tex = new CanvasTexture(canvas)
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(() => () => terrainBumpTex.dispose(), [terrainBumpTex])

  const onGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    const p = clampToWorldBounds(e.point.x, e.point.z)
    setWalkTarget(p.x, p.z)
  }

  const targetCourtCol = useMemo(() => new Color('#ffffff'), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useRoyalStore.getState().weatherMood
    const targetRough = mood === 'monsoon' ? 0.16 : mood === 'diwali' ? 0.28 : 0.36
    // Warm earthen sandstone tint keeps pathways integrated with living plains & desert instead of stark white slabs
    if (mood === 'diwali') targetCourtCol.set('#3c3330')
    else if (mood === 'sunset') targetCourtCol.set('#e9b98c')
    else if (mood === 'monsoon') targetCourtCol.set('#a9b6bf')
    else targetCourtCol.set('#e6d6b8')

    for (const mat of courtMatRefs.current) {
      if (!mat) continue
      mat.roughness += (targetRough - mat.roughness) * Math.min(1, dt * 1.8)
      mat.color.lerp(targetCourtCol, Math.min(1, dt * 1.8))
    }
    if (waterRef.current) {
      const targetMetal = mood === 'diwali' ? 0.54 : mood === 'monsoon' ? 0.44 : 0.34
      waterRef.current.metalness += (targetMetal - waterRef.current.metalness) * Math.min(1, dt * 1.5)
    }
    textures.waterRippleBump.offset.x = (state.clock.elapsedTime * 0.018) % 1
    textures.waterRippleBump.offset.y = (state.clock.elapsedTime * 0.011) % 1
    if (waveRingRef.current) {
      const p = (state.clock.elapsedTime * 0.42) % 1
      const s = 1 + Math.sin(p * Math.PI * 2) * 0.014
      waveRingRef.current.scale.set(s, 1, s)
    }
    if (waveRingOuterRef.current) {
      const p = (state.clock.elapsedTime * 0.42 + 0.5) % 1
      const s = 1.008 + Math.sin(p * Math.PI * 2) * 0.018
      waveRingOuterRef.current.scale.set(s, 1, s)
    }
  })

  return (
    <group>
      {/* 1. Vast surrounding Arabian Sea, Indian Ocean & Bay of Bengal */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.88, 0]} onClick={onGroundClick}>
        <circleGeometry args={[780, 72]} />
        <meshStandardMaterial
          ref={waterRef}
          color={royal.oceanTropical}
          bumpMap={textures.waterRippleBump}
          bumpScale={0.22}
          roughness={0.14}
          metalness={0.34}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* Dual-layer animated coastal surf foam */}
      <group ref={waveRingRef} position={[0, -0.81, 0]}>
        <mesh geometry={foamGeo} rotation={[-Math.PI / 2, 0, 0]}>
          <meshBasicMaterial color="#e6fbff" transparent opacity={0.48} depthWrite={false} />
        </mesh>
      </group>
      <group ref={waveRingOuterRef} position={[0, -0.83, 0]}>
        <mesh geometry={foamGeo} rotation={[-Math.PI / 2, 0, 0]}>
          <meshBasicMaterial color="#b2ebf2" transparent opacity={0.26} depthWrite={false} />
        </mesh>
      </group>

      {/* 2–4. Sculpted outer Himalayan, Thar barchan & Eastern Ghats horizon */}
      <IndianHorizon />

      {/* 5. Rich Lakshadweep coral ring atoll, Andaman volcanic chain & Sri Lanka */}
      <OffshoreIslands onGroundClick={onGroundClick} />

      {/* Walkable Rama Setu coral sandbar linking Rameswaram to Sri Lanka */}
      <group name="rama-setu-sandbar">
        {Array.from({ length: 8 }).map((_, i) => {
          const t = i / 7
          const sx = 11 + t * 14
          const sz = 141 + t * 19
          return (
            <mesh
              key={i}
              position={[sx, -0.02, sz]}
              rotation={[-Math.PI / 2, 0, i * 0.4]}
              receiveShadow
              onClick={onGroundClick}
            >
              <circleGeometry args={[3.5 - (i % 2) * 0.35, 16]} />
              <meshStandardMaterial color={royal.beachSand} roughness={0.92} />
            </mesh>
          )
        })}
      </group>

      {/* Walkable wooden Kochi fishing-net boardwalk */}
      <group name="kochi-boardwalk" position={[-28.5, 0.06, 138]} rotation={[0, 0.588, 0]} onClick={onGroundClick}>
        <mesh receiveShadow castShadow position={[0, -0.04, 0]}>
          <boxGeometry args={[19, 0.24, 5.4]} />
          <meshStandardMaterial color="#78492a" roughness={0.88} />
        </mesh>
        {[-7.5, -3.75, 0, 3.75, 7.5].map((px) => (
          <group key={px}>
            <mesh position={[px, -0.85, -2.3]}>
              <cylinderGeometry args={[0.24, 0.28, 1.8, 6]} />
              <meshStandardMaterial color="#4a2c17" roughness={0.94} />
            </mesh>
            <mesh position={[px, -0.85, 2.3]}>
              <cylinderGeometry args={[0.24, 0.28, 1.8, 6]} />
              <meshStandardMaterial color="#4a2c17" roughness={0.94} />
            </mesh>
          </group>
        ))}
      </group>

      <KeralaHouseboat />
      <KeralaSnakeBoat />
      <KochiFishingNets />

      {/* 6. Authentic Map of India cliff -> golden beach skirt -> continuous blended biome & mountain terrain */}
      <mesh geometry={cliffGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.42, 0]} receiveShadow>
        <meshStandardMaterial map={textures.sandstone} bumpMap={textures.sandstoneBump} bumpScale={0.18} roughness={0.86} />
      </mesh>
      <mesh geometry={beachGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow onClick={onGroundClick}>
        <meshStandardMaterial color={royal.beachSand} roughness={0.92} />
      </mesh>
      <mesh geometry={landGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow onClick={onGroundClick}>
        <meshStandardMaterial color={royal.emeraldLawn} roughness={0.92} />
      </mesh>
      {/* Continuous vertex-colored interior mountain & biome terrain with organic micro-grain bump relief */}
      <mesh geometry={biomeGeo} receiveShadow onClick={onGroundClick}>
        <meshStandardMaterial
          vertexColors
          bumpMap={terrainBumpTex}
          bumpScale={0.28}
          roughness={0.91}
          metalness={0.02}
        />
      </mesh>

      {/* Iconic carved lakes, winding rivers, forest stands & desert dune accents */}
      <IndiaLakesAndRivers />

      {/* Natural coastal boulders & weathered rocks breaking up the uniform cream beach strip */}
      <group name="coastal-rock-accents">
        {[
          [-68, 70, 2.2],
          [-55, 92, 1.8],
          [-38, 114, 2.4],
          [-16, 134, 1.9],
          [8, 136, 2.1],
          [28, 116, 2.0],
          [46, 94, 2.5],
          [64, 66, 2.2],
          [92, -16, 2.3],
          [116, -24, 2.1],
          [148, -32, 2.4],
          [176, -54, 2.2],
          [184, -92, 2.5],
        ].map(([rx, rz, rs], ri) => (
          <group key={ri} position={[rx, -0.18, rz]} rotation={[0, ri * 1.3, 0]}>
            <mesh castShadow receiveShadow position={[0, rs * 0.25, 0]} scale={[1.35, 0.58, 1.0]}>
              <sphereGeometry args={[rs, 8, 6]} />
              <meshStandardMaterial color={ri % 2 === 0 ? '#6e7075' : '#7a756c'} roughness={0.92} />
            </mesh>
            <mesh castShadow position={[rs * 0.95, rs * 0.14, rs * 0.3]} scale={[0.9, 0.48, 0.85]}>
              <sphereGeometry args={[rs * 0.65, 7, 5]} />
              <meshStandardMaterial color="#87847d" roughness={0.94} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Subtle crystalline hexagonal salt-crust shine nestled into the Great Rann of Kutch */}
      <mesh rotation={[-Math.PI / 2, 0, 0.28]} position={[-94, 0.008, -34]} receiveShadow onClick={onGroundClick}>
        <circleGeometry args={[10.0, 32]} />
        <meshPhysicalMaterial
          map={textures.rannSalt}
          bumpMap={textures.rannSaltBump}
          bumpScale={0.12}
          color="#f8fafc"
          transparent
          opacity={0.78}
          roughness={0.22}
          metalness={0.24}
          clearcoat={0.72}
          clearcoatRoughness={0.18}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* Authentic Gujarat Heritage: Modhera/Rani ki Vav stepwell, Kutchi Bhungas, Gir lions, Unity statue & kites */}
      <GujaratHeritage />

      {/* Sandy coastal beach palms around Goa, Malabar, Kanyakumari & Coromandel */}
      {[
        [-62, 74],
        [-48, 96],
        [-28, 118],
        [-6, 138],
        [14, 132],
        [34, 110],
        [52, 86],
        [68, 60],
        [-102, -14],
        [-100, -42],
        [114, -44],
      ].map(([px, pz], i) => (
        <CoastalPalm key={i} x={px} z={pz} scale={0.95 + (i % 3) * 0.14} lean={(i % 2 === 0 ? 1 : -1) * 0.15} />
      ))}

      {/* 7. Slender regional pilgrimage paths leaving generous living plains, rivers & woods between every monument */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 14]} receiveShadow onClick={onGroundClick}>
        <planeGeometry args={[10.5, 138]} />
        <meshStandardMaterial
          ref={(m) => {
            courtMatRefs.current[0] = m
          }}
          map={textures.courtyard}
          bumpMap={textures.courtyardBump}
          bumpScale={0.05}
          color="#dfd0b2"
          roughness={0.68}
          metalness={0.04}
          envMapIntensity={0.75}
        />
        {/* Golden inlaid edging along the royal central Portfolio Spine */}
        {[-5.12, 5.12].map((ex) => (
          <mesh key={ex} position={[ex, 0, 0.015]}>
            <planeGeometry args={[0.26, 138]} />
            <meshStandardMaterial color="#e0a534" metalness={0.62} roughness={0.34} />
          </mesh>
        ))}
      </mesh>
      {[
        { x: -20, z: -50, rot: 0.8, len: 50 }, // Central/Sanchi -> Jaipur Heritage Plaza (Jantar Mantar)
        { x: 36, z: -22, rot: -0.24, len: 56 }, // Sanchi (MP) -> Bishnupur (Bengal East)
        { x: -32, z: 36, rot: -0.35, len: 48 }, // Central -> Kailasa (Ellora)
        { x: 32, z: 36, rot: 0.35, len: 48 }, // Central -> Konark (Odisha)
      ].map((av, ai) => (
        <mesh key={ai} rotation={[-Math.PI / 2, 0, av.rot]} position={[av.x, 0.012, av.z]} receiveShadow onClick={onGroundClick}>
          <planeGeometry args={[av.len, 5.2]} />
          <meshStandardMaterial
            map={textures.marble}
            bumpMap={textures.marbleBump}
            bumpScale={0.04}
            color="#dfd0b2"
            roughness={0.7}
            metalness={0.04}
          />
          {/* Subtle antique-gold inlaid trim edging marking Portfolio Chapter avenues */}
          {[-2.48, 2.48].map((ey) => (
            <mesh key={ey} position={[0, ey, 0.015]}>
              <planeGeometry args={[av.len, 0.22]} />
              <meshStandardMaterial color="#e0a534" metalness={0.62} roughness={0.34} />
            </mesh>
          ))}
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4, 0.015, -12]} receiveShadow onClick={onGroundClick}>
        <planeGeometry args={[72, 6.2]} />
        <meshStandardMaterial
          ref={(m) => {
            courtMatRefs.current[1] = m
          }}
          map={textures.courtyard}
          bumpMap={textures.courtyardBump}
          bumpScale={0.05}
          color="#dfd0b2"
          roughness={0.68}
          metalness={0.04}
          envMapIntensity={0.75}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, 0.015, 72]} receiveShadow onClick={onGroundClick}>
        <planeGeometry args={[36, 7.2]} />
        <meshStandardMaterial
          ref={(m) => {
            courtMatRefs.current[2] = m
          }}
          map={textures.courtyard}
          bumpMap={textures.courtyardBump}
          bumpScale={0.05}
          color="#dfd0b2"
          roughness={0.68}
          metalness={0.04}
          envMapIntensity={0.75}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 40]} receiveShadow onClick={onGroundClick}>
        <planeGeometry args={[62, 6.0]} />
        <meshStandardMaterial
          ref={(m) => {
            courtMatRefs.current[3] = m
          }}
          map={textures.courtyard}
          bumpMap={textures.courtyardBump}
          bumpScale={0.05}
          color="#dfd0b2"
          roughness={0.68}
          metalness={0.04}
          envMapIntensity={0.75}
        />
      </mesh>
      {/* Intimate monument circular stone terraces giving clear open-country breathing room around every site */}
      {[
        [0, -68, 11.5],
        [-38, -68, 11],
        [-2, -32, 10],
        [74, -14, 9.5],
      ].map(([cx, cz, cr], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.02, cz]} receiveShadow onClick={onGroundClick}>
          <circleGeometry args={[cr, 40]} />
          <meshStandardMaterial
            ref={(m) => {
              courtMatRefs.current[4 + i] = m
            }}
            map={textures.marble}
            bumpMap={textures.marbleBump}
            bumpScale={0.04}
            color="#dfd0b2"
            roughness={0.62}
            metalness={0.05}
            envMapIntensity={0.8}
          />
        </mesh>
      ))}

      {/* Pietra Dura inlaid lotus medallions + Glowing Diwali Rangolis */}
      {[
        [0, 56, 7.6],
        [0, -34, 7.2],
        [0, 72, 6.4],
        [0, -58, 5.2],
        [-38, -68, 5.8],
      ].map(([rx, rz, rr], i) => (
        <group key={i} position={[rx, 0.032, rz]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[rr, 48]} />
            <meshStandardMaterial
              map={textures.rangoli}
              transparent
              emissive={weatherMood === 'diwali' ? '#ff9f43' : '#000000'}
              emissiveMap={weatherMood === 'diwali' ? textures.rangoli : undefined}
              emissiveIntensity={weatherMood === 'diwali' ? 0.44 : 0}
              roughness={0.32}
              metalness={0.18}
              envMapIntensity={1.2}
            />
          </mesh>
          {weatherMood === 'diwali' && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
              <ringGeometry args={[rr - 0.14, rr + 0.24, 48]} />
              <meshBasicMaterial color="#fde047" transparent opacity={0.78} depthWrite={false} />
            </mesh>
          )}
        </group>
      ))}

      {/* Glowing Diwali courtyard diya walkways lining the central avenue */}
      {weatherMood === 'diwali' && (
        <group name="diwali-courtyard-diyas">
          {[-48, -32, -16, 0, 26, 40, 58, 76, 90].map((dz, i) => (
            <group key={i}>
              {[-13.5, 13.5].map((dx) => (
                <group key={dx} position={[dx, 0.06, dz]}>
                  <mesh position={[0, 0.14, 0]}>
                    <cylinderGeometry args={[0.38, 0.24, 0.28, 10]} />
                    <meshStandardMaterial color="#b45309" roughness={0.78} />
                  </mesh>
                  <mesh position={[0, 0.42, 0]}>
                    <sphereGeometry args={[0.2, 8, 8]} />
                    <meshBasicMaterial color="#fde047" />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      )}


      {/* Open natural central court lawn — rectangular water pond removed in favor of India's 7 sacred rivers */}
    </group>
  )
}
