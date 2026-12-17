import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  type Group,
  type Mesh,
  type Sprite,
  type SpriteMaterial,
} from 'three'
import { HORIZON_ISLAND_POS, WEST_STACKS_POS } from './islandConfig'
import { candy } from './materials/candyPalette'
import { useChocoStore, type LightingMode } from './chocoStore'

const M_ROCK = new Color(candy.horizonMistMorning)
const M_DEEP = new Color(candy.horizonMistMorningDeep)
const M_VEIL = new Color(candy.horizonVeilMorning)
const M_BEACON = new Color(candy.horizonBeaconMorning)

const G_ROCK = new Color(candy.horizonMistGolden)
const G_DEEP = new Color(candy.horizonMistGoldenDeep)
const G_VEIL = new Color(candy.horizonVeilGolden)
const G_BEACON = new Color(candy.horizonBeaconGolden)

const T_ROCK = new Color(candy.horizonMistTwilight)
const T_DEEP = new Color(candy.horizonMistTwilightDeep)
const T_VEIL = new Color(candy.horizonVeilTwilight)
const T_BEACON = new Color(candy.horizonBeaconTwilight)

function weightsFor(mode: LightingMode): [number, number, number] {
  if (mode === 'golden') return [0, 1, 0]
  if (mode === 'twilight') return [0, 0, 1]
  return [1, 0, 0]
}

/** Creates a gently organic, sculpted peak silhouette with soft rounded ridges
 *  (no sharp candy/sci-fi cues so the future island remains purely mysterious). */
function createOrganicPeakGeometry(radius: number, height: number, seed: number): ConeGeometry {
  const geo = new ConeGeometry(radius, height, 28, 12, true)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    let y = pos.getY(i)
    let z = pos.getZ(i)
    const t = (y + height * 0.5) / height
    const a = Math.atan2(z, x)
    const ridge =
      1 +
      0.18 * Math.sin(a * 3 + seed * 1.7) +
      0.11 * Math.cos(a * 5 - seed * 2.3) +
      0.06 * Math.sin(a * 7 + t * 4.2 + seed)
    const roundTop = t > 0.72 ? 1 + (t - 0.72) * 1.15 : 1
    const flare = 1 + Math.pow(1 - t, 2.2) * 0.38
    const scale = ridge * roundTop * flare
    x *= scale
    z *= scale
    if (t > 0.92) {
      y -= ((t - 0.92) / 0.08) * height * 0.045
    }
    pos.setXYZ(i, x, y + height * 0.5, z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function createBeaconGlowTexture(): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const h = size / 2
  const g = ctx.createRadialGradient(h, h, 0, h, h, h)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.16, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.42, 'rgba(255,255,255,0.22)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new CanvasTexture(canvas)
}

interface PeakSpec {
  x: number
  z: number
  r: number
  h: number
  seed: number
  deep?: boolean
  rotY?: number
}

const MAIN_PEAKS: readonly PeakSpec[] = [
  { x: -12, z: 0, r: 92, h: 172, seed: 1.1, deep: true, rotY: 0.4 },
  { x: 64, z: 22, r: 78, h: 128, seed: 2.7, rotY: 1.8 },
  { x: -96, z: 18, r: 72, h: 98, seed: 4.3, rotY: 0.9 },
  { x: 132, z: -8, r: 58, h: 72, seed: 5.9, deep: true, rotY: 2.5 },
  { x: -162, z: -12, r: 52, h: 56, seed: 7.2, rotY: 1.2 },
  { x: 24, z: -48, r: 108, h: 54, seed: 8.6, rotY: 0.2 },
  { x: -58, z: -42, r: 96, h: 48, seed: 9.4, deep: true, rotY: 2.1 },
  { x: 235, z: -65, r: 54, h: 64, seed: 11.3, deep: true, rotY: 0.7 },
]

const STACK_PEAKS: readonly PeakSpec[] = [
  { x: 0, z: 0, r: 44, h: 106, seed: 13.1, deep: true, rotY: 0.5 },
  { x: 28, z: -78, r: 32, h: 74, seed: 15.4, rotY: 1.9 },
  { x: -18, z: 96, r: 38, h: 52, seed: 17.8, rotY: 2.8 },
]

const MIST_BANKS: readonly { x: number; y: number; z: number; sx: number; sy: number; sz: number; dense?: boolean }[] = [
  { x: -45, y: 24, z: -78, sx: 145, sy: 26, sz: 62, dense: true },
  { x: 78, y: 20, z: -68, sx: 132, sy: 24, sz: 58, dense: true },
  { x: -135, y: 18, z: -42, sx: 96, sy: 20, sz: 52, dense: true },
  { x: 185, y: 16, z: -82, sx: 104, sy: 19, sz: 48, dense: true },
  { x: 12, y: 74, z: -34, sx: 112, sy: 20, sz: 46 },
  { x: -72, y: 62, z: -18, sx: 88, sy: 17, sz: 42 },
  { x: 96, y: 58, z: 12, sx: 82, sy: 16, sz: 40 },
  { x: 24, y: 124, z: 6, sx: 78, sy: 14, sz: 34 },
]

const STACK_MIST: readonly { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [
  { x: 42, y: 14, z: -12, sx: 58, sy: 16, sz: 125 },
  { x: 26, y: 42, z: 22, sx: 42, sy: 12, sz: 78 },
]

const HORIZON_CLOUDS: readonly { angle: number; dist: number; y: number; scale: number }[] = Array.from(
  { length: 18 },
  (_, i) => ({
    angle: (i / 18) * Math.PI * 2 + 0.14,
    dist: 980 + (i % 3) * 190,
    y: 44 + (i % 4) * 34,
    scale: 1.05 + (i % 3) * 0.42,
  }),
)

function applyMoodToMaterials(
  w: [number, number, number],
  rockMat: MeshStandardMaterial,
  deepMat: MeshStandardMaterial,
  veilDenseMat: MeshStandardMaterial,
  veilSoftMat: MeshStandardMaterial,
  cloudMat: MeshStandardMaterial,
  foamMat: MeshBasicMaterial,
) {
  const [wm, wg, wt] = w
  const rr = M_ROCK.r * wm + G_ROCK.r * wg + T_ROCK.r * wt
  const rg = M_ROCK.g * wm + G_ROCK.g * wg + T_ROCK.g * wt
  const rb = M_ROCK.b * wm + G_ROCK.b * wg + T_ROCK.b * wt
  rockMat.color.setRGB(rr, rg, rb)
  rockMat.emissive.setRGB(rr, rg, rb)

  const dr = M_DEEP.r * wm + G_DEEP.r * wg + T_DEEP.r * wt
  const dg = M_DEEP.g * wm + G_DEEP.g * wg + T_DEEP.g * wt
  const db = M_DEEP.b * wm + G_DEEP.b * wg + T_DEEP.b * wt
  deepMat.color.setRGB(dr, dg, db)
  deepMat.emissive.setRGB(dr, dg, db)

  const vr = M_VEIL.r * wm + G_VEIL.r * wg + T_VEIL.r * wt
  const vg = M_VEIL.g * wm + G_VEIL.g * wg + T_VEIL.g * wt
  const vb = M_VEIL.b * wm + G_VEIL.b * wg + T_VEIL.b * wt
  veilDenseMat.color.setRGB(vr, vg, vb)
  veilDenseMat.emissive.setRGB(vr, vg, vb)
  veilSoftMat.color.setRGB(vr, vg, vb)
  veilSoftMat.emissive.setRGB(vr, vg, vb)
  cloudMat.color.setRGB(vr, vg, vb)
  cloudMat.emissive.setRGB(vr, vg, vb)
  foamMat.color.setRGB(vr, vg, vb)
}

/** Distant mist-shrouded uncharted island silhouette, companion western sea-stacks,
 *  and layered horizon cumulus clouds — hints at a future world across the sea
 *  without revealing its theme, while giving Tier 2, Tier 3, and Cherry Summit a
 *  rich, atmospheric horizon. */
export function DistantHorizonIsland() {
  const initWeights = useMemo(() => weightsFor(useChocoStore.getState().lightingMode), [])
  const weightsRef = useRef<[number, number, number]>([initWeights[0], initWeights[1], initWeights[2]])
  const beaconMatRef = useRef<SpriteMaterial>(null)
  const beaconSpriteRef = useRef<Sprite>(null)
  const beaconCoreRef = useRef<Mesh>(null)
  const beaconCoreMatRef = useRef<MeshBasicMaterial>(null)
  const mistDriftRef = useRef<Group>(null)
  const ringDriftRef = useRef<Group>(null)

  const resources = useMemo(() => {
    const rockMat = new MeshStandardMaterial({
      color: candy.horizonMistMorning,
      emissive: candy.horizonMistMorning,
      emissiveIntensity: 0.28,
      roughness: 0.96,
      metalness: 0,
      side: DoubleSide,
    })
    const deepMat = new MeshStandardMaterial({
      color: candy.horizonMistMorningDeep,
      emissive: candy.horizonMistMorningDeep,
      emissiveIntensity: 0.22,
      roughness: 0.96,
      metalness: 0,
      side: DoubleSide,
    })
    const veilDenseMat = new MeshStandardMaterial({
      color: candy.horizonVeilMorning,
      emissive: candy.horizonVeilMorning,
      emissiveIntensity: 0.34,
      roughness: 1,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
    const veilSoftMat = new MeshStandardMaterial({
      color: candy.horizonVeilMorning,
      emissive: candy.horizonVeilMorning,
      emissiveIntensity: 0.34,
      roughness: 1,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
    const cloudMat = new MeshStandardMaterial({
      color: candy.horizonVeilMorning,
      emissive: candy.horizonVeilMorning,
      emissiveIntensity: 0.32,
      roughness: 1,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
    })
    const foamMat = new MeshBasicMaterial({
      color: candy.horizonVeilMorning,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
    applyMoodToMaterials(initWeights, rockMat, deepMat, veilDenseMat, veilSoftMat, cloudMat, foamMat)

    return {
      mainGeos: MAIN_PEAKS.map((p) => createOrganicPeakGeometry(p.r, p.h, p.seed)),
      stackGeos: STACK_PEAKS.map((p) => createOrganicPeakGeometry(p.r, p.h, p.seed)),
      puffGeo: new SphereGeometry(1, 12, 8),
      beaconTex: createBeaconGlowTexture(),
      rockMat,
      deepMat,
      veilDenseMat,
      veilSoftMat,
      cloudMat,
      foamMat,
    }
  }, [initWeights])

  useEffect(() => {
    return () => {
      for (const g of resources.mainGeos) g.dispose()
      for (const g of resources.stackGeos) g.dispose()
      resources.puffGeo.dispose()
      resources.beaconTex.dispose()
      resources.rockMat.dispose()
      resources.deepMat.dispose()
      resources.veilDenseMat.dispose()
      resources.veilSoftMat.dispose()
      resources.cloudMat.dispose()
      resources.foamMat.dispose()
    }
  }, [resources])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const mode = useChocoStore.getState().lightingMode
    const target = weightsFor(mode)
    const w = weightsRef.current
    const alpha = 1 - Math.exp(-3.0 * dt)
    let changed = false
    for (let i = 0; i < 3; i++) {
      if (w[i] !== target[i]) {
        let next = w[i] + (target[i] - w[i]) * alpha
        if (Math.abs(target[i] - next) < 0.001) next = target[i]
        w[i] = next
        changed = true
      }
    }

    if (changed) {
      applyMoodToMaterials(
        w,
        resources.rockMat,
        resources.deepMat,
        resources.veilDenseMat,
        resources.veilSoftMat,
        resources.cloudMat,
        resources.foamMat,
      )
    }

    if (mistDriftRef.current) {
      mistDriftRef.current.position.x = Math.sin(t * 0.09) * 14
      mistDriftRef.current.position.y = Math.cos(t * 0.13) * 2.8
    }

    if (ringDriftRef.current) {
      ringDriftRef.current.rotation.y = t * 0.0032
    }

    const [wm, wg, wt] = w
    const pulse = 0.55 + 0.45 * Math.sin(t * 1.05)
    const moodStrength = 0.36 * wm + 0.68 * wg + 0.92 * wt
    const br = M_BEACON.r * wm + G_BEACON.r * wg + T_BEACON.r * wt
    const bg = M_BEACON.g * wm + G_BEACON.g * wg + T_BEACON.g * wt
    const bb = M_BEACON.b * wm + G_BEACON.b * wg + T_BEACON.b * wt
    if (beaconMatRef.current) {
      beaconMatRef.current.color.setRGB(br, bg, bb)
      beaconMatRef.current.opacity = pulse * moodStrength * 0.72
    }
    if (beaconSpriteRef.current) {
      const sz = 44 + pulse * 26
      beaconSpriteRef.current.scale.set(sz, sz, 1)
    }
    if (beaconCoreMatRef.current) {
      beaconCoreMatRef.current.color.setRGB(br, bg, bb)
      beaconCoreMatRef.current.opacity = pulse * moodStrength * 0.95
    }
    if (beaconCoreRef.current) {
      beaconCoreRef.current.position.y = 148 + Math.sin(t * 0.7) * 3.5
      beaconCoreRef.current.rotation.y = t * 0.5
    }
  })

  const [ix, iz] = HORIZON_ISLAND_POS
  const [wx, wz] = WEST_STACKS_POS
  const islandRotY = -0.32

  return (
    <group>
      {/* Distant mist-shrouded uncharted island across the NNW horizon */}
      <group position={[ix, -4, iz]} rotation={[0, islandRotY, 0]}>
        {MAIN_PEAKS.map((p, i) => (
          <mesh
            key={`mp-${i}`}
            geometry={resources.mainGeos[i]}
            material={p.deep ? resources.deepMat : resources.rockMat}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rotY ?? 0, 0]}
          />
        ))}

        {/* Soft hazy natural sea-arch off the western shore */}
        <mesh position={[-128, 12, -52]} rotation={[0, 0.35, 0]} material={resources.deepMat}>
          <torusGeometry args={[28, 7.5, 10, 22, Math.PI]} />
        </mesh>

        {/* Faint pale waterline foam halo grounding the island in the sea */}
        <mesh position={[12, 3.2, -10]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.85, 0.72, 1]} material={resources.foamMat}>
          <ringGeometry args={[128, 152, 48]} />
        </mesh>

        {/* Layered drifting sea-mist banks shrouding the island in mystery */}
        <group ref={mistDriftRef}>
          {MIST_BANKS.map((m, i) => (
            <mesh
              key={`mb-${i}`}
              geometry={resources.puffGeo}
              material={m.dense ? resources.veilDenseMat : resources.veilSoftMat}
              position={[m.x, m.y, m.z]}
              scale={[m.sx, m.sy, m.sz]}
            />
          ))}
        </group>

        {/* Subtle enigmatic distant shimmer above the twin saddle */}
        <sprite ref={beaconSpriteRef} position={[26, 148, 8]} scale={[54, 54, 1]}>
          <spriteMaterial
            ref={beaconMatRef}
            map={resources.beaconTex}
            color={candy.horizonBeaconMorning}
            transparent
            opacity={0.45}
            blending={AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
        <mesh ref={beaconCoreRef} position={[26, 148, 8]}>
          <octahedronGeometry args={[3.4, 0]} />
          <meshBasicMaterial
            ref={beaconCoreMatRef}
            color={candy.horizonBeaconMorning}
            transparent
            opacity={0.65}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>

      {/* Companion western misty twin sea-stacks (framed from Tier 3 balcony & sunset view) */}
      <group position={[wx, -4, wz]} rotation={[0, 0.22, 0]}>
        {STACK_PEAKS.map((p, i) => (
          <mesh
            key={`sp-${i}`}
            geometry={resources.stackGeos[i]}
            material={p.deep ? resources.deepMat : resources.rockMat}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rotY ?? 0, 0]}
          />
        ))}
        {STACK_MIST.map((m, i) => (
          <mesh
            key={`sm-${i}`}
            geometry={resources.puffGeo}
            material={resources.veilSoftMat}
            position={[m.x, m.y, m.z]}
            scale={[m.sx, m.sy, m.sz]}
          />
        ))}
      </group>

      {/* Soft distant cumulus cloud banks wrapping the 360° sea horizon */}
      <group ref={ringDriftRef}>
        {HORIZON_CLOUDS.map((c, i) => (
          <group
            key={`hc-${i}`}
            position={[Math.cos(c.angle) * c.dist, c.y, Math.sin(c.angle) * c.dist]}
            rotation={[0, -c.angle + Math.PI / 2, 0]}
            scale={c.scale}
          >
            <mesh geometry={resources.puffGeo} material={resources.cloudMat} position={[0, 0, 0]} scale={[72, 22, 28]} />
            <mesh geometry={resources.puffGeo} material={resources.cloudMat} position={[48, -6, 6]} scale={[46, 15, 22]} />
            <mesh geometry={resources.puffGeo} material={resources.cloudMat} position={[-44, -7, -4]} scale={[42, 14, 20]} />
          </group>
        ))}
      </group>
    </group>
  )
}
