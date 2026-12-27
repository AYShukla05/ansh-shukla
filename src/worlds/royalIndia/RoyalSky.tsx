import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, Color, ShaderMaterial, Vector3 } from 'three'
import { royal } from './palette'
import { useRoyalStore, type WeatherMood } from './royalStore'

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunStrength;
  uniform float uStars;
  uniform float uClouds;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(vec3(i, 1.0));
    float b = hash(vec3(i + vec2(1.0, 0.0), 1.0));
    float c = hash(vec3(i + vec2(0.0, 1.0), 1.0));
    float d = hash(vec3(i + vec2(1.0, 1.0), 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
    col = mix(col, uTop, smoothstep(0.28, 0.92, h));

    // Sun glow + crisp disc (morning & sunset)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunDot, 10.0) * 0.36 * uSunStrength;
    col += vec3(1.0, 0.96, 0.88) * smoothstep(0.9962, 0.9992, sunDot) * 1.15 * uSunStrength;

    // Silky feathered multi-octave cloud wisps eliminating sharp band edges
    if (uClouds > 0.01 && h > 0.02) {
      vec2 uv = dir.xz / (h + 0.34) * 1.45 + vec2(uTime * 0.014, uTime * 0.006);
      float c = noise(uv) * 0.52 + noise(uv * 2.1 + 3.1) * 0.32 + noise(uv * 4.2 + 7.4) * 0.16;
      float band = pow(smoothstep(0.36, 0.82, c), 1.35) * smoothstep(0.02, 0.24, h) * (1.0 - smoothstep(0.76, 0.98, h) * 0.45);
      vec3 brightCloud = mix(uHorizon, vec3(0.96, 0.95, 0.94), 0.48);
      vec3 darkCloud = mix(vec3(0.34, 0.42, 0.5), vec3(0.22, 0.28, 0.36), c);
      vec3 cloudCol = mix(brightCloud, darkCloud, smoothstep(0.22, 0.82, uClouds));
      col = mix(col, cloudCol, band * mix(0.22, 0.68, uClouds));
    }

    // Twinkling Diwali night stars, subtle Milky Way band & silver crescent moon
    if (uStars > 0.01 && h > 0.06) {
      // Soft diagonal Milky Way stardust veil sweeping above the Himalayan valley
      float mwCoord = dir.x * 0.72 + (dir.y - 0.55) * 0.85;
      float mwBand = exp(-mwCoord * mwCoord * 18.0) * smoothstep(0.12, 0.45, h);
      float mwDust = noise(dir.xz * 7.5 + dir.y * 5.0) * 0.65 + noise(dir.xz * 15.0) * 0.35;
      col += vec3(0.38, 0.44, 0.78) * mwBand * mwDust * uStars * 0.28;

      vec3 starCell = floor(dir * 165.0);
      float s = hash(starCell);
      float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + s * 62.0);
      float star = step(0.9958, s) * smoothstep(0.06, 0.28, h) * twinkle;
      col += vec3(1.0, 0.95, 0.82) * star * uStars * 1.35;

      // Crisp Diwali crescent moon hanging in the upper-right valley sky
      vec3 moonDir = normalize(vec3(0.28, 0.44, -0.85));
      float mDot = dot(dir, moonDir);
      float moonGlow = pow(max(mDot, 0.0), 42.0) * 0.38;
      float outerDisk = smoothstep(0.9980, 0.9986, mDot);
      vec3 cutDir = normalize(moonDir + vec3(-0.022, 0.014, 0.0));
      float innerCut = smoothstep(0.9980, 0.9987, dot(dir, cutDir));
      float crescent = max(0.0, outerDisk - innerCut * 0.96);
      col += vec3(0.86, 0.91, 1.0) * (moonGlow + crescent * 1.25) * uStars;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

interface SkyPreset {
  top: Color
  mid: Color
  horizon: Color
  sunColor: Color
  sunDir: Vector3
  sunStrength: number
  stars: number
  clouds: number
}

const SKY_PRESETS: Record<WeatherMood, SkyPreset> = {
  morning: {
    top: new Color(royal.skyMorningTop),
    mid: new Color(royal.skyMorningMid),
    horizon: new Color(royal.skyMorningHorizon),
    sunColor: new Color('#fff3c4'),
    sunDir: new Vector3(0.42, 0.44, -0.78),
    sunStrength: 1.0,
    stars: 0,
    clouds: 0.12,
  },
  sunset: {
    top: new Color(royal.skySunsetTop),
    mid: new Color(royal.skySunsetMid),
    horizon: new Color(royal.skySunsetHorizon),
    sunColor: new Color('#ffad60'),
    sunDir: new Vector3(0.55, 0.18, -0.76),
    sunStrength: 1.05,
    stars: 0.18,
    clouds: 0.25,
  },
  monsoon: {
    top: new Color(royal.skyMonsoonTop),
    mid: new Color(royal.skyMonsoonMid),
    horizon: new Color(royal.skyMonsoonHorizon),
    sunColor: new Color('#9bb2c2'),
    sunDir: new Vector3(0.25, 0.58, -0.72),
    sunStrength: 0.16,
    stars: 0,
    clouds: 1.0,
  },
  holi: {
    top: new Color('#3b82f6'),
    mid: new Color('#a5d8ff'),
    horizon: new Color('#fde2e8'),
    sunColor: new Color('#ffe4a1'),
    sunDir: new Vector3(0.38, 0.52, -0.75),
    sunStrength: 1.08,
    stars: 0,
    clouds: 0.18,
  },
  diwali: {
    top: new Color(royal.skyDiwaliTop),
    mid: new Color(royal.skyDiwaliMid),
    horizon: new Color(royal.skyDiwaliHorizon),
    sunColor: new Color('#f9a8d4'),
    sunDir: new Vector3(-0.35, 0.42, -0.82),
    sunStrength: 0.08,
    stars: 1.0,
    clouds: 0.08,
  },
}

export function RoyalSky() {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTop: { value: SKY_PRESETS.morning.top.clone() },
          uMid: { value: SKY_PRESETS.morning.mid.clone() },
          uHorizon: { value: SKY_PRESETS.morning.horizon.clone() },
          uSunColor: { value: SKY_PRESETS.morning.sunColor.clone() },
          uSunDir: { value: SKY_PRESETS.morning.sunDir.clone() },
          uSunStrength: { value: SKY_PRESETS.morning.sunStrength },
          uStars: { value: 0 },
          uClouds: { value: SKY_PRESETS.morning.clouds },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => () => mat.dispose(), [mat])
  const sunDirRef = useRef(SKY_PRESETS.morning.sunDir.clone())
  const tempSkyDir = useMemo(() => new Vector3(), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const k = Math.min(1, dt * 1.9)
    const store = useRoyalStore.getState()
    const preset = SKY_PRESETS[store.weatherMood]

    mat.uniforms.uTop.value.lerp(preset.top, k)
    mat.uniforms.uMid.value.lerp(preset.mid, k)
    mat.uniforms.uHorizon.value.lerp(preset.horizon, k)
    mat.uniforms.uSunColor.value.lerp(preset.sunColor, k)
    if (store.sunHour !== null) {
      const u = (store.sunHour - 6) / 12
      const ang = u * Math.PI
      tempSkyDir.set(Math.cos(ang) * 0.86, Math.max(0.1, Math.sin(ang) * 0.78), -0.45).normalize()
      sunDirRef.current.lerp(tempSkyDir, Math.min(1, dt * 4.5))
    } else {
      sunDirRef.current.lerp(preset.sunDir, k)
    }
    mat.uniforms.uSunDir.value.copy(sunDirRef.current)
    mat.uniforms.uSunStrength.value += (preset.sunStrength - mat.uniforms.uSunStrength.value) * k
    mat.uniforms.uStars.value += (preset.stars - mat.uniforms.uStars.value) * k
    mat.uniforms.uClouds.value += (preset.clouds - mat.uniforms.uClouds.value) * k
    mat.uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[920, 32, 24]} />
    </mesh>
  )
}
