import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Group,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { orig } from '../palette'

const DOME_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const DOME_FRAG = `
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -1.0, 1.0);
    // Rich Ukiyo-e woodblock sky: cobalt zenith -> teal mid -> warm apricot horizon!
    vec3 hor = vec3(0.92, 0.74, 0.56);
    vec3 mid = vec3(0.36, 0.58, 0.72);
    vec3 top = vec3(0.12, 0.29, 0.48);
    vec3 col = mix(hor, mid, smoothstep(-0.08, 0.28, y));
    col = mix(col, top, smoothstep(0.28, 0.85, y));
    gl_FragColor = vec4(col, 1.0);
  }
`

const PETAL_VERT = `
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float fall = fract(aPhase + uTime * 0.08);
    p.y = 1.25 - fall * 1.65;
    p.x += sin(uTime * 1.1 + aPhase * 12.0) * 0.05;
    p.z += cos(uTime * 0.9 + aPhase * 9.0) * 0.05;
    vAlpha = sin(fall * 3.14159265) * 0.85;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(15.0 / max(1.0, -mv.z), 1.8, 4.8);
    gl_Position = projectionMatrix * mv;
  }
`

const PETAL_FRAG = `
  varying float vAlpha;
  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    if (length(d) > 0.45) discard;
    gl_FragColor = vec4(0.88, 0.34, 0.42, vAlpha);
  }
`

function MiniMaple({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.09, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.028, 0.18, 5]} />
        <meshStandardMaterial color={orig.yakisugi} roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 0.22, 0]} scale={[1.25, 0.78, 1.25]} castShadow>
        <dodecahedronGeometry args={[0.13, 0]} />
        <meshStandardMaterial color={orig.crimsonMaple} roughness={0.72} flatShading />
      </mesh>
      <mesh position={[0.06, 0.27, 0.02]} scale={[0.85, 0.65, 0.85]}>
        <dodecahedronGeometry args={[0.095, 0]} />
        <meshStandardMaterial color={orig.mapleGold} roughness={0.7} flatShading />
      </mesh>
    </group>
  )
}

function MiniPine({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.022, 0.14, 5]} />
        <meshStandardMaterial color={orig.yakisugi} roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <coneGeometry args={[0.11, 0.16, 5]} />
        <meshStandardMaterial color={orig.pineDeep} roughness={0.78} flatShading />
      </mesh>
      <mesh position={[0, 0.27, 0]} castShadow>
        <coneGeometry args={[0.08, 0.14, 5]} />
        <meshStandardMaterial color={orig.pineLight} roughness={0.74} flatShading />
      </mesh>
    </group>
  )
}

/** Collector snow globe miniature matching the new Terraced Lacquer Canyon & Floating Archipelago! */
export function OrigamiGrovePreview() {
  const reducedMotion = usePrefersReducedMotion()
  const craneRef = useRef<Group>(null)
  const petalMatRef = useRef<ShaderMaterial>(null)

  const domeGeo = useMemo(() => new SphereGeometry(1.59, 32, 22, 0, Math.PI * 2, 0, 2.04), [])
  const domeMat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: DOME_VERT,
        fragmentShader: DOME_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )

  const { petalGeo, petalMat } = useMemo(() => {
    const count = 48
    const pos = new Float32Array(count * 3)
    const phase = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = (i * 2.399) % (Math.PI * 2)
      const r = 0.2 + ((i * 37) % 100) / 110
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = 0.2 + ((i * 19) % 100) / 100
      pos[i * 3 + 2] = Math.sin(a) * r
      phase[i] = ((i * 17) % 100) / 100
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('aPhase', new BufferAttribute(phase, 1))
    const m = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      transparent: true,
      depthWrite: false,
    })
    return { petalGeo: g, petalMat: m }
  }, [])

  useEffect(() => {
    return () => {
      domeGeo.dispose()
      domeMat.dispose()
      petalGeo.dispose()
      petalMat.dispose()
    }
  }, [domeGeo, domeMat, petalGeo, petalMat])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (petalMatRef.current) petalMatRef.current.uniforms.uTime.value = t
    if (craneRef.current) {
      const a = t * 0.65
      craneRef.current.position.set(Math.cos(a) * 0.62, 0.78 + Math.sin(t * 1.9) * 0.06, Math.sin(a) * 0.56 - 0.1)
      craneRef.current.rotation.y = -a
    }
  })

  return (
    <>
      <mesh geometry={domeGeo} material={domeMat} position={[0, 0.14, 0]} renderOrder={-5} />
      <points geometry={petalGeo} renderOrder={5}>
        <primitive object={petalMat} ref={petalMatRef} attach="material" />
      </points>

      <group position={[0, -0.5, 0]}>
        {/* Deep Prussian mirror lake base seated cleanly inside brass bezel */}
        <mesh position={[0, -0.02, 0]} receiveShadow>
          <cylinderGeometry args={[1.44, 1.46, 0.08, 36]} />
          <meshStandardMaterial color={orig.indigoDeep} roughness={0.34} />
        </mesh>

        {/* Sculpted asymmetric cliff mesa (North-Center) with sloped ishigaki stone foundation */}
        <mesh position={[0.02, 0.18, -0.45]} castShadow receiveShadow>
          <cylinderGeometry args={[0.52, 0.74, 0.36, 7]} />
          <meshStandardMaterial color={orig.cliffDark} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.02, 0.37, -0.45]}>
          <cylinderGeometry args={[0.52, 0.56, 0.05, 7]} />
          <meshStandardMaterial color={orig.mossMid} roughness={0.82} flatShading />
        </mesh>

        {/* Distant layered indigo woodblock peaks along back horizon inside the globe */}
        {[
          { x: -0.72, z: -0.78, h: 0.55, r: 0.34, c: '#263a57' },
          { x: 0.58, z: -0.82, h: 0.62, r: 0.38, c: '#1f324d' },
          { x: -0.1, z: -0.96, h: 0.7, r: 0.42, c: '#2f4666' },
        ].map((pk, idx) => (
          <mesh key={idx} position={[pk.x, pk.h * 0.42, pk.z]}>
            <coneGeometry args={[pk.r, pk.h, 5]} />
            <meshStandardMaterial color={pk.c} roughness={0.92} flatShading />
          </mesh>
        ))}

        {/* Iconic 3-Tier Lacquer & Indigo Grand Pagoda crowning the mesa */}
        <group position={[-0.08, 0.4, -0.46]}>
          {[
            { y: 0.08, w: 0.28, rw: 0.27, col: orig.indigoDeep },
            { y: 0.26, w: 0.22, rw: 0.22, col: orig.vermilionDark },
            { y: 0.42, w: 0.16, rw: 0.17, col: orig.indigoDeep },
          ].map((t, i) => (
            <group key={i} position={[0, t.y, 0]}>
              <mesh castShadow>
                <boxGeometry args={[t.w, 0.14, t.w]} />
                <meshStandardMaterial color="#ffcf88" emissive="#ff9f3c" emissiveIntensity={0.5} roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[t.rw, 0.14, 4]} />
                <meshStandardMaterial color={t.col} roughness={0.55} flatShading />
              </mesh>
            </group>
          ))}
        </group>

        {/* Cascading waterfall strip plunging from the north cliff into the lagoon */}
        <mesh position={[0.34, 0.2, -0.1]} rotation={[-0.4, 0, 0]}>
          <planeGeometry args={[0.2, 0.42]} />
          <meshStandardMaterial color="#d8eef8" emissive="#90c8e8" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>

        {/* West moss headland with Vermilion Stilt Tea House */}
        <mesh position={[-0.78, 0.08, 0.1]} receiveShadow>
          <cylinderGeometry args={[0.36, 0.42, 0.18, 6]} />
          <meshStandardMaterial color={orig.mossMid} roughness={0.82} flatShading />
        </mesh>
        <group position={[-0.74, 0.2, 0.12]}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.28, 0.16, 0.24]} />
            <meshStandardMaterial color="#ffd088" emissive="#ff9f3c" emissiveIntensity={0.48} />
          </mesh>
          <mesh position={[0, 0.21, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.28, 0.14, 4]} />
            <meshStandardMaterial color={orig.indigoDeep} roughness={0.56} flatShading />
          </mesh>
        </group>

        {/* Floating hexagonal Project Barge on the eastern lagoon */}
        <group position={[0.72, 0.04, 0.22]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.22, 0.19, 0.08, 6]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.18, 0.14, 0.18]} />
            <meshStandardMaterial color="#ffd490" emissive="#ff9f3c" emissiveIntensity={0.48} />
          </mesh>
          <mesh position={[0, 0.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.2, 0.13, 4]} />
            <meshStandardMaterial color={orig.vermilion} roughness={0.54} flatShading />
          </mesh>
        </group>

        {/* Zigzag cedar Yatsuhashi boardwalk crossing foreground lagoon */}
        <mesh position={[-0.18, 0.055, 0.42]} rotation={[0, 0.55, 0]}>
          <boxGeometry args={[0.14, 0.035, 0.68]} />
          <meshStandardMaterial color={orig.cedarLight} roughness={0.78} flatShading />
        </mesh>
        <mesh position={[0.28, 0.055, 0.36]} rotation={[0, -0.78, 0]}>
          <boxGeometry args={[0.14, 0.035, 0.56]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.62} flatShading />
        </mesh>

        {/* Tiny floating glowing tōrō nagashi paper lanterns on the lake */}
        {[
          [-0.08, 0.8],
          [0.42, 0.72],
          [0.88, 0.52],
          [-0.6, 0.58],
          [0.14, 0.22],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.04, lz]}>
            <boxGeometry args={[0.06, 0.055, 0.06]} />
            <meshStandardMaterial color="#ffeec2" emissive="#ffaa38" emissiveIntensity={1.6} />
          </mesh>
        ))}

        {/* Crimson Japanese maples & deep jade pines */}
        <MiniMaple position={[-0.58, 0.14, -0.18]} scale={1.08} />
        <MiniMaple position={[0.48, 0.35, -0.52]} scale={0.95} />
        <MiniMaple position={[-0.45, 0.02, 0.62]} scale={0.85} />
        <MiniPine position={[0.82, 0.02, -0.32]} scale={1.15} />
        <MiniPine position={[-0.98, 0.14, 0.22]} scale={0.98} />
      </group>

      {/* Soaring golden origami crane */}
      <group ref={craneRef} position={[0.5, 0.78, 0]} scale={0.78}>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.45, 0.85, 0.3]}>
          <octahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color={orig.goldBright} metalness={0.72} roughness={0.28} flatShading />
        </mesh>
        <mesh position={[-0.08, 0.02, 0]} rotation={[0, 0, 0.22]} scale={[1.2, 0.1, 0.65]}>
          <coneGeometry args={[0.08, 0.14, 3]} />
          <meshStandardMaterial color={orig.goldBright} metalness={0.68} roughness={0.3} flatShading />
        </mesh>
        <mesh position={[0.08, 0.02, 0]} rotation={[0, Math.PI, -0.22]} scale={[1.2, 0.1, 0.65]}>
          <coneGeometry args={[0.08, 0.14, 3]} />
          <meshStandardMaterial color={orig.goldBright} metalness={0.68} roughness={0.3} flatShading />
        </mesh>
      </group>
    </>
  )
}
