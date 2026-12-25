import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedMesh,
  Object3D,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from 'three'
import { MOOD_CONFIG, skyPalette } from './palette'
import { getCloudBankTexture, getGlowSpriteTexture, getGodRayTexture } from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uStarMix;
  uniform float uSunsetMix;
  uniform float uTime;
  varying vec3 vDir;

  void main() {
    vec3 dir = normalize(vDir);
    float y = clamp(dir.y, -0.4, 1.0);
    // Airy painterly vertical blend with glowing horizon warmth
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.22, 0.16, y));
    col = mix(col, uZenith, smoothstep(0.14, 0.72, y));

    // Soft painterly wispy cirrus clouds across the upper sky dome
    float wisp = sin(dir.x * 8.5 + dir.z * 5.0 + uTime * 0.025) * cos(dir.z * 7.0 - dir.x * 4.0);
    float wisp2 = sin(dir.x * 16.0 - dir.z * 9.0 + uTime * 0.018);
    float wispBand = smoothstep(0.02, 0.28, y) * (1.0 - smoothstep(0.42, 0.80, y));
    float wispVal = max(0.0, wisp * 0.7 + wisp2 * 0.3) * wispBand;
    vec3 wispTint = mix(mix(uHorizon, uSunColor, 0.45), vec3(1.0, 0.82, 0.62), uSunsetMix);
    col = mix(col, wispTint, wispVal * (0.2 * (1.0 - uStarMix * 0.75)));

    // Blazing golden-amber ↔ rose sunset glow hugging the low horizon
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonBand = 1.0 - smoothstep(-0.08, 0.38, y);
    col += mix(vec3(1.0, 0.62, 0.34), vec3(1.0, 0.86, 0.54), pow(sunDot, 2.0)) * horizonBand * uSunsetMix * 0.42;

    // Warm radiant sun disc + restrained atmospheric Mie corona (soft painterly glow, never harsh glare)
    float corona = pow(sunDot, 5.5) * 0.16 + pow(sunDot, 22.0) * 0.16 + pow(sunDot, 88.0) * 0.24;
    float disc = smoothstep(0.9988, 0.9997, sunDot) * 0.44;
    col += uSunColor * (corona + disc) * (1.0 - uStarMix * 0.94);

    // Dreamy Milky Way violet-blue nebula ribbon strictly in deep dusk & night
    float band = exp(-pow((dir.y - 0.30 - dir.x * 0.28) * 3.4, 2.0));
    float ripple = 0.5 + 0.5 * sin(dir.x * 6.0 + dir.z * 4.0);
    col += mix(vec3(0.12, 0.22, 0.48), vec3(0.36, 0.20, 0.56), ripple) * band * 0.54 * smoothstep(0.42, 1.0, uStarMix);

    // Delicate luminous crescent moon perched serenely clear of the spire finial at Night
    vec3 moonDir = normalize(vec3(0.40, 0.44, -0.82));
    float mDot = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9972, 0.9980, mDot);
    vec3 shadowDir = normalize(vec3(0.413, 0.451, -0.812));
    float bite = smoothstep(0.9971, 0.9980, dot(dir, shadowDir));
    float crescent = clamp(moonDisc - bite, 0.0, 1.0);
    float moonHalo = pow(max(mDot, 0.0), 48.0) * 0.26 + pow(max(mDot, 0.0), 14.0) * 0.08;
    col += vec3(0.94, 0.97, 1.0) * (crescent * 1.32 + moonHalo) * smoothstep(0.55, 0.95, uStarMix);

    gl_FragColor = vec4(col, 1.0);
  }
`

const _tmpObj = new Object3D()
const _tZ = new Color()
const _tM = new Color()
const _tH = new Color()
const _tS = new Color()
const _tD = new Vector3()
const _cTop = new Color()
const _cBot = new Color()

const SKY_TRAFFIC = [
  { r: 108, y: 26, speed: 0.052, phase: 0.35, color: '#e6d8be', stripe: '#b88c4a', scale: 1.28 },
  { r: 122, y: 19, speed: -0.044, phase: 2.2, color: '#d7e3df', stripe: '#2e8b82', scale: 1.12 },
  { r: 102, y: 34, speed: 0.058, phase: 4.15, color: '#eadcc6', stripe: '#a8443c', scale: 1.04 },
  { r: 132, y: 30, speed: -0.038, phase: 5.3, color: '#e0d6c2', stripe: '#3d5a8a', scale: 1.08 },
]

export function SkyForgeSky() {
  const { camera } = useThree()
  const mood = useSkyForgeStore((s) => s.mood)
  const cloudTex = useMemo(() => getCloudBankTexture(), [])
  const mistTex = useMemo(() => getGlowSpriteTexture(), [])
  const rayTex = useMemo(() => getGodRayTexture(), [])

  const skyMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uZenith: { value: new Color(MOOD_CONFIG.day.skyZenith) },
          uMid: { value: new Color(MOOD_CONFIG.day.skyMid) },
          uHorizon: { value: new Color(MOOD_CONFIG.day.skyHorizon) },
          uSunColor: { value: new Color(MOOD_CONFIG.day.sunColor) },
          uSunDir: { value: new Vector3(...MOOD_CONFIG.day.sunDir) },
          uStarMix: { value: 0 },
          uSunsetMix: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )

  const domeGeo = useMemo(() => new SphereGeometry(560, 32, 22), [])
  const cloudsRef = useRef<InstancedMesh>(null)
  const cloudMatRef = useRef<MeshStandardMaterial>(null)
  const starsRef = useRef<Points>(null)
  const starMatRef = useRef<PointsMaterial>(null)
  const trafficRefs = useRef<(Group | null)[]>([])
  const wispGroupRef = useRef<Group>(null)
  const midCloudGroupRef = useRef<Group>(null)

  // Painterly layered billowing cloud bank sprites wrapping the sky basin & lower mountain skirts
  const paintedBanks = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; sx: number; sy: number; op: number }> = []
    let seed = 888
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    // Lower billowing cloud sea banks wrapping mountain skirts smoothly
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2 + (rand() - 0.5) * 0.14
      const dist = i % 2 === 0 ? 118 + rand() * 54 : 182 + rand() * 58
      arr.push({
        x: Math.cos(ang) * dist,
        y: -22 + rand() * 24 + (dist > 175 ? 12 : 0),
        z: Math.sin(ang) * dist,
        sx: 102 + rand() * 72,
        sy: 42 + rand() * 24,
        op: 0.46 + rand() * 0.24,
      })
    }
    // High soft painterly drifting horizon puffs
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.2
      const dist = 215 + rand() * 65
      arr.push({
        x: Math.cos(ang) * dist,
        y: 38 + rand() * 34,
        z: Math.sin(ang) * dist,
        sx: 110 + rand() * 60,
        sy: 36 + rand() * 18,
        op: 0.26 + rand() * 0.14,
      })
    }
    return arr
  }, [])

  // Soft volumetric-style mist wisps draping between mid & far silhouettes
  const wispBanks = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; sx: number; sy: number; op: number }> = []
    let seed = 777
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.16
      const dist = 124 + rand() * 62
      arr.push({
        x: Math.cos(ang) * dist,
        y: -14 + rand() * 28,
        z: Math.sin(ang) * dist,
        sx: 72 + rand() * 48,
        sy: 24 + rand() * 16,
        op: 0.2 + rand() * 0.14,
      })
    }
    return arr
  }, [])

  // Wispy mid-altitude cloud ribbons drifting gently between foreground islands and rear peaks
  const midWisps = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; sx: number; sy: number; op: number; phase: number }> = []
    let seed = 919
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.22
      const dist = 88 + rand() * 44
      arr.push({
        x: Math.cos(ang) * dist,
        y: 12 + rand() * 22,
        z: Math.sin(ang) * dist - 18,
        sx: 44 + rand() * 34,
        sy: 11 + rand() * 8,
        op: 0.14 + rand() * 0.1,
        phase: rand() * Math.PI * 2,
      })
    }
    return arr
  }, [])

  // Layered fluffy billowing cumulus clusters underneath (replaces flat oval discs)
  const cloudData = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number; tilt: number }> = []
    let seed = 42
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (rand() - 0.5) * 0.28
      const ring = 48 + rand() * 190
      const cx = Math.cos(ang) * ring
      const cy = -42 - rand() * 14
      const cz = Math.sin(ang) * ring
      const speed = 0.16 + rand() * 0.3
      const baseR = 11 + rand() * 10
      // 4 overlapping rounder puffs forming a sculptural cumulus cloud
      arr.push({ x: cx, y: cy + 2.2, z: cz, sx: baseR * 1.15, sy: baseR * 0.56, sz: baseR * 1.0, speed, tilt: (rand() - 0.5) * 0.16 })
      for (let p = 0; p < 3; p++) {
        const pa = (p / 3) * Math.PI * 2 + rand() * 0.9
        const pr = baseR * (0.52 + rand() * 0.28)
        arr.push({
          x: cx + Math.cos(pa) * baseR * 0.72,
          y: cy + (p === 0 ? 4.4 : 0.6) + rand() * 1.8,
          z: cz + Math.sin(pa) * baseR * 0.64,
          sx: pr * 1.08,
          sy: pr * (0.55 + rand() * 0.18),
          sz: pr * 0.96,
          speed,
          tilt: (rand() - 0.5) * 0.22,
        })
      }
    }
    return arr
  }, [])

  const starGeo = useMemo(() => {
    const count = 620
    const pos = new Float32Array(count * 3)
    let seed = 1337
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(0.06 + rand() * 0.94)
      const r = 410 + rand() * 95
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r
      pos[i * 3 + 1] = Math.cos(phi) * r
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    return geo
  }, [])

  useEffect(() => {
    if (cloudsRef.current) {
      cloudData.forEach((c, i) => {
        _tmpObj.position.set(c.x, c.y, c.z)
        _tmpObj.scale.set(c.sx, c.sy, c.sz)
        _tmpObj.rotation.set(c.tilt * 0.5, i * 0.7, c.tilt)
        _tmpObj.updateMatrix()
        cloudsRef.current!.setMatrixAt(i, _tmpObj.matrix)
      })
      cloudsRef.current.instanceMatrix.needsUpdate = true
      cloudsRef.current.computeBoundingSphere()
    }
    return () => {
      domeGeo.dispose()
      skyMat.dispose()
      starGeo.dispose()
    }
  }, [cloudData, domeGeo, skyMat, starGeo])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const curMood = useSkyForgeStore.getState().mood
    const cfg = MOOD_CONFIG[curMood]
    const k = 1 - Math.exp(-3.8 * dt)

    _tZ.set(cfg.skyZenith)
    _tM.set(cfg.skyMid)
    _tH.set(cfg.skyHorizon)
    _tS.set(cfg.sunColor)
    _tD.set(...cfg.sunDir)

    skyMat.uniforms.uZenith.value.lerp(_tZ, k)
    skyMat.uniforms.uMid.value.lerp(_tM, k)
    skyMat.uniforms.uHorizon.value.lerp(_tH, k)
    skyMat.uniforms.uSunColor.value.lerp(_tS, k)
    skyMat.uniforms.uSunDir.value.lerp(_tD, k)
    skyMat.uniforms.uStarMix.value += (cfg.starAlpha - skyMat.uniforms.uStarMix.value) * k
    const sunsetTarget = curMood === 'sunset' ? 1.0 : 0.0
    skyMat.uniforms.uSunsetMix.value += (sunsetTarget - skyMat.uniforms.uSunsetMix.value) * k
    skyMat.uniforms.uTime.value = t

    if (cloudMatRef.current) {
      _cTop.set(cfg.cloudTop)
      _cBot.set(cfg.cloudBottom)
      cloudMatRef.current.color.lerp(_cTop, k)
      cloudMatRef.current.emissive.lerp(_cBot, k)
    }

    if (cloudsRef.current) {
      for (let i = 0; i < cloudData.length; i++) {
        const c = cloudData[i]
        const driftX = ((c.x + t * c.speed + 260) % 520) - 260
        _tmpObj.position.set(driftX, c.y + Math.sin(t * 0.22 + i * 0.4) * 0.55, c.z)
        _tmpObj.scale.set(c.sx, c.sy, c.sz)
        _tmpObj.rotation.set(c.tilt * 0.5, i * 0.7, c.tilt)
        _tmpObj.updateMatrix()
        cloudsRef.current.setMatrixAt(i, _tmpObj.matrix)
      }
      cloudsRef.current.instanceMatrix.needsUpdate = true
    }

    if (starMatRef.current) {
      starMatRef.current.opacity += (cfg.starAlpha - starMatRef.current.opacity) * k
      if (starsRef.current) starsRef.current.rotation.y += dt * 0.008
    }

    trafficRefs.current.forEach((grp, idx) => {
      if (!grp) return
      const tr = SKY_TRAFFIC[idx]
      const ang = tr.phase + t * tr.speed
      const bx = Math.cos(ang) * tr.r
      const by = tr.y + Math.sin(t * 0.8 + idx * 2) * 1.15
      const bz = Math.sin(ang) * tr.r
      grp.position.set(bx, by, bz)
      grp.rotation.y = -ang
      grp.visible = Math.hypot(bx - camera.position.x, by - camera.position.y, bz - camera.position.z) > 28
    })

    // Slow parallax drift across distant mist wisps gliding in front of the citadels
    if (wispGroupRef.current) {
      wispGroupRef.current.rotation.y = Math.sin(t * 0.04) * 0.06
      wispGroupRef.current.children.forEach((sp, i) => {
        const w = wispBanks[i]
        if (!w) return
        sp.position.y = w.y + Math.sin(t * 0.25 + i * 1.1) * 1.8
      })
    }
    // Gentle mid-altitude cloud drift between foreground islands and horizon peaks
    if (midCloudGroupRef.current) {
      midCloudGroupRef.current.rotation.y = t * 0.008
      midCloudGroupRef.current.children.forEach((sp, i) => {
        const mw = midWisps[i]
        if (!mw) return
        sp.position.y = mw.y + Math.sin(t * 0.22 + mw.phase) * 1.4
      })
    }
  })

  const cloudBankColor = mood === 'night' ? '#363d7a' : mood === 'sunset' ? '#ffd5a8' : '#ffffff'
  const cloudBankOpacityScale = mood === 'night' ? 0.58 : mood === 'sunset' ? 0.86 : 0.92
  const wispColor = mood === 'night' ? '#3a4288' : mood === 'sunset' ? '#f5b98e' : '#f2f7fc'
  const wispOpacityScale = mood === 'night' ? 0.46 : mood === 'sunset' ? 0.65 : 0.68
  const showSunbeams = mood !== 'night'
  const beamColor = mood === 'sunset' ? '#ffcf82' : '#fff4cf'
  const beamOp = mood === 'sunset' ? 0.16 : 0.11

  return (
    <group>
      <mesh geometry={domeGeo} material={skyMat} renderOrder={-10} />
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial
          ref={starMatRef}
          color="#f4f2ff"
          size={1.3}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
        />
      </points>

      {/* Soft diagonal crepuscular sunbeams sweeping behind the castle in Day & Sunset */}
      {showSunbeams && (
        <group>
          <mesh position={mood === 'sunset' ? [-95, 62, -165] : [65, 74, -155]} rotation={[0, 0, mood === 'sunset' ? -0.46 : 0.42]}>
            <planeGeometry args={[52, 185]} />
            <meshBasicMaterial map={rayTex} color={beamColor} transparent opacity={beamOp} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={mood === 'sunset' ? [-45, 58, -172] : [20, 72, -162]} rotation={[0, 0, mood === 'sunset' ? -0.42 : 0.36]}>
            <planeGeometry args={[38, 170]} />
            <meshBasicMaterial map={rayTex} color={beamColor} transparent opacity={beamOp * 0.78} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={mood === 'sunset' ? [-140, 56, -158] : [115, 68, -148]} rotation={[0, 0, mood === 'sunset' ? -0.52 : 0.48]}>
            <planeGeometry args={[44, 175]} />
            <meshBasicMaterial map={rayTex} color={beamColor} transparent opacity={beamOp * 0.65} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      )}

      {/* Subtle deep under-cloud floor so no empty void appears underneath */}
      <instancedMesh ref={cloudsRef} args={[undefined, undefined, cloudData.length]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial
          ref={cloudMatRef}
          color={MOOD_CONFIG.day.cloudTop}
          emissive={MOOD_CONFIG.day.cloudBottom}
          emissiveIntensity={0.34}
          roughness={1.0}
          metalness={0.0}
          transparent
          opacity={0.5}
        />
      </instancedMesh>

      {/* Painterly billowing textured cloud banks wrapping the sky basin & horizon peaks */}
      {paintedBanks.map((cb, i) => (
        <sprite key={`cbank-${i}`} position={[cb.x, cb.y, cb.z]} scale={[cb.sx, cb.sy, 1]}>
          <spriteMaterial
            map={cloudTex}
            color={cloudBankColor}
            transparent
            opacity={cb.op * cloudBankOpacityScale}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Soft translucent mist wisps draping & drifting in parallax in front of distant mountains & floating citadels */}
      <group ref={wispGroupRef}>
        {wispBanks.map((w, i) => (
          <sprite key={`wisp-${i}`} position={[w.x, w.y, w.z]} scale={[w.sx, w.sy, 1]}>
            <spriteMaterial
              map={mistTex}
              color={wispColor}
              transparent
              opacity={w.op * wispOpacityScale}
              depthWrite={false}
              blending={mood === 'night' ? AdditiveBlending : undefined}
            />
          </sprite>
        ))}
      </group>

      {/* Wispy mid-altitude cloud ribbons weaving between foreground islands & rear peaks */}
      <group ref={midCloudGroupRef}>
        {midWisps.map((mw, i) => (
          <sprite key={`mwisp-${i}`} position={[mw.x, mw.y, mw.z]} scale={[mw.sx, mw.sy, 1]}>
            <spriteMaterial
              map={cloudTex}
              color={mood === 'night' ? '#46529a' : mood === 'sunset' ? '#ffd9be' : '#fffaf2'}
              transparent
              opacity={mw.op * (mood === 'night' ? 0.4 : mood === 'sunset' ? 0.8 : 0.72)}
              depthWrite={false}
            />
          </sprite>
        ))}
      </group>

      {/* Distant living sky traffic: ornate steampunk cruising dirigible airships */}
      {SKY_TRAFFIC.map((tr, i) => (
        <group
          key={i}
          ref={(el) => {
            trafficRefs.current[i] = el
          }}
          scale={tr.scale}
        >
          <mesh position={[0, 2.2, 0]} scale={[1.0, 0.95, 2.45]}>
            <sphereGeometry args={[1.6, 14, 10]} />
            <meshStandardMaterial color={tr.color} roughness={0.62} />
          </mesh>
          <mesh position={[0, 2.2, 0]} scale={[1.03, 0.28, 2.46]}>
            <sphereGeometry args={[1.6, 14, 8]} />
            <meshStandardMaterial color={tr.stripe} roughness={0.48} metalness={0.28} />
          </mesh>
          <mesh position={[0, 2.2, 3.95]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.38, 0.65, 8]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.9} roughness={0.2} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rz, k) => (
            <mesh key={k} position={[Math.sin(rz) * 1.15, 2.2 + Math.cos(rz) * 1.15, -2.95]} rotation={[0, 0, -rz]}>
              <boxGeometry args={[0.1, 1.25, 1.35]} />
              <meshStandardMaterial color={tr.stripe} roughness={0.5} metalness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.92, 0.68, 2.3]} />
            <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.85, 0.7]}>
            <cylinderGeometry args={[0.03, 0.03, 1.6, 5]} />
            <meshStandardMaterial color={skyPalette.brassDark} />
          </mesh>
          <mesh position={[0, 0.85, -0.7]}>
            <cylinderGeometry args={[0.03, 0.03, 1.6, 5]} />
            <meshStandardMaterial color={skyPalette.brassDark} />
          </mesh>
          <mesh position={[0, -0.15, 1.3]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial color="#fff3c4" emissive="#ffb84d" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
