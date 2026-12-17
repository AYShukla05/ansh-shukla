import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'three'
import { createSoftGlowTexture } from './proceduralTextures'
import { useIceShowcaseStore } from './iceShowcaseState'

const FLAKE_COUNT = 550
const AREA = 360
const HEIGHT = 95

export function Snowfall() {
  const pointsRef = useRef<Points>(null)
  const geoRef = useRef<BufferGeometry>(null)
  const speedsRef = useRef<Float32Array>(new Float32Array(FLAKE_COUNT))
  const phasesRef = useRef<Float32Array>(new Float32Array(FLAKE_COUNT))

  useEffect(() => {
    const positions = new Float32Array(FLAKE_COUNT * 3)
    const spd = speedsRef.current
    const ph = phasesRef.current
    for (let i = 0; i < FLAKE_COUNT; i++) {
      const h1 = ((Math.sin(i * 19.3) * 43758.5) % 1 + 1) % 1
      const h2 = ((Math.sin(i * 47.7 + 1.9) * 29183.7) % 1 + 1) % 1
      const h3 = ((Math.sin(i * 83.1 + 3.4) * 19283.3) % 1 + 1) % 1
      positions[i * 3] = (h1 - 0.5) * AREA
      positions[i * 3 + 1] = h2 * HEIGHT
      positions[i * 3 + 2] = (h3 - 0.5) * AREA
      spd[i] = 3.2 + (i % 7) * 0.65
      ph[i] = i * 0.43
    }
    if (geoRef.current) {
      geoRef.current.setAttribute('position', new BufferAttribute(positions, 3))
    }
  }, [])

  const material = useMemo(() => {
    const tex = createSoftGlowTexture(64)
    return new PointsMaterial({
      map: tex,
      color: '#e0f2fe',
      size: 1.4,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
    })
  }, [])

  useEffect(() => () => material.dispose(), [material])

  useFrame(({ clock }, rawDelta) => {
    const geo = geoRef.current
    if (!pointsRef.current || !geo) return
    const pos = geo.attributes.position as BufferAttribute | undefined
    if (!pos) return
    const dt = Math.min(rawDelta, 0.05)
    const t = clock.elapsedTime
    const speeds = speedsRef.current
    const phases = phasesRef.current
    const windKmh = useIceShowcaseStore.getState().liveWeather?.windKmh ?? 16
    const windDrift = Math.min(3.2, Math.max(0.4, windKmh * 0.055))
    for (let i = 0; i < FLAKE_COUNT; i++) {
      let y = pos.getY(i) - speeds[i] * dt
      if (y < 0) y += HEIGHT
      const x = pos.getX(i) + (Math.sin(t * 0.7 + phases[i]) * 0.6 + windDrift) * dt
      const z = pos.getZ(i) + Math.cos(t * 0.55 + phases[i]) * (0.5 + windDrift * 0.35) * dt
      pos.setXYZ(i, x > AREA * 0.5 ? x - AREA : x, y, z)
    }
    pos.needsUpdate = true
  })

  return (
    <points ref={pointsRef} material={material} frustumCulled={false}>
      <bufferGeometry ref={geoRef} />
    </points>
  )
}
