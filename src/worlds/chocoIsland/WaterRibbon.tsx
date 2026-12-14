import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Vector3, type MeshPhysicalMaterial } from 'three'
import { riverCurve, getRiverWidthAt, WATERFALL_T_END, SHELF_LANDINGS } from './riverPath'
import { getTerrainHeight } from './terrainHeight'
import { clamp01, smoothstep, fbm2D } from './noise'
import { createRippleTexture } from './materials/proceduralTextures'
import { candy } from './materials/candyPalette'
import { BlobCluster } from './materials/detailKit'

// The chocolate cascade AND the river it becomes are ONE swept mesh along
// riverCurve — and it is a THICK, CLOSED VOLUME, not a draped sheet: every
// cross-section is a top (fluid surface) plus a floor a couple of units
// below, joined by side walls, so the water reads as a real body of liquid
// sitting in its channel with visible depth at the banks.
//
//   CASCADE (t < WATERFALL_T_END) — a thick curtain of poured chocolate,
//   split into fat rounded ropes, hanging proud of the cake face and flaring
//   into the plunge pool.
//   RIVER (t > WATERFALL_T_END) — a level glossy slab of chocolate with a
//   meniscus dip at each bank, marbled with cream + caramel, travelling
//   downstream and fanning into a sea delta.

const SAMPLES = 320

// Cross-section columns across the width. `top` scales the crown height; the
// edge columns keep a little height so the lip isn't a knife edge — the side
// wall drops from there to the floor.
const NC = 37
const COLS: { f: number; top: number }[] = Array.from({ length: NC }, (_, c) => {
  const f = -1.02 + (2.04 * c) / (NC - 1)
  const e = Math.min(1, Math.abs(f))
  return { f, top: Math.max(0.16, Math.cos(e * 1.25)) }
})
const L = NC - 1
const VPR = NC * 2 // verts per row: [0..NC-1] surface, [NC..2NC-1] floor
const ROWS = SAMPLES + 1

const C_CHOC = new Color(candy.chocolate)
const C_MILK = new Color(candy.chocolateMilk)
const C_COCOA = new Color(candy.cocoa)
const C_CREAM = new Color(candy.cream)
const C_CREAM_LIGHT = new Color(candy.marshmallow)
const C_CARAMEL = new Color(candy.caramel)
const C_DEEP = new Color(candy.chocolateDeep)
const C_STRAW = new Color(candy.strawberry)
// the shadowed underside / edge wall of the liquid body
const C_BODY = C_DEEP.clone().lerp(C_CHOC, 0.32)

// heights the pour lands on — it fans, flattens and foams white there
const SHELF_YS = SHELF_LANDINGS.map(([, y]) => y)

export function WaterRibbon() {
  const matRef = useRef<MeshPhysicalMaterial>(null)

  const { geometry, base } = useMemo(() => {
    const pts = riverCurve.getSpacedPoints(SAMPLES)
    const positions = new Float32Array(ROWS * VPR * 3)
    const colors = new Float32Array(ROWS * VPR * 3)
    const uvs = new Float32Array(ROWS * VPR * 2)
    const baseArr = new Float32Array(ROWS * VPR * 3)
    // per-row: 0 = fluid free-falling down the slope (NO ripple), 1 = pooled /
    // on the ground (ripples). Ripples only begin where the flow lands.
    const indices: number[] = []
    // index offset where CASCADE tris end and RIVER tris begin (material split)
    const cascadeEndRow = Math.ceil(WATERFALL_T_END * SAMPLES) + 2
    let splitIndex = 0

    const up = new Vector3(0, 1, 0)
    const tan = new Vector3()
    const side = new Vector3()
    const col = new Color()
    const casc = new Color()

    for (let i = 0; i <= SAMPLES; i++) {
      const t = i / SAMPLES
      const p = pts[i]
      tan.subVectors(pts[Math.min(SAMPLES, i + 1)], pts[Math.max(0, i - 1)]).normalize()
      side.crossVectors(tan, up).normalize()

      const steepF = clamp01(t < WATERFALL_T_END ? 1 - t / WATERFALL_T_END : 0)
      const steep = smoothstep(steepF)
      const isCascadeRow = steepF > 0.001
      // near the very top the curtain hugs the cake face; below that it hangs
      const slopeRide = clamp01((WATERFALL_T_END - t) / (WATERFALL_T_END * 0.16))
      // where the pour LANDS on a ledge it spreads out, flattens and foams —
      // basic fluid behaviour (fast falling stream -> broad churning pool).
      let poolF = 0
      if (steepF > 0) {
        let near = Infinity
        for (const sy of SHELF_YS) near = Math.min(near, Math.abs(p.y - sy))
        poolF = steep * (1 - smoothstep(near / 7))
      }
      // free-falling stretches are glassy (no ripple); the shelf pools, the
      // plunge basin and the river all ripple.

      const halfW = getRiverWidthAt(t) / 2
      // CASCADE: an arched front broken into ropes on the steep drops, going
      // flat + broad where it pools on a ledge.
      // RIVER: a nearly LEVEL surface (fluid finds its level) with only a
      // slight centre crown; a meniscus dip is added per-column below.
      const crownH = isCascadeRow ? (0.3 + steep * 0.7) * (1 - poolF * 0.3) : 0.06
      // how far the floor sits below the surface — the visible THICKNESS of
      // the liquid body / curtain.
      const thickness = isCascadeRow ? 1.8 + steep * 4.0 : 2.9
      // ride proud of the terrace lips so the pour bulges OUT over the face,
      // with a low bulge where it heaps up in a shelf pool
      const lift = steep * 6.5 + poolF * 1.4

      for (let c = 0; c < NC; c++) {
        const { f, top } = COLS[c]
        const si = i * VPR + c // surface vertex
        const fi = i * VPR + NC + c // floor vertex
        const vx = p.x + side.x * halfW * f
        const vz = p.z + side.z * halfW * f
        const edge = Math.abs(f)

        let baseY = p.y
        if (slopeRide > 0) {
          const terr = getTerrainHeight(vx, vz)
          baseY = p.y * (1 - slopeRide) + terr * slopeRide
        }

        // Rope lanes — a wandering sine across the width breaks the cascade
        // into ~8 fat rounded ropes; crests bulge proud, troughs recess. A
        // second, slower sine picks which treat pours down each lane. The
        // ropes merge flat where the flow heaps in a shelf pool.
        const laneJit = fbm2D(f * 2.4 + 11, t * 3.5) * 0.35
        // gentle low-frequency lateral drift down the fall so the flow WEAVES
        // softly, and a slow vertical shift so the treat in a lane changes with
        // height — poured liquid mixes, it isn't a striped curtain. Kept mild
        // so the cascade stays a smooth sheet, not a jagged zig-zag.
        const drift = fbm2D(t * 1.6, 7) * 1.4
        const treatShift = fbm2D(t * 1.2 + 3, 20) * 1.6
        const laneWave = Math.sin(f * 7.5 + drift + laneJit * 1.6 + t * 1.1)
        const laneWave2 = Math.sin(f * 4.6 - drift * 0.5 - laneJit * 1.1 + treatShift + 2.1)
        // ropes are FAT and SOFT, and fade out toward the edges so the falls
        // silhouette stays smooth rather than fingered
        const ropeFade = 1 - smoothstep(clamp01((Math.abs(f) - 0.62) / 0.34))
        const ropeCrest = isCascadeRow ? steep * Math.max(0, laneWave) * 1.6 * (1 - poolF * 0.7) * ropeFade : 0
        const ropeTrough = isCascadeRow ? steep * Math.max(0, -laneWave) * 0.5 * (1 - poolF * 0.7) * ropeFade : 0
        // meniscus: the river surface dips a little at the very edge
        const menisc = isCascadeRow ? 0 : -smoothstep(clamp01((edge - 0.86) / 0.14)) * 0.3

        const surfaceY = baseY + lift + crownH * top + ropeCrest - ropeTrough + menisc
        let floorY = surfaceY - thickness
        // keep the underside near the bed, not sunk through the world
        const bed = getTerrainHeight(vx, vz)
        if (floorY < bed - 1.5) floorY = bed - 1.5

        positions[si * 3] = vx
        positions[si * 3 + 1] = surfaceY
        positions[si * 3 + 2] = vz
        positions[fi * 3] = vx
        positions[fi * 3 + 1] = floorY
        positions[fi * 3 + 2] = vz
        baseArr[si * 3] = vx
        baseArr[si * 3 + 1] = surfaceY
        baseArr[si * 3 + 2] = vz
        baseArr[fi * 3] = vx
        baseArr[fi * 3 + 1] = floorY
        baseArr[fi * 3 + 2] = vz

        if (isCascadeRow) {
          // A waterfall of TREATS that MIX like real poured liquid — no clean
          // stripes. The lane sines only bias where a treat tends to run; two
          // fbm marble fields then smear the boundaries so chocolate, cream,
          // caramel and strawberry bleed and swirl into each other, with fine
          // vertical streaking and white FOAM where the pour lands on a ledge.
          const mA = fbm2D(f * 4.6 + drift, t * 9 + 30)
          const mB = fbm2D(f * 2.1 - drift * 0.5, t * 3.6 + 7)
          const streak = 0.55 + 0.45 * Math.sin(t * 21 + mA * 5.5 + f * 3)
          const ropeF = smoothstep(clamp01((laneWave - 0.05) / 0.7))
          const troughF = smoothstep(clamp01((-0.05 - laneWave) / 0.7))
          casc.copy(C_CHOC)
          casc.lerp(C_DEEP, clamp01(troughF * 0.7 + (0.5 - mA) * 0.5) * 0.85)
          casc.lerp(C_MILK, clamp01(ropeF * 0.6 + mB * 0.4) * 0.55 * streak)
          const cream = clamp01(
            smoothstep(clamp01((laneWave2 - 0.15) / 0.4)) * (0.4 + 0.6 * mA) +
              smoothstep(clamp01((mB - 0.52) / 0.32)) * 0.5,
          )
          casc.lerp(C_CREAM, cream * 0.8 * (0.55 + 0.45 * streak))
          const caramel = clamp01(
            smoothstep(clamp01((-laneWave2 - 0.35) / 0.4)) * (0.4 + 0.6 * mB) +
              smoothstep(clamp01((mA - 0.58) / 0.3)) * 0.35,
          )
          casc.lerp(C_CARAMEL, caramel * 0.6)
          const straw = clamp01(smoothstep(clamp01((-laneWave - 0.68) / 0.28)) * (0.3 + 0.7 * mA))
          casc.lerp(C_STRAW, straw * 0.5)
          casc.lerp(C_CREAM_LIGHT, clamp01(poolF * 1.15) * 0.9)
          col.copy(casc)
        } else {
          // The river carries the same treats downstream — a LIGHT milk-
          // chocolate / caramel body (clearly wetter and lighter than the
          // dark riverbed it sits in) marbled with swirled cream and
          // strawberry ribbons, so it reads as a thick creamy fluid.
          col.copy(C_MILK).lerp(C_CARAMEL, 0.16).lerp(C_COCOA, edge * 0.3)
          const warp = fbm2D(vx * 0.02, vz * 0.02) * 4.0
          const swirl = clamp01(fbm2D(vx * 0.03 + warp, vz * 0.03 - warp) * 0.5 + 0.5)
          const fine = clamp01(fbm2D(vx * 0.075 - warp, vz * 0.075) * 0.5 + 0.5)
          const pinkV = clamp01(fbm2D(vx * 0.045 + warp, vz * 0.045 + 20) * 0.5 + 0.5)
          col.lerp(C_CHOC, smoothstep(clamp01((0.45 - swirl) / 0.4)) * 0.45)
          col.lerp(C_CARAMEL, smoothstep(clamp01((swirl - 0.55) / 0.32)) * 0.5)
          col.lerp(C_CREAM, smoothstep(clamp01((fine - 0.56) / 0.16)) * 0.6)
          col.lerp(C_STRAW, smoothstep(clamp01((pinkV - 0.7) / 0.16)) * 0.3)
          col.lerp(C_CREAM_LIGHT, smoothstep(clamp01((edge - 0.84) / 0.16)) * 0.4)
        }

        colors[si * 3] = col.r
        colors[si * 3 + 1] = col.g
        colors[si * 3 + 2] = col.b
        // the body (underside + edge walls) is a deep shadowed chocolate
        colors[fi * 3] = C_BODY.r
        colors[fi * 3 + 1] = C_BODY.g
        colors[fi * 3 + 2] = C_BODY.b

        uvs[si * 2] = (f + 1) / 2
        uvs[si * 2 + 1] = t * 50 + steepF * t * 90
        uvs[fi * 2] = (f + 1) / 2
        uvs[fi * 2 + 1] = t * 50 + steepF * t * 90
      }

      if (i < SAMPLES) {
        const sa = i * VPR
        const sb = (i + 1) * VPR
        const fa = i * VPR + NC
        const fb = (i + 1) * VPR + NC
        for (let c = 0; c < NC - 1; c++) {
          // top fluid surface
          indices.push(sa + c, sb + c, sa + c + 1, sa + c + 1, sb + c, sb + c + 1)
          // underside (reversed winding)
          indices.push(fa + c, fa + c + 1, fb + c, fa + c + 1, fb + c + 1, fb + c)
        }
        // left + right edge walls (DoubleSide material, winding not critical)
        indices.push(sa, fa, sb, sb, fa, fb)
        indices.push(sa + L, sb + L, fa + L, sb + L, fb + L, fa + L)
      }

      if (i === cascadeEndRow) splitIndex = indices.length
    }

    // upstream + downstream end caps so the volume is closed (both are buried —
    // the source in the mountain, the mouth below sea level)
    for (const iEnd of [0, SAMPLES]) {
      const s = iEnd * VPR
      const fA = iEnd * VPR + NC
      for (let c = 0; c < NC - 1; c++) {
        indices.push(s + c, s + c + 1, fA + c, s + c + 1, fA + c + 1, fA + c)
      }
    }

    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    geo.setAttribute('uv', new BufferAttribute(uvs, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()

    // Two material groups on the ONE mesh: the near-vertical CASCADE tris get
    // a matte-ish chocolate material (a glossy clearcoat there blows the steep
    // ropes to white); the RIVER tris get the wet glossy physical material.
    const split = splitIndex || indices.length
    geo.addGroup(0, split, 0)
    geo.addGroup(split, indices.length - split, 1)
    return { geometry: geo, base: baseArr }
  }, [])

  // river surface bump — a gentle downstream scroll
  const rippleTex = useMemo(() => {
    const tx = createRippleTexture()
    tx.repeat.set(3, 30)
    return tx
  }, [])
  // cascade surface bump — its own texture so it can scroll FAST downward
  const fallTex = useMemo(() => {
    const tx = createRippleTexture()
    tx.repeat.set(4, 64)
    return tx
  }, [])

  const CASC_END = WATERFALL_T_END + 0.01

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime
    rippleTex.offset.y -= delta * 1.9
    rippleTex.offset.x = Math.sin(time * 0.35) * 0.05
    fallTex.offset.y -= delta * 7.0 // water visibly rushes down the falls

    const pos = geometry.attributes.position as BufferAttribute
    for (let i = 0; i <= SAMPLES; i++) {
      const rowT = i / SAMPLES

      if (rowT < CASC_END) {
        // CASCADE — poured liquid FALLING. Fast travelling bulges rush
        // downward along each rope (phase advances with -time so crests move
        // to higher rowT = down), a finer surge on top, and the flow speeds
        // up as it drops. The relief itself moves + normals are recomputed,
        // so it reads as flowing from any angle, never a fixed sharp shape.
        const t2 = Math.min(1, rowT / WATERFALL_T_END)
        const accel = 0.45 + t2 * 1.25
        for (let c = 1; c < NC - 1; c++) {
          const vi = i * VPR + c
          const cf = c / (NC - 1) - 0.5
          const surge =
            Math.sin(rowT * 78 - time * 12 + cf * 6) * 0.5 * accel +
            Math.sin(rowT * 132 - time * 19 + cf * 2.5) * 0.26 * accel +
            Math.sin(rowT * 30 - time * 5.5 + cf * 1.4) * 0.42
          // keep the outer edges calm so the silhouette stays smooth
          const edgeCalm = 1 - Math.min(1, Math.max(0, (Math.abs(cf) * 2 - 0.6) / 0.4))
          pos.setY(vi, base[vi * 3 + 1] + surge * edgeCalm)
        }
        continue
      }

      // RIVER / plunge pool — waves TRAVELLING downstream (phase advances with
      // -time), a cross-chop and a slow broad heave; per-column skew so it
      // isn't a rigid extrusion, damped toward the banks so the meniscus edge
      // stays seated. Only the SURFACE verts move; the floor + walls stay put,
      // so the body keeps its thickness.
      for (let c = 1; c < NC - 1; c++) {
        const vi = i * VPR + c
        const cf = c / (NC - 1) - 0.5
        const travel =
          Math.sin(rowT * 30 - time * 3.0 + cf * 3.0) * 0.5 +
          Math.sin(rowT * 63 - time * 4.6 + cf * 1.4) * 0.22
        const chop = Math.sin(cf * 20 + time * 3.4 + rowT * 40) * 0.13
        const heave = Math.sin(rowT * 5.5 - time * 1.0) * 0.28
        const bankDamp = 1 - Math.min(1, Math.abs(cf) * 2) ** 2 * 0.6
        pos.setY(vi, base[vi * 3 + 1] + (travel + chop + heave) * bankDamp)
      }
    }
    pos.needsUpdate = true
    geometry.computeVertexNormals()
  })

  return (
    <group>
      <mesh geometry={geometry} renderOrder={2}>
        {/* group 0 — CASCADE: matte chocolate, so steep ropes don't chrome out.
            polygonOffset on BOTH groups — the channel is very shallow now
            (banks sit close to the water in Y), so from a steep near-top-down
            angle the water surface and the ground/bank right beside it are
            close enough in depth to z-fight into a speckled, glitchy mess;
            biasing the water reliably in front fixes that at any angle. */}
        <meshStandardMaterial
          attach="material-0"
          bumpMap={fallTex}
          bumpScale={0.22}
          vertexColors
          roughness={0.44}
          metalness={0.05}
          envMapIntensity={0.42}
          flatShading={false}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
          side={DoubleSide}
        />
        {/* group 1 — RIVER: wet lacquered chocolate, but NOT a mirror — at
            roughness 0.18 the plunge pool reflects the low golden key straight
            into camera as a blown white hotspot the bloom then flares */}
        <meshPhysicalMaterial
          ref={matRef}
          attach="material-1"
          bumpMap={rippleTex}
          bumpScale={0.34}
          vertexColors
          roughness={0.3}
          metalness={0.08}
          envMapIntensity={0.5}
          clearcoat={0.4}
          clearcoatRoughness={0.35}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
          side={DoubleSide}
        />
      </mesh>

      {/* churning white foam where the pour lands on each ledge */}
      {SHELF_LANDINGS.map(([x, , z], i) => {
        const last = i === SHELF_LANDINGS.length - 1
        if (last) return null
        return (
          <BlobCluster
            key={`froth${i}`}
            position={[x, getTerrainHeight(x, z) + 0.4, z]}
            baseRadius={2.8}
            satelliteCount={9}
            spread={1.5}
            colors={[candy.cream, candy.vanilla, candy.vanillaDeep]}
            materialKind="frosty"
            matte
            seed={11 + i * 4}
            castShadow={false}
          />
        )
      })}
      {/* a broad frothy apron filling the base plunge pool where the fall
          lands and becomes the river */}
      {(() => {
        const [px, , pz] = SHELF_LANDINGS[SHELF_LANDINGS.length - 1]
        const py = getTerrainHeight(px, pz) + 0.4
        return [0, 1, 2, 3].map((k) => {
          const a = (k / 4) * Math.PI * 2
          const r = k === 0 ? 0 : 5.5
          return (
            <BlobCluster
              key={`plunge${k}`}
              position={[px + Math.cos(a) * r, py, pz + Math.sin(a) * r * 0.7]}
              baseRadius={k === 0 ? 4.6 : 3.0}
              satelliteCount={k === 0 ? 14 : 8}
              spread={1.9}
              colors={[candy.cream, candy.vanilla, candy.vanillaDeep]}
              materialKind="frosty"
              matte
              seed={31 + k * 5}
              castShadow={false}
            />
          )
        })
      })()}
    </group>
  )
}
