import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  Vector3,
  type Group,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { royal } from '../palette'
import { INDIA_COAST_POLY, OFFSHORE_ISLANDS } from '../peninsulaShape'
import { INDIA_RIVERS } from '../terrainHeight'

const GROUND_Y = -0.56
const OCEAN_R = 1.46
const OCEAN_TOP_Y = 0.015
const DOME_CENTER_Y = 0.14
const SKY_DOME_R = 1.59

// Fit the entire sovereign Map of India (Indira Col / Gilgit-Baltistan / Aksai Chin
// to Kanyakumari & Sri Lanka; Rann of Kutch to Arunachal / Kibithu & Andaman-Nicobar)
// boldly inside OCEAN_R with a clean turquoise Arabian Sea & Bay of Bengal border.
const { CENTER_X, CENTER_Z, WORLD_SCALE } = (() => {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of INDIA_COAST_POLY) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  for (const isl of OFFSHORE_ISLANDS) {
    minX = Math.min(minX, isl.cx - isl.rx)
    maxX = Math.max(maxX, isl.cx + isl.rx)
    minZ = Math.min(minZ, isl.cz - isl.rz)
    maxZ = Math.max(maxZ, isl.cz + isl.rz)
  }
  const cx = (minX + maxX) * 0.5
  const cz = (minZ + maxZ) * 0.5
  let maxR = 1
  for (const [x, z] of INDIA_COAST_POLY) {
    maxR = Math.max(maxR, Math.hypot(x - cx, z - cz))
  }
  for (const isl of OFFSHORE_ISLANDS) {
    maxR = Math.max(maxR, Math.hypot(isl.cx - cx, isl.cz - cz) + Math.max(isl.rx, isl.rz))
  }
  return { CENTER_X: cx, CENTER_Z: cz, WORLD_SCALE: 1.24 / maxR }
})()

function worldToMini(wx: number, wz: number): [number, number] {
  return [(wx - CENTER_X) * WORLD_SCALE, (wz - CENTER_Z) * WORLD_SCALE]
}

// ---------------------------------------------------------------------------
// Golden-Twilight Royal India Sky Dome + Stars + Rising Lantern Sparks
// ---------------------------------------------------------------------------
const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -0.35, 1.0);
    // Rich sapphire-indigo zenith -> royal rose-plum -> luminous saffron-gold horizon
    vec3 zenith = vec3(0.05, 0.11, 0.28);
    vec3 upper = vec3(0.12, 0.22, 0.46);
    vec3 rose = vec3(0.56, 0.28, 0.38);
    vec3 saffron = vec3(0.95, 0.62, 0.32);
    vec3 dawn = vec3(1.0, 0.84, 0.52);

    vec3 col = mix(dawn, saffron, smoothstep(-0.24, 0.06, y));
    col = mix(col, rose, smoothstep(0.03, 0.28, y));
    col = mix(col, upper, smoothstep(0.24, 0.58, y));
    col = mix(col, zenith, smoothstep(0.52, 0.96, y));

    // Tuck bottom rim cleanly inside plinth
    float lowerShade = smoothstep(-0.18, -0.34, y);
    col = mix(col, vec3(0.12, 0.07, 0.06), lowerShade * 0.72);

    // Warm golden Himalayan dawn halo behind the northern crown
    vec3 sunDir = normalize(vec3(0.22, 0.24, -0.94));
    float sun = max(dot(normalize(vDir), sunDir), 0.0);
    col += vec3(1.0, 0.86, 0.54) * (pow(sun, 18.0) * 0.55 + pow(sun, 4.5) * 0.18);

    // Subtle soft magenta-gold cloud-band glow across mid horizon
    float band = exp(-pow((y - 0.14) / 0.11, 2.0)) * (0.55 + 0.45 * sin(vDir.x * 4.5));
    col += vec3(0.98, 0.58, 0.38) * band * 0.12;

    gl_FragColor = vec4(col, 1.0);
  }
`

const SOFT_MOTE_VERT = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uRiseSpeed;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    if (uRiseSpeed > 0.0) {
      float cycle = fract(aPhase + uTime * uRiseSpeed);
      pos.y = -0.36 + cycle * 1.48;
      pos.x += sin(uTime * 0.8 + aPhase * 17.0) * 0.055;
      pos.z += cos(uTime * 0.7 + aPhase * 13.0) * 0.055;
      vAlpha = sin(cycle * 3.14159265) * 0.92;
    } else {
      vAlpha = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * 1.5 + aPhase * 18.84), 2.0);
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * (4.1 / max(1.0, -mvPos.z)), 1.2, 5.2);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SOFT_MOTE_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (r >= 0.99) discard;
    float glow = exp(-r * r * 5.4);
    gl_FragColor = vec4(vColor, clamp(glow * vAlpha, 0.0, 1.0));
  }
`

function hash01(seed: number): number {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function MiniRoyalSky() {
  const starMatRef = useRef<ShaderMaterial>(null)
  const moteMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const { skyGeo, skyMat, starGeo, starMat, moteGeo, moteMat } = useMemo(() => {
    const sg = new SphereGeometry(SKY_DOME_R, 40, 26, 0, Math.PI * 2, 0, 2.04)
    const sm = new ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: BackSide,
      depthWrite: false,
    })

    // Twinkling stars high in the sapphire-indigo upper sky
    const starCount = 96
    const stPos = new Float32Array(starCount * 3)
    const stSize = new Float32Array(starCount)
    const stPhase = new Float32Array(starCount)
    const stCol = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const az = hash01(i * 4.7 + 1) * Math.PI * 2
      const el = 0.28 + hash01(i * 7.3 + 2) * 0.7
      const r = 1.38 + hash01(i * 3.1 + 3) * 0.1
      const phi = Math.acos(el)
      stPos[i * 3] = r * Math.sin(phi) * Math.cos(az)
      stPos[i * 3 + 1] = r * Math.cos(phi) + 0.1
      stPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(az)
      stSize[i] = 1.0 + hash01(i * 9.1 + 4) * 1.4
      stPhase[i] = hash01(i * 5.9 + 5)
      const warm = i % 3 === 0
      stCol[i * 3] = 1.0
      stCol[i * 3 + 1] = warm ? 0.92 : 0.95
      stCol[i * 3 + 2] = warm ? 0.72 : 1.0
    }
    const stG = new BufferGeometry()
    stG.setAttribute('position', new BufferAttribute(stPos, 3))
    stG.setAttribute('aSize', new BufferAttribute(stSize, 1))
    stG.setAttribute('aPhase', new BufferAttribute(stPhase, 1))
    stG.setAttribute('aColor', new BufferAttribute(stCol, 3))

    const stM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRiseSpeed: { value: 0 } },
      vertexShader: SOFT_MOTE_VERT,
      fragmentShader: SOFT_MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    // Rising warm golden marigold / Diwali lantern sparks inside the globe
    const moteCount = 46
    const mPos = new Float32Array(moteCount * 3)
    const mSize = new Float32Array(moteCount)
    const mPhase = new Float32Array(moteCount)
    const mCol = new Float32Array(moteCount * 3)
    for (let i = 0; i < moteCount; i++) {
      const a = hash01(i * 11.7 + 9) * Math.PI * 2
      const rad = Math.sqrt(hash01(i * 6.3 + 4)) * 1.08
      mPos[i * 3] = Math.cos(a) * rad
      mPos[i * 3 + 1] = 0
      mPos[i * 3 + 2] = Math.sin(a) * rad
      mSize[i] = 1.2 + hash01(i * 8.1 + 7) * 1.3
      mPhase[i] = hash01(i * 13.3 + 2)
      const isMarigold = i % 3 === 0
      mCol[i * 3] = 1.0
      mCol[i * 3 + 1] = isMarigold ? 0.72 : 0.88
      mCol[i * 3 + 2] = isMarigold ? 0.24 : 0.45
    }
    const mG = new BufferGeometry()
    mG.setAttribute('position', new BufferAttribute(mPos, 3))
    mG.setAttribute('aSize', new BufferAttribute(mSize, 1))
    mG.setAttribute('aPhase', new BufferAttribute(mPhase, 1))
    mG.setAttribute('aColor', new BufferAttribute(mCol, 3))

    const mM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRiseSpeed: { value: 0.055 } },
      vertexShader: SOFT_MOTE_VERT,
      fragmentShader: SOFT_MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    return { skyGeo: sg, skyMat: sm, starGeo: stG, starMat: stM, moteGeo: mG, moteMat: mM }
  }, [])

  useEffect(() => {
    return () => {
      skyGeo.dispose()
      skyMat.dispose()
      starGeo.dispose()
      starMat.dispose()
      moteGeo.dispose()
      moteMat.dispose()
    }
  }, [skyGeo, skyMat, starGeo, starMat, moteGeo, moteMat])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (starMatRef.current) starMatRef.current.uniforms.uTime.value = t
    if (moteMatRef.current) moteMatRef.current.uniforms.uTime.value = t
  })

  return (
    <group>
      <mesh geometry={skyGeo} material={skyMat} position={[0, DOME_CENTER_Y, 0]} renderOrder={-5} />
      {/* Glowing golden dawn sun peeking behind the eastern Himalayas */}
      <mesh position={[0.26, 0.46, -1.16]}>
        <sphereGeometry args={[0.105, 18, 16]} />
        <meshBasicMaterial color="#ffe4a3" />
      </mesh>
      <points geometry={starGeo} renderOrder={2}>
        <primitive object={starMat} ref={starMatRef} attach="material" />
      </points>
      <points geometry={moteGeo} renderOrder={5}>
        <primitive object={moteMat} ref={moteMatRef} attach="material" />
      </points>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Geometry builders for real sovereign India landmass, coastal lagoon & rivers
// ---------------------------------------------------------------------------
function buildShapeFromPoly(poly: readonly (readonly [number, number])[], scaleOut = 1): Shape {
  const s = new Shape()
  for (let i = 0; i < poly.length; i++) {
    const [mx, mz] = worldToMini(poly[i][0], poly[i][1])
    // ExtrudeGeometry lays shape in XY; rotating -PI/2 around X maps shape +Y -> world -Z
    const sx = mx * scaleOut
    const sy = -mz * scaleOut
    if (i === 0) s.moveTo(sx, sy)
    else s.lineTo(sx, sy)
  }
  s.closePath()
  return s
}

function buildOffshoreShape(
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  rot: number,
  scaleOut = 1,
): Shape {
  const s = new Shape()
  const segs = 22
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const wob = 1 + Math.sin(a * 3 + cx * 0.1) * 0.08 + Math.cos(a * 5) * 0.04
    const lx = Math.cos(a) * rx * wob * scaleOut
    const lz = Math.sin(a) * rz * wob * scaleOut
    const wx = cx + lx * Math.cos(rot) - lz * Math.sin(rot)
    const wz = cz + lx * Math.sin(rot) + lz * Math.cos(rot)
    const [mx, mz] = worldToMini(wx, wz)
    if (i === 0) s.moveTo(mx, -mz)
    else s.lineTo(mx, -mz)
  }
  s.closePath()
  return s
}

function buildRiverRibbon(points: readonly (readonly [number, number])[], halfW: number, y: number): BufferGeometry {
  const curve = new CatmullRomCurve3(
    points.map(([wx, wz]) => {
      const [mx, mz] = worldToMini(wx, wz)
      return new Vector3(mx, y, mz)
    }),
  )
  const pts = curve.getSpacedPoints(26)
  const positions: number[] = []
  const indices: number[] = []
  const up = new Vector3(0, 1, 0)
  const tan = new Vector3()
  const side = new Vector3()

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    tan.subVectors(next, prev)
    tan.y = 0
    if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0)
    else tan.normalize()
    side.crossVectors(up, tan).normalize()
    const w = halfW * (0.55 + 0.65 * (i / Math.max(1, pts.length - 1)))
    positions.push(pts[i].x + side.x * w, y, pts[i].z + side.z * w)
    positions.push(pts[i].x - side.x * w, y, pts[i].z - side.z * w)
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ---------------------------------------------------------------------------
// Reusable handcrafted miniature architectural & natural props
// ---------------------------------------------------------------------------
function DuskCloud({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.015, 0]}>
        <sphereGeometry args={[0.092, 12, 10]} />
        <meshStandardMaterial color="#fde8d4" roughness={0.94} />
      </mesh>
      <mesh position={[-0.08, -0.012, 0.012]}>
        <sphereGeometry args={[0.068, 10, 8]} />
        <meshStandardMaterial color="#f5c9b8" roughness={0.95} />
      </mesh>
      <mesh position={[0.082, -0.01, -0.008]}>
        <sphereGeometry args={[0.072, 10, 8]} />
        <meshStandardMaterial color="#fde8d4" roughness={0.95} />
      </mesh>
      <mesh position={[0.01, -0.02, 0.048]}>
        <sphereGeometry args={[0.056, 10, 8]} />
        <meshStandardMaterial color="#efc0b2" roughness={0.95} />
      </mesh>
    </group>
  )
}

function MiniSkyLantern({
  position,
  color = '#f59e0b',
  scale = 1,
}: {
  position: [number, number, number]
  color?: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      <mesh>
        <cylinderGeometry args={[0.024, 0.018, 0.048, 8]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.6}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0.026, 0]}>
        <sphereGeometry args={[0.018, 8, 6]} />
        <meshStandardMaterial color="#fff3c4" emissive="#fbbf24" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, -0.025, 0]}>
        <sphereGeometry args={[0.009, 6, 6]} />
        <meshBasicMaterial color="#fffbeb" />
      </mesh>
    </group>
  )
}

function MiniSailDhow({ position, rotY }: { position: [number, number, number]; rotY: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[0.048, 0.022, 0.11]} />
        <meshStandardMaterial color="#5c3620" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.055, 0.005]}>
        <cylinderGeometry args={[0.004, 0.005, 0.09, 6]} />
        <meshStandardMaterial color="#3e2516" roughness={0.82} />
      </mesh>
      {/* Lateen triangular billowing sail */}
      <mesh position={[0.01, 0.062, -0.01]} rotation={[0, Math.PI / 2, 0.25]}>
        <coneGeometry args={[0.048, 0.088, 3]} />
        <meshStandardMaterial color="#fdf4e3" roughness={0.72} />
      </mesh>
      {/* Tiny bow amber lantern */}
      <mesh position={[0, 0.028, 0.052]}>
        <sphereGeometry args={[0.009, 6, 6]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.0} />
      </mesh>
    </group>
  )
}

function MiniCoconutPalm({ position, lean = 0.22, rotY = 0 }: { position: [number, number, number]; lean?: number; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[lean * 0.04, 0.055, 0]} rotation={[0, 0, -lean]}>
        <cylinderGeometry args={[0.006, 0.011, 0.11, 6]} />
        <meshStandardMaterial color="#70492e" roughness={0.88} />
      </mesh>
      <group position={[lean * 0.08, 0.105, 0]}>
        {[0, 1.25, 2.5, 3.8, 5.05].map((a, i) => (
          <mesh key={i} rotation={[0.45, a, 0]} position={[Math.sin(a) * 0.028, 0, Math.cos(a) * 0.028]}>
            <boxGeometry args={[0.014, 0.006, 0.062]} />
            <meshStandardMaterial color="#3c7a38" roughness={0.78} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/**
 * Unmistakable, museum-grade "Living Bharat" collector snow-globe miniature:
 * - Official sovereign Map of India coastline + Sri Lanka, Lakshadweep & Andaman-Nicobar
 * - Turquoise shallow lagoon & luminous white shoreline foam collar
 * - Golden-twilight sky with twinkling stars, dawn sun, rising Diwali sparks, sky lanterns & clouds
 * - Sweeping snow-capped Himalayan range (J&K / Ladakh / Himachal / Uttarakhand / Sikkim / Arunachal)
 * - Darjeeling arched viaduct + animated miniature blue-and-cream Toy Train
 * - Sacred winding rivers (Ganga, Yamuna, Brahmaputra, Narmada, Godavari)
 * - Taj-style white marble dome, Brihadeeswarar Chola Vimana, Hawa Mahal, Jodhpur Blue City,
 *   Sanchi Stupa, Tawang Gompa, Rainbow Dravidian Gopuram, Konark Sun Wheel & Rann of Kutch
 * - Animated Royal Elephant strolling around the heartland, bobbing sailing dhows & dancing kites
 */
export function RoyalIndiaPreview() {
  const elephantRef = useRef<Group>(null)
  const trainRef = useRef<Group>(null)
  const lanternsRef = useRef<Group>(null)
  const cloudsRef = useRef<Group>(null)
  const kitesRef = useRef<Group>(null)
  const dhowsRef = useRef<Group>(null)
  const pineTrunkRef = useRef<InstancedMesh>(null)
  const pineConeRef = useRef<InstancedMesh>(null)
  const diyaRef = useRef<InstancedMesh>(null)
  const reducedMotion = usePrefersReducedMotion()

  const geometries = useMemo(() => {
    const mainlandShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.0)
    const shelfShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.085)
    const foamShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.032)

    const landGeo = new ExtrudeGeometry(mainlandShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    })
    landGeo.rotateX(-Math.PI / 2)

    const beachGeo = new ExtrudeGeometry(foamShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    })
    beachGeo.rotateX(-Math.PI / 2)

    const lagoonGeo = new ExtrudeGeometry(shelfShape, {
      depth: 0.005,
      bevelEnabled: false,
    })
    lagoonGeo.rotateX(-Math.PI / 2)

    const islandGeos = OFFSHORE_ISLANDS.map((isl) => {
      const geo = new ExtrudeGeometry(
        buildOffshoreShape(isl.cx, isl.cz, isl.rx, isl.rz, isl.rot, 1.0),
        { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.005, bevelSegments: 1 },
      )
      geo.rotateX(-Math.PI / 2)
      const lagoon = new ExtrudeGeometry(
        buildOffshoreShape(isl.cx, isl.cz, isl.rx, isl.rz, isl.rot, 1.24),
        { depth: 0.004, bevelEnabled: false },
      )
      lagoon.rotateX(-Math.PI / 2)
      return { id: isl.id, geo, lagoon, pos: worldToMini(isl.cx, isl.cz) }
    })

    const riverGeos = INDIA_RIVERS.filter((r) =>
      ['ganga', 'yamuna', 'brahmaputra', 'godavari', 'narmada', 'kaveri'].includes(r.id),
    ).map((r) => ({
      id: r.id,
      geo: buildRiverRibbon(r.points, r.id === 'ganga' || r.id === 'brahmaputra' ? 0.016 : 0.011, 0.072),
    }))

    return { landGeo, beachGeo, lagoonGeo, islandGeos, riverGeos }
  }, [])

  useEffect(() => {
    return () => {
      geometries.landGeo.dispose()
      geometries.beachGeo.dispose()
      geometries.lagoonGeo.dispose()
      geometries.islandGeos.forEach((i) => {
        i.geo.dispose()
        i.lagoon.dispose()
      })
      geometries.riverGeos.forEach((r) => r.geo.dispose())
    }
  }, [geometries])

  // Populate instanced snow-flocked Himalayan deodar pines & warm riverfront diyas
  const pineSpecs = useMemo<[number, number, number][]>(
    () => [
      // Western Himalayas & foothills
      [-26, -124, 1.05],
      [-14, -116, 0.95],
      [-2, -108, 1.12],
      [14, -104, 1.0],
      [30, -98, 0.92],
      [48, -90, 1.05],
      // Sikkim / Darjeeling / Arunachal NE foothills
      [92, -80, 1.1],
      [108, -78, 0.96],
      [126, -74, 1.05],
      [144, -76, 1.12],
      [162, -74, 0.95],
      [182, -76, 1.0],
      [196, -68, 0.9],
      // Central & Eastern Sal forest cluster
      [62, -12, 0.95],
      [74, 4, 1.05],
      [54, 22, 0.88],
      [82, 26, 0.92],
      [94, -22, 1.0],
      [-24, 12, 0.92],
      [-14, 34, 0.95],
      [14, 46, 0.88],
      [38, 52, 0.95],
    ],
    [],
  )

  const diyaSpecs = useMemo<[number, number][]>(
    () => [
      [16, -54],
      [28, -50],
      [44, -52],
      [58, -52],
      [76, -50],
      [92, -40],
      [10, -28],
      [24, -18],
      [-18, -32],
      [-48, -24],
      [8, 62],
      [-2, 86],
      [22, 108],
      [6, 128],
    ],
    [],
  )

  useEffect(() => {
    const dummy = new Object3D()
    const c = new Color()
    if (pineTrunkRef.current && pineConeRef.current) {
      pineSpecs.forEach(([wx, wz, sc], i) => {
        const [mx, mz] = worldToMini(wx, wz)
        const s = sc * (0.88 + hash01(i * 4.1) * 0.26)
        dummy.position.set(mx, 0.085, mz)
        dummy.rotation.set(0, hash01(i * 7.3) * Math.PI * 2, 0)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        pineTrunkRef.current!.setMatrixAt(i, dummy.matrix)

        dummy.position.set(mx, 0.132 * s + 0.032, mz)
        dummy.scale.set(s, s * 1.15, s)
        dummy.updateMatrix()
        pineConeRef.current!.setMatrixAt(i, dummy.matrix)

        c.set(i % 3 === 0 ? '#1d5c40' : i % 3 === 1 ? '#296c45' : '#357b47')
        pineConeRef.current!.setColorAt(i, c)
      })
      pineTrunkRef.current.instanceMatrix.needsUpdate = true
      pineConeRef.current.instanceMatrix.needsUpdate = true
      if (pineConeRef.current.instanceColor) pineConeRef.current.instanceColor.needsUpdate = true
      pineTrunkRef.current.computeBoundingSphere()
      pineConeRef.current.computeBoundingSphere()
    }
    if (diyaRef.current) {
      diyaSpecs.forEach(([wx, wz], i) => {
        const [mx, mz] = worldToMini(wx, wz)
        dummy.position.set(mx, 0.082, mz)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        diyaRef.current!.setMatrixAt(i, dummy.matrix)
        c.set(i % 2 === 0 ? '#fbbf24' : '#fb923c')
        diyaRef.current!.setColorAt(i, c)
      })
      diyaRef.current.instanceMatrix.needsUpdate = true
      if (diyaRef.current.instanceColor) diyaRef.current.instanceColor.needsUpdate = true
      diyaRef.current.computeBoundingSphere()
    }
  }, [pineSpecs, diyaSpecs])

  // Real geographic anchors converted to mini globe coordinates
  const anchors = useMemo(() => {
    const pt = (wx: number, wz: number) => worldToMini(wx, wz)
    return {
      taj: pt(12, -52),
      hawaMahal: pt(-40, -34),
      jodhpur: pt(-66, -24),
      kutch: pt(-94, -14),
      thar: pt(-76, -54),
      sanchi: pt(-4, -12),
      konark: pt(76, 12),
      brihadeeswarar: pt(12, 86),
      gopuram: pt(10, 122),
      kanyakumari: pt(-4, 148),
      tawang: pt(178, -82),
      keralaPalm1: pt(-24, 118),
      keralaPalm2: pt(-28, 96),
      goaPalm: pt(-46, 54),
      sriLankaPalm: pt(38, 166),
      andamanPalm: pt(162, 108),
      lakshPalm: pt(-60, 122),
      viaductStart: pt(106, -84),
      viaductEnd: pt(158, -76),
    }
  }, [])

  // Animated living details (no per-frame allocations)
  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime

    if (elephantRef.current) {
      const a = t * 0.42
      const [cx, cz] = anchors.sanchi
      const ex = cx + Math.sin(a) * 0.16
      const ez = cz + 0.11 + Math.cos(a) * 0.11
      elephantRef.current.position.set(ex, 0.068, ez)
      elephantRef.current.rotation.y = Math.atan2(Math.cos(a) * 0.16, -Math.sin(a) * 0.11)
    }
    if (trainRef.current) {
      const u = 0.5 + 0.46 * Math.sin(t * 0.55)
      const x = anchors.viaductStart[0] + (anchors.viaductEnd[0] - anchors.viaductStart[0]) * u
      const z = anchors.viaductStart[1] + (anchors.viaductEnd[1] - anchors.viaductStart[1]) * u
      trainRef.current.position.set(x, 0.245, z)
      const dir = Math.cos(t * 0.55) >= 0 ? 1 : -1
      trainRef.current.rotation.y = Math.atan2(
        (anchors.viaductEnd[0] - anchors.viaductStart[0]) * dir,
        (anchors.viaductEnd[1] - anchors.viaductStart[1]) * dir,
      )
    }
    if (lanternsRef.current) {
      lanternsRef.current.children.forEach((l, i) => {
        l.position.y = 0.62 + (i % 3) * 0.14 + Math.sin(t * 0.9 + i * 1.4) * 0.045
      })
    }
    if (cloudsRef.current) {
      cloudsRef.current.children.forEach((c, i) => {
        c.position.x += Math.sin(t * 0.35 + i * 2.1) * 0.0003
        c.position.y = 0.78 + (i % 2) * 0.14 + Math.sin(t * 0.5 + i * 1.7) * 0.018
      })
    }
    if (kitesRef.current) {
      kitesRef.current.children.forEach((k, i) => {
        k.position.y = 0.72 + (i % 2) * 0.18 + Math.sin(t * 1.9 + i * 1.5) * 0.04
        k.rotation.z = Math.PI / 4 + Math.sin(t * 2.4 + i) * 0.14
      })
    }
    if (dhowsRef.current) {
      dhowsRef.current.children.forEach((d, i) => {
        d.position.y = OCEAN_TOP_Y + Math.sin(t * 1.7 + i * 2.4) * 0.008
        d.rotation.z = Math.sin(t * 1.4 + i * 1.9) * 0.06
      })
    }
  })

  // Sweeping jagged snow-capped Himalayan range spanning FULL sovereign North Crown
  // (POJK / Gilgit-Baltistan / Ladakh / Aksai Chin -> Himachal -> Uttarakhand -> Sikkim -> Arunachal)
  const himalayanPeaks: readonly [number, number, number, number][] = [
    [-58, -172, 0.16, 0.44], // Gilgit-Baltistan / Nanga Parbat west
    [-34, -184, 0.2, 0.56], // Karakoram / K2 crown
    [-4, -170, 0.17, 0.5], // Ladakh / Aksai Chin north
    [16, -142, 0.16, 0.46], // Himachal peaks
    [34, -118, 0.15, 0.42], // Uttarakhand / Kedarnath ridge
    [60, -104, 0.13, 0.36], // Nepal/UP shoulder
    [98, -96, 0.16, 0.46], // Sikkim / Kanchenjunga
    [136, -98, 0.17, 0.44], // Western Arunachal
    [166, -106, 0.19, 0.52], // Upper Siang / Dibang Valley crown
    [194, -92, 0.15, 0.38], // Anjaw / Kibithu east peak
  ]

  return (
    <>
      <MiniRoyalSky />

      <group position={[0, GROUND_Y, 0]}>
        {/* Deep sapphire-teal Indian Ocean disc filling collector plinth rim */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
          <circleGeometry args={[OCEAN_R, 64]} />
          <meshPhysicalMaterial
            color="#0b6e82"
            roughness={0.14}
            metalness={0.22}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
          />
        </mesh>

        {/* Turquoise shallow coastal lagoon shelf hugging the real India coastline */}
        <mesh geometry={geometries.lagoonGeo} position={[0, 0.011, 0]}>
          <meshStandardMaterial color="#19a3ad" roughness={0.22} metalness={0.12} transparent opacity={0.86} />
        </mesh>

        {/* White shoreline foam + golden sandy beach lip */}
        <mesh geometry={geometries.beachGeo} position={[0, 0.015, 0]} receiveShadow>
          <meshStandardMaterial color="#e9d2a2" roughness={0.86} />
        </mesh>

        {/* Main sovereign India landmass (sandstone bevel + lush emerald heartland) */}
        <mesh geometry={geometries.landGeo} position={[0, 0.02, 0]} receiveShadow castShadow>
          <meshStandardMaterial color="#3c7340" roughness={0.84} />
        </mesh>

        {/* Offshore islands: Sri Lanka, Lakshadweep, Andaman & Nicobar */}
        {geometries.islandGeos.map((isl) => (
          <group key={isl.id}>
            <mesh geometry={isl.lagoon} position={[0, 0.011, 0]}>
              <meshStandardMaterial color="#22b5b8" roughness={0.24} transparent opacity={0.82} />
            </mesh>
            <mesh geometry={isl.geo} position={[0, 0.018, 0]} receiveShadow castShadow>
              <meshStandardMaterial color="#3b7843" roughness={0.84} />
            </mesh>
          </group>
        ))}

        {/* Rama Setu stepping stones connecting Tamil Nadu to Sri Lanka */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const [rx, rz] = worldToMini(11 + 14 * t, 141 + 19 * t)
          return (
            <mesh key={i} position={[rx, 0.032, rz]}>
              <cylinderGeometry args={[0.022, 0.028, 0.02, 8]} />
              <meshStandardMaterial color="#e6cfa0" roughness={0.9} />
            </mesh>
          )
        })}

        {/* Biome overlays: Golden Thar Desert & luminous white Rann of Kutch salt flat */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchors.thar[0], 0.071, anchors.thar[1]]}>
          <circleGeometry args={[0.24, 24]} />
          <meshStandardMaterial color={royal.tharDune} roughness={0.94} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchors.kutch[0], 0.072, anchors.kutch[1]]}>
          <circleGeometry args={[0.145, 22]} />
          <meshStandardMaterial color="#f2f4f7" roughness={0.72} />
        </mesh>
        {/* Warm Deccan ochre plateau tint around central monuments */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchors.sanchi[0], 0.071, anchors.sanchi[1] + 0.05]}>
          <circleGeometry args={[0.31, 28]} />
          <meshStandardMaterial color="#c99c58" roughness={0.9} transparent opacity={0.42} />
        </mesh>

        {/* Winding sacred rivers (Ganga, Yamuna, Brahmaputra, Godavari, Narmada, Kaveri) */}
        {geometries.riverGeos.map((r) => (
          <mesh key={r.id} geometry={r.geo}>
            <meshPhysicalMaterial
              color="#22c3cf"
              roughness={0.08}
              metalness={0.22}
              clearcoat={1}
            />
          </mesh>
        ))}

        {/* Sweeping Snow-Capped Himalayan Crown */}
        {himalayanPeaks.map(([wx, wz, r, h], i) => {
          const [px, pz] = worldToMini(wx, wz)
          return (
            <group key={i} position={[px, 0.068, pz]}>
              <mesh castShadow position={[0, h * 0.44, 0]}>
                <coneGeometry args={[r, h, 7]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#50607a' : '#63718b'}
                  roughness={0.92}
                  flatShading
                />
              </mesh>
              <mesh position={[0, h * 0.74, 0]}>
                <coneGeometry args={[r * 0.46, h * 0.44, 7]} />
                <meshStandardMaterial color="#f2f7ff" roughness={0.8} flatShading />
              </mesh>
            </group>
          )
        })}

        {/* Darjeeling Himalayan Arched Viaduct + Live Animated Miniature Toy Train */}
        <group>
          {[0, 0.25, 0.5, 0.75, 1].map((u, i) => {
            const x = anchors.viaductStart[0] + (anchors.viaductEnd[0] - anchors.viaductStart[0]) * u
            const z = anchors.viaductStart[1] + (anchors.viaductEnd[1] - anchors.viaductStart[1]) * u
            return (
              <mesh key={i} position={[x, 0.145, z]} castShadow>
                <boxGeometry args={[0.022, 0.16, 0.026]} />
                <meshStandardMaterial color="#cfc2ab" roughness={0.82} />
              </mesh>
            )
          })}
          <mesh
            position={[
              (anchors.viaductStart[0] + anchors.viaductEnd[0]) * 0.5,
              0.228,
              (anchors.viaductStart[1] + anchors.viaductEnd[1]) * 0.5,
            ]}
            rotation={[
              0,
              -Math.atan2(
                anchors.viaductEnd[1] - anchors.viaductStart[1],
                anchors.viaductEnd[0] - anchors.viaductStart[0],
              ),
              0,
            ]}
          >
            <boxGeometry
              args={[
                Math.hypot(
                  anchors.viaductEnd[0] - anchors.viaductStart[0],
                  anchors.viaductEnd[1] - anchors.viaductStart[1],
                ) + 0.06,
                0.022,
                0.038,
              ]}
            />
            <meshStandardMaterial color="#d8cbb5" roughness={0.78} />
          </mesh>
          <group ref={trainRef} position={[anchors.viaductStart[0], 0.245, anchors.viaductStart[1]]}>
            <mesh position={[0, 0.015, 0.025]}>
              <boxGeometry args={[0.026, 0.028, 0.048]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.015, -0.028]}>
              <boxGeometry args={[0.024, 0.024, 0.044]} />
              <meshStandardMaterial color="#f5e6cc" roughness={0.45} />
            </mesh>
            {/* Glowing warm train headlight */}
            <mesh position={[0, 0.018, 0.052]}>
              <sphereGeometry args={[0.008, 6, 6]} />
              <meshStandardMaterial color="#fffbeb" emissive="#fde047" emissiveIntensity={2.8} />
            </mesh>
          </group>
        </group>

        {/* Hero North-Central Marble Sanctuary (Taj-inspired dome + 4 slender minarets) */}
        <group position={[anchors.taj[0], 0.07, anchors.taj[1]]}>
          <mesh castShadow position={[0, 0.025, 0]}>
            <boxGeometry args={[0.26, 0.05, 0.26]} />
            <meshStandardMaterial color="#f5eee1" roughness={0.5} />
          </mesh>
          <mesh castShadow position={[0, 0.1, 0]}>
            <boxGeometry args={[0.16, 0.11, 0.16]} />
            <meshStandardMaterial color="#fff9f0" roughness={0.42} />
          </mesh>
          {/* Glowing arched portal */}
          <mesh position={[0, 0.09, 0.082]}>
            <boxGeometry args={[0.055, 0.075, 0.008]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2.2} />
          </mesh>
          <mesh castShadow position={[0, 0.195, 0]} scale={[1, 1.18, 1]}>
            <sphereGeometry args={[0.068, 14, 12]} />
            <meshStandardMaterial color="#fffbf2" roughness={0.28} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.285, 0]}>
            <coneGeometry args={[0.016, 0.048, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
          {[
            [-0.105, -0.105],
            [0.105, -0.105],
            [-0.105, 0.105],
            [0.105, 0.105],
          ].map(([mx, mz], i) => (
            <group key={i} position={[mx, 0.05, mz]}>
              <mesh position={[0, 0.085, 0]}>
                <cylinderGeometry args={[0.01, 0.015, 0.17, 8]} />
                <meshStandardMaterial color="#fbf5e8" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.175, 0]}>
                <sphereGeometry args={[0.013, 8, 8]} />
                <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.18} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Central Sanchi Stupa + Golden Sun-Chariot Hub */}
        <group position={[anchors.sanchi[0], 0.07, anchors.sanchi[1]]}>
          <mesh castShadow position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.095, 0.105, 0.06, 16]} />
            <meshStandardMaterial color="#c98e57" roughness={0.78} />
          </mesh>
          <mesh castShadow position={[0, 0.055, 0]}>
            <sphereGeometry args={[0.082, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#dfa96e" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.145, 0]}>
            <boxGeometry args={[0.035, 0.025, 0.035]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.172, 0]}>
            <coneGeometry args={[0.014, 0.035, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.15} />
          </mesh>
        </group>

        {/* West Jaipur Hawa Mahal (warm glowing pink honeycomb facade) */}
        <group position={[anchors.hawaMahal[0], 0.07, anchors.hawaMahal[1]]} rotation={[0, 0.25, 0]}>
          <mesh castShadow position={[0, 0.068, 0]}>
            <boxGeometry args={[0.17, 0.135, 0.09]} />
            <meshStandardMaterial color="#d86452" roughness={0.64} />
          </mesh>
          <mesh castShadow position={[0, 0.16, 0]}>
            <boxGeometry args={[0.13, 0.085, 0.075]} />
            <meshStandardMaterial color="#cb5644" roughness={0.64} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.085, 0.045, 0.055]} />
            <meshStandardMaterial color="#fbf2e5" roughness={0.48} />
          </mesh>
          {/* Glowing amber jharokha window bands */}
          {[-0.045, 0, 0.045].map((wx, i) => (
            <mesh key={i} position={[wx, 0.085, 0.048]}>
              <boxGeometry args={[0.02, 0.052, 0.006]} />
              <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.2} />
            </mesh>
          ))}
        </group>

        {/* Jodhpur Blue City cottages nestled beside Thar dunes */}
        <group position={[anchors.jodhpur[0], 0.07, anchors.jodhpur[1]]}>
          {[
            [0, 0, 0.055, 0.048, '#2b6cb0'],
            [0.055, 0.03, 0.046, 0.062, '#3b82f6'],
            [-0.05, 0.038, 0.048, 0.04, '#1d4ed8'],
            [-0.02, -0.05, 0.05, 0.055, '#60a5fa'],
          ].map(([cx, cz, w, h, col], i) => (
            <group key={i} position={[cx as number, 0, cz as number]}>
              <mesh position={[0, (h as number) * 0.5, 0]}>
                <boxGeometry args={[w as number, h as number, w as number]} />
                <meshStandardMaterial color={col as string} roughness={0.72} />
              </mesh>
              <mesh position={[0, (h as number) * 0.5, (w as number) * 0.52]}>
                <boxGeometry args={[0.015, 0.018, 0.004]} />
                <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.8} />
              </mesh>
            </group>
          ))}
        </group>

        {/* East Arunachal Tawang Monastery (crimson & ivory perched in NE mountains) */}
        <group position={[anchors.tawang[0], 0.095, anchors.tawang[1]]}>
          <mesh castShadow position={[0, 0.045, 0]}>
            <boxGeometry args={[0.14, 0.09, 0.1]} />
            <meshStandardMaterial color="#f5efe4" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <boxGeometry args={[0.155, 0.024, 0.115]} />
            <meshStandardMaterial color="#9f1239" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.132, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.105, 0.058, 4]} />
            <meshStandardMaterial color="#b4781f" metalness={0.52} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.052, 0.053]}>
            <boxGeometry args={[0.075, 0.026, 0.006]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2.0} />
          </mesh>
        </group>

        {/* East Odisha Konark Golden Sun Wheel */}
        <group position={[anchors.konark[0], 0.118, anchors.konark[1]]} rotation={[0, 0.6, 0]}>
          <mesh>
            <torusGeometry args={[0.068, 0.012, 8, 18]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.022, 0]}>
            <boxGeometry args={[0.14, 0.048, 0.055]} />
            <meshStandardMaterial color={royal.kalingaOchre} roughness={0.76} />
          </mesh>
        </group>

        {/* South India Hero Brihadeeswarar Chola Vimana pyramid */}
        <group position={[anchors.brihadeeswarar[0], 0.07, anchors.brihadeeswarar[1]]}>
          {[
            [0.032, 0.19, 0.064, '#b87638'],
            [0.088, 0.15, 0.054, '#ca8a42'],
            [0.138, 0.118, 0.048, '#b87236'],
            [0.182, 0.088, 0.042, '#d49a52'],
            [0.218, 0.064, 0.034, '#deb06c'],
          ].map(([y, w, h, col], i) => (
            <mesh key={i} castShadow position={[0, y as number, 0]}>
              <boxGeometry args={[w as number, h as number, w as number]} />
              <meshStandardMaterial color={col as string} roughness={0.62} />
            </mesh>
          ))}
          <mesh position={[0, 0.252, 0]}>
            <sphereGeometry args={[0.042, 10, 8]} />
            <meshStandardMaterial color="#e0aa5c" roughness={0.44} flatShading />
          </mesh>
          <mesh position={[0, 0.298, 0]}>
            <coneGeometry args={[0.012, 0.042, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
          </mesh>
        </group>

        {/* Rainbow Polychrome Dravidian Gopuram Gate (Tamil Nadu) */}
        <group position={[anchors.gopuram[0], 0.07, anchors.gopuram[1]]}>
          {[
            [0.032, 0.14, 0.064, royal.gopuramCoral],
            [0.084, 0.116, 0.052, royal.gopuramTeal],
            [0.128, 0.094, 0.046, royal.gopuramSaffron],
            [0.168, 0.072, 0.04, royal.gopuramMagenta],
          ].map(([y, w, h, col], i) => (
            <mesh key={i} castShadow position={[0, y as number, 0]}>
              <boxGeometry args={[w as number, h as number, 0.068]} />
              <meshStandardMaterial color={col as string} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 0.205, 0]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
        </group>

        {/* Kanyakumari golden ocean spire at the southern tip */}
        <group position={[anchors.kanyakumari[0], 0.06, anchors.kanyakumari[1] + 0.05]}>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.036, 0.048, 0.05, 8]} />
            <meshStandardMaterial color="#8f6b56" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.072, 0]}>
            <coneGeometry args={[0.024, 0.052, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.78} roughness={0.22} />
          </mesh>
        </group>

        {/* Instanced Deodar Pine Foothills & Sal Forest Trees */}
        <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, pineSpecs.length]}>
          <cylinderGeometry args={[0.008, 0.012, 0.045, 6]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={pineConeRef} args={[undefined, undefined, pineSpecs.length]} castShadow>
          <coneGeometry args={[0.038, 0.115, 7]} />
          <meshStandardMaterial roughness={0.82} flatShading />
        </instancedMesh>

        {/* Warm glowing amber Diwali / Ghat Diyas shimmering across India */}
        <instancedMesh ref={diyaRef} args={[undefined, undefined, diyaSpecs.length]}>
          <sphereGeometry args={[0.011, 7, 7]} />
          <meshBasicMaterial />
        </instancedMesh>

        {/* Leaning Coconut Palms along Malabar Coast & Offshore Atolls */}
        <MiniCoconutPalm position={[anchors.keralaPalm1[0], 0.065, anchors.keralaPalm1[1]]} rotY={0.4} />
        <MiniCoconutPalm position={[anchors.keralaPalm2[0], 0.065, anchors.keralaPalm2[1]]} rotY={1.8} lean={0.18} />
        <MiniCoconutPalm position={[anchors.goaPalm[0], 0.065, anchors.goaPalm[1]]} rotY={-0.6} lean={0.24} />
        <MiniCoconutPalm position={[anchors.sriLankaPalm[0], 0.06, anchors.sriLankaPalm[1]]} rotY={2.4} />
        <MiniCoconutPalm position={[anchors.andamanPalm[0], 0.06, anchors.andamanPalm[1]]} rotY={0.9} />
        <MiniCoconutPalm position={[anchors.lakshPalm[0], 0.06, anchors.lakshPalm[1]]} rotY={-1.1} />

        {/* Gently bobbing wooden sailing dhows in the Arabian Sea & Bay of Bengal */}
        <group ref={dhowsRef}>
          <MiniSailDhow position={[-0.96, OCEAN_TOP_Y, 0.42]} rotY={0.65} />
          <MiniSailDhow position={[0.76, OCEAN_TOP_Y, 0.68]} rotY={-0.75} />
        </group>

        {/* Floating warm sky lanterns overhead */}
        <group ref={lanternsRef}>
          <MiniSkyLantern position={[-0.56, 0.66, -0.26]} color="#f59e0b" scale={1.15} />
          <MiniSkyLantern position={[0.58, 0.78, -0.34]} color="#fb923c" scale={1.0} />
          <MiniSkyLantern position={[-0.14, 0.92, -0.18]} color="#facc15" scale={1.2} />
          <MiniSkyLantern position={[0.28, 0.72, 0.24]} color="#f97316" scale={0.95} />
        </group>

        {/* Soft dusk-lit clouds framing the Himalayan crown */}
        <group ref={cloudsRef}>
          <DuskCloud position={[-0.64, 0.84, -0.44]} scale={0.95} />
          <DuskCloud position={[0.66, 0.94, -0.4]} scale={1.05} />
          <DuskCloud position={[-0.08, 1.06, -0.62]} scale={0.82} />
        </group>

        {/* Dancing Uttarayan diamond kites */}
        <group ref={kitesRef}>
          {[
            [-0.42, 0.78, 0.14, '#e11d48'],
            [0.44, 0.88, 0.06, '#0d9488'],
            [0.06, 0.98, 0.32, '#f59e0b'],
          ].map(([kx, ky, kz, col], i) => (
            <mesh
              key={i}
              position={[kx as number, ky as number, kz as number]}
              rotation={[0.28, 0.35, Math.PI / 4]}
            >
              <boxGeometry args={[0.075, 0.075, 0.012]} />
              <meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={0.45} />
            </mesh>
          ))}
        </group>

        {/* Richly articulated animated Royal Elephant strolling across the heartland */}
        <group ref={elephantRef} position={[anchors.sanchi[0], 0.068, anchors.sanchi[1] + 0.11]}>
          <mesh castShadow position={[0, 0.048, 0]} scale={[0.9, 0.86, 1.2]}>
            <sphereGeometry args={[0.046, 10, 8]} />
            <meshStandardMaterial color={royal.elephantSkin} roughness={0.85} />
          </mesh>
          {/* Head, floppy ears, curved trunk & ivory tusks */}
          <mesh position={[0, 0.062, 0.052]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshStandardMaterial color={royal.elephantLight} roughness={0.82} />
          </mesh>
          <mesh position={[-0.032, 0.062, 0.044]} rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.012, 0.038, 0.028]} />
            <meshStandardMaterial color={royal.elephantDark} roughness={0.85} />
          </mesh>
          <mesh position={[0.032, 0.062, 0.044]} rotation={[0, -0.4, 0]}>
            <boxGeometry args={[0.012, 0.038, 0.028]} />
            <meshStandardMaterial color={royal.elephantDark} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.042, 0.082]} rotation={[0.45, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.013, 0.052, 6]} />
            <meshStandardMaterial color={royal.elephantSkin} roughness={0.84} />
          </mesh>
          <mesh position={[-0.015, 0.046, 0.078]} rotation={[0.9, 0, 0.15]}>
            <coneGeometry args={[0.005, 0.028, 6]} />
            <meshStandardMaterial color="#fff8eb" roughness={0.35} />
          </mesh>
          <mesh position={[0.015, 0.046, 0.078]} rotation={[0.9, 0, -0.15]}>
            <coneGeometry args={[0.005, 0.028, 6]} />
            <meshStandardMaterial color="#fff8eb" roughness={0.35} />
          </mesh>
          {/* Crimson silk caparison & gleaming gold howdah */}
          <mesh position={[0, 0.082, 0]}>
            <boxGeometry args={[0.052, 0.038, 0.062]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.112, 0]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.16} />
          </mesh>
        </group>
      </group>
    </>
  )
}
