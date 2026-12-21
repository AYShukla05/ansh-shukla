import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BackSide,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MathUtils,
  Object3D,
  ShaderMaterial,
} from 'three'
import { MOOD_PALETTES } from './palette'
import { useOrigamiStore } from './origamiStore'
import { seededHash } from './unfoldMath'

const SKY_VERT = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform float uStarMix;
  uniform float uTime;
  varying vec3 vWorldDir;

  float h3(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  void main() {
    float h = clamp(vWorldDir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
    col = mix(col, uTop, smoothstep(0.24, 0.92, h));

    // Subtle soft sun halo toward east-south-east
    vec3 sunDir = normalize(vec3(0.58, 0.42, 0.45));
    float sunDot = max(dot(normalize(vWorldDir), sunDir), 0.0);
    col += mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.72, 0.42), uStarMix * 0.5) * pow(sunDot, 16.0) * 0.22 * (1.0 - uStarMix * 0.85);
    col += vec3(1.0, 0.98, 0.92) * pow(sunDot, 220.0) * 0.55 * (1.0 - uStarMix * 0.95);

    // Subtle twilight stars only in Lantern Dusk
    if (uStarMix > 0.02 && h > 0.08) {
      vec3 cell = floor(normalize(vWorldDir) * 140.0);
      float s = h3(cell);
      if (s > 0.992) {
        float twinkle = 0.6 + 0.4 * sin(uTime * 1.8 + s * 90.0);
        col += vec3(0.95, 0.96, 1.0) * twinkle * uStarMix * smoothstep(0.08, 0.35, h) * 0.85;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

const dummy = new Object3D()
const tmpTop = new Color()
const tmpMid = new Color()
const tmpHor = new Color()

export function OrigamiSky() {
  const cloudGroupRef = useRef<Group>(null)
  const petalRef = useRef<InstancedMesh>(null)
  const fireflyRef = useRef<InstancedMesh>(null)

  const skyMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTop: { value: new Color(MOOD_PALETTES.morning.skyTop) },
          uMid: { value: new Color(MOOD_PALETTES.morning.skyMid) },
          uHorizon: { value: new Color(MOOD_PALETTES.morning.skyHorizon) },
          uStarMix: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )

  // Low-poly folded paper clouds arranged around the skyline
  const clouds = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + seededHash(i * 7 + 1) * 0.25
      const r = 115 + seededHash(i * 7 + 2) * 85
      return {
        x: Math.cos(a) * r,
        y: 38 + seededHash(i * 7 + 3) * 26,
        z: Math.sin(a) * r,
        scale: 0.9 + seededHash(i * 7 + 4) * 1.1,
        rot: seededHash(i * 7 + 5) * Math.PI * 2,
        speed: 0.008 + seededHash(i * 7 + 6) * 0.008,
      }
    })
  }, [])

  // Wind-swept drifting folded sakura & maple petals
  const petalCount = 240
  const petalData = useMemo(() => {
    return Array.from({ length: petalCount }, (_, i) => ({
      x: (seededHash(i * 11 + 1) - 0.5) * 145,
      y: 2 + seededHash(i * 11 + 2) * 28,
      z: (seededHash(i * 11 + 3) - 0.5) * 145,
      speedY: 0.72 + seededHash(i * 11 + 4) * 0.9,
      driftX: 0.55 + seededHash(i * 11 + 5) * 0.7,
      phase: seededHash(i * 11 + 6) * Math.PI * 2,
      scale: 0.18 + seededHash(i * 11 + 7) * 0.14,
    }))
  }, [])

  // Warm dusk fireflies floating near lagoon & floating lanterns
  const fireflyCount = 92
  const fireflyData = useMemo(() => {
    return Array.from({ length: fireflyCount }, (_, i) => {
      const a = seededHash(i * 13 + 1) * Math.PI * 2
      const r = 10 + seededHash(i * 13 + 2) * 56
      return {
        x: Math.cos(a) * r,
        y: 1.8 + seededHash(i * 13 + 3) * 8.2,
        z: Math.sin(a) * r,
        phase: seededHash(i * 13 + 4) * Math.PI * 2,
        speed: 0.5 + seededHash(i * 13 + 5) * 0.7,
      }
    })
  }, [])

  useEffect(() => {
    if (petalRef.current) {
      petalRef.current.instanceMatrix.setUsage(DynamicDrawUsage)
    }
    if (fireflyRef.current) {
      fireflyRef.current.instanceMatrix.setUsage(DynamicDrawUsage)
    }
    return () => {
      skyMat.dispose()
    }
  }, [skyMat])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const mood = useOrigamiStore.getState().mood
    const p = MOOD_PALETTES[mood]

    tmpTop.set(p.skyTop)
    tmpMid.set(p.skyMid)
    tmpHor.set(p.skyHorizon)
    skyMat.uniforms.uTop.value.lerp(tmpTop, 1 - Math.exp(-7 * dt))
    skyMat.uniforms.uMid.value.lerp(tmpMid, 1 - Math.exp(-7 * dt))
    skyMat.uniforms.uHorizon.value.lerp(tmpHor, 1 - Math.exp(-7 * dt))
    const targetStars = mood === 'dusk' ? 1 : mood === 'golden' ? 0.12 : 0
    skyMat.uniforms.uStarMix.value = MathUtils.damp(skyMat.uniforms.uStarMix.value, targetStars, 6.5, dt)
    skyMat.uniforms.uTime.value = t

    if (cloudGroupRef.current) {
      cloudGroupRef.current.rotation.y += dt * 0.008
    }

    if (petalRef.current) {
      for (let i = 0; i < petalCount; i++) {
        const d = petalData[i]
        const y = ((d.y - t * d.speedY) % 28 + 28) % 28 + 0.8
        const x = d.x + Math.sin(t * 0.5 + d.phase) * 2.8
        const z = d.z + Math.cos(t * 0.42 + d.phase) * 2.2
        dummy.position.set(x, y, z)
        dummy.rotation.set(t * 1.1 + d.phase, t * 0.8 + d.phase, Math.sin(t + d.phase) * 0.6)
        dummy.scale.set(d.scale, d.scale * 0.12, d.scale * 1.45)
        dummy.updateMatrix()
        petalRef.current.setMatrixAt(i, dummy.matrix)
      }
      petalRef.current.instanceMatrix.needsUpdate = true
    }

    if (fireflyRef.current) {
      const showRatio = mood === 'dusk' ? 1 : mood === 'golden' ? 0.45 : 0
      fireflyRef.current.visible = showRatio > 0.05
      if (fireflyRef.current.visible) {
        for (let i = 0; i < fireflyCount; i++) {
          const f = fireflyData[i]
          const pulse = (0.4 + 0.6 * Math.sin(t * 2.6 + f.phase)) * showRatio
          dummy.position.set(
            f.x + Math.sin(t * f.speed + f.phase) * 2.2,
            f.y + Math.cos(t * f.speed * 0.7 + f.phase) * 1.1,
            f.z + Math.cos(t * f.speed * 0.8 + f.phase) * 2.2,
          )
          dummy.scale.setScalar(0.14 + pulse * 0.16)
          dummy.rotation.set(0, 0, 0)
          dummy.updateMatrix()
          fireflyRef.current.setMatrixAt(i, dummy.matrix)
        }
        fireflyRef.current.instanceMatrix.needsUpdate = true
      }
    }
  })

  return (
    <group>
      {/* Sky dome */}
      <mesh material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[360, 32, 20]} />
      </mesh>

      {/* Crisp low-poly folded paper clouds */}
      <group ref={cloudGroupRef}>
        {clouds.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]} rotation={[0, c.rot, 0]} scale={c.scale}>
            <mesh position={[0, 0, 0]} scale={[2.4, 0.75, 1.4]}>
              <octahedronGeometry args={[3.8, 0]} />
              <meshStandardMaterial color="#e6d7c1" roughness={0.92} flatShading />
            </mesh>
            <mesh position={[5.2, -0.8, 0.8]} scale={[1.7, 0.62, 1.15]}>
              <octahedronGeometry args={[3.1, 0]} />
              <meshStandardMaterial color="#d9c6ad" roughness={0.92} flatShading />
            </mesh>
            <mesh position={[-4.6, -0.7, -0.6]} scale={[1.5, 0.56, 1.1]}>
              <octahedronGeometry args={[2.9, 0]} />
              <meshStandardMaterial color="#dfd0ba" roughness={0.92} flatShading />
            </mesh>
          </group>
        ))}
      </group>

      {/* Drifting autumn maple & sakura petals */}
      <instancedMesh ref={petalRef} args={[undefined, undefined, petalCount]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#e0748d" roughness={0.74} flatShading />
      </instancedMesh>

      {/* Glowing golden fireflies at Golden Hour & Lantern Dusk */}
      <instancedMesh ref={fireflyRef} args={[undefined, undefined, fireflyCount]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#ffe6a0"
          emissive="#ffbd59"
          emissiveIntensity={2.2}
          roughness={0.3}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  )
}
