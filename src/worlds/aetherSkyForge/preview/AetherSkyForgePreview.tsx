import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, ShaderMaterial, SphereGeometry, type Group } from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { skyPalette } from '../palette'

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
    float y = clamp(vDir.y, -0.25, 1.0);
    vec3 horizon = vec3(0.84, 0.90, 0.95);
    vec3 mid = vec3(0.42, 0.68, 0.87);
    vec3 zenith = vec3(0.16, 0.36, 0.64);
    vec3 col = mix(horizon, mid, smoothstep(-0.08, 0.32, y));
    col = mix(col, zenith, smoothstep(0.32, 0.88, y));
    gl_FragColor = vec4(col, 1.0);
  }
`

function MiniSky() {
  const geo = useMemo(() => new SphereGeometry(1.59, 28, 20, 0, Math.PI * 2, 0, 2.1), [])
  const mat = useMemo(
    () => new ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false }),
    [],
  )
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  return <mesh geometry={geo} material={mat} position={[0, 0.1, 0]} renderOrder={-5} />
}

/** Collector snow-globe miniature for Aether Sky-Forge */
export function AetherSkyForgePreview() {
  const shipRef = useRef<Group>(null)
  const orreryRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (shipRef.current) {
      const a = t * 0.55
      shipRef.current.position.set(Math.cos(a) * 0.72, 0.25 + Math.sin(t * 1.4) * 0.06, Math.sin(a) * 0.56)
      shipRef.current.rotation.y = -a + Math.PI
    }
    if (orreryRef.current) {
      orreryRef.current.rotation.y = t * 0.8
    }
  })

  return (
    <>
      <MiniSky />
      <group position={[0, -0.3, 0]}>
        {/* Fluffy cloud bed */}
        {[
          [-0.65, -0.28, -0.2, 0.38],
          [0.0, -0.32, -0.35, 0.44],
          [0.62, -0.26, -0.15, 0.36],
          [-0.35, -0.3, 0.35, 0.36],
          [0.35, -0.3, 0.38, 0.34],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} scale={[1.25, 0.45, 1]}>
            <sphereGeometry args={[r, 10, 8]} />
            <meshStandardMaterial color="#f5f1e8" roughness={0.96} />
          </mesh>
        ))}

        {/* Floating rock cone + cobblestone deck */}
        <mesh position={[0, -0.2, 0]}>
          <coneGeometry args={[0.62, 0.55, 8]} />
          <meshStandardMaterial color="#67625c" roughness={0.94} flatShading />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.65, 0.62, 0.08, 12]} />
          <meshStandardMaterial color="#cfc6b6" roughness={0.86} />
        </mesh>

        {/* Central Grand Clocktower */}
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[0.28, 0.54, 0.28]} />
          <meshStandardMaterial color="#d8d0c0" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.46, 0.146]}>
          <circleGeometry args={[0.09, 14]} />
          <meshStandardMaterial color="#ffe4a1" emissive={skyPalette.amberWindow} emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <coneGeometry args={[0.22, 0.32, 6]} />
          <meshStandardMaterial color={skyPalette.verdigris} roughness={0.4} metalness={0.5} />
        </mesh>

        {/* West Glass Conservatory */}
        <mesh position={[-0.4, 0.16, 0.06]}>
          <sphereGeometry args={[0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#b9ebe2" emissive="#ffd180" emissiveIntensity={0.35} roughness={0.18} />
        </mesh>

        {/* East Spinning Brass Orrery */}
        <group ref={orreryRef} position={[0.42, 0.3, -0.05]}>
          <mesh>
            <sphereGeometry args={[0.06, 10, 10]} />
            <meshStandardMaterial color="#fff1be" emissive={skyPalette.lanternGold} emissiveIntensity={1.6} />
          </mesh>
          <mesh rotation={[0.5, 0, 0]}>
            <torusGeometry args={[0.16, 0.015, 6, 18]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* Underside brass gear hint */}
        <mesh position={[-0.18, -0.08, 0.42]} rotation={[0.1, 0.3, 0]}>
          <torusGeometry args={[0.14, 0.025, 6, 14]} />
          <meshStandardMaterial color={skyPalette.brass} metalness={0.85} roughness={0.26} />
        </mesh>

        {/* Orbiting miniature dirigible */}
        <group ref={shipRef} position={[0.6, 0.25, 0.3]}>
          <mesh scale={[1, 0.85, 1.8]}>
            <sphereGeometry args={[0.08, 10, 8]} />
            <meshStandardMaterial color={skyPalette.canvasCream} roughness={0.62} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <boxGeometry args={[0.06, 0.04, 0.14]} />
            <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.7} />
          </mesh>
        </group>
      </group>
    </>
  )
}
