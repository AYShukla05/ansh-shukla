import { useMemo } from 'react'
import { BackSide, BufferAttribute, Color, SphereGeometry, Vector3 } from 'three'
import { candy } from './materials/candyPalette'

const TOP = new Color(candy.skyTop)
const MID = new Color(candy.skyMid)
const HORIZON = new Color(candy.skyHorizon)
const PINK = new Color(candy.skyPink)
const DUSK = new Color(candy.skyDusk)
const GLOW = new Color(candy.sunGold)

// Matches the key light direction in Lighting.tsx so the sky's glow sits
// exactly where the sun is.
const SUN_DIR = new Vector3(185, 205, -55).normalize()

/** A big vertex-coloured gradient dome — a vivid candy-blue that comes right
 * down toward the horizon, with only a thin soft warm haze at the very bottom
 * and a subtle bright sun-spot toward the key light. Bright late-morning
 * storybook daylight. Camera-independent, so it reads identically in every
 * camera mode. */
export function Sky() {
  const geometry = useMemo(() => {
    const geo = new SphereGeometry(1000, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.6)
    const position = geo.attributes.position
    const colors = new Float32Array(position.count * 3)
    const c = new Color()
    const v = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const y = position.getY(i)
      const z = position.getZ(i)
      const t = Math.min(1, Math.max(0, y / 1000))
      // vivid candy-blue that comes right down toward the horizon
      c.copy(HORIZON).lerp(MID, Math.min(1, t * 1.9))
      c.lerp(TOP, Math.min(1, Math.max(0, (t - 0.04) / 0.5)))
      // just a thin warm haze in the very bottom sliver + a hint of candy pink
      c.lerp(DUSK, Math.max(0, 0.16 - t * 3.4))
      c.lerp(PINK, Math.max(0, 0.2 - t) * 0.4)
      // subtle bright sun-spot toward the key light (warm-white, not a sunset)
      v.set(x, y, z).normalize()
      const d = Math.max(0, v.dot(SUN_DIR))
      c.lerp(GLOW, Math.pow(d, 40) * 0.32 + Math.pow(d, 7) * 0.1)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    return geo
  }, [])

  return (
    <mesh geometry={geometry} renderOrder={-10}>
      <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} />
    </mesh>
  )
}
