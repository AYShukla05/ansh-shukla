import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'
import { characterState } from '../characterState'
import { candy, candyShellMaterialProps, cookieMaterialProps, waffleMaterialProps } from '../materials/candyPalette'

// The Choco Sprite — Bonbon Isle's own native creature: a soft vanilla
// puff dipped in warm cocoa around the lower hem so it pops sharply
// against pastel meadows, with stubby animated mitt hands, a crispy
// wafer-cookie backpack with pink ribbon bow for the rear chase view,
// huge expressive eyes, frosting ears, and a cherry on top.

const BODY = candy.cream
const FROSTING = candy.marshmallow

const REF_SPEED = 30
const BOUNCE_STRIDE = 1.35 // ground distance per hop
const BOUNCE_HEIGHT = 0.36
const SQUASH = 0.26
const STRETCH = 0.12
const IDLE_WOBBLE = 0.045
const IDLE_BREATH = 0.022
const BLINK_PERIOD = 3.1
const BLINK_DURATION = 0.12

const SWIM_TILT = 0.5
const SWIM_SINK = 0.28
const SWIM_BOB_SPEED = 2.4
const SWIM_BOB = 0.07
const SWIM_PADDLE = 3.2

function Eye({ x }: { x: number }) {
  return (
    <group position={[x, 1.14, 0.66]} rotation={[0, x > 0 ? -0.16 : 0.16, 0]} scale={[0.72, 1, 0.5]}>
      {/* big tall dark iris */}
      <mesh castShadow>
        <sphereGeometry args={[0.25, 24, 22]} />
        <meshStandardMaterial color={candy.licorice} roughness={0.26} />
      </mesh>
      {/* bright blue lower half */}
      <mesh position={[0, -0.11, 0.06]} scale={[0.9, 0.55, 1]}>
        <sphereGeometry args={[0.23, 20, 18]} />
        <meshStandardMaterial color={candy.candyBlue} roughness={0.3} emissive={candy.skyTop} emissiveIntensity={0.3} />
      </mesh>
      {/* glints */}
      <mesh position={[-0.06, 0.11, 0.16]}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color={candy.cream} emissive={candy.cream} emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[0.07, -0.06, 0.16]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial color={candy.cream} emissive={candy.cream} emissiveIntensity={0.5} />
      </mesh>
    </group>
  )
}

/** A whipped-cream "frosting ear" — a soft swirl of three shrinking blobs
 *  leaning up and out. Its own group so it can jiggle. */
function FrostingEar({ side, refFn }: { side: 1 | -1; refFn: (g: Group | null) => void }) {
  return (
    <group ref={refFn} position={[side * 0.36, 1.46, -0.02]} rotation={[0, 0, side * -0.55]}>
      {/* a soft whipped swirl — a tapered stack curling up and out */}
      <mesh castShadow position={[0, 0.08, 0]} scale={[1, 1.15, 1]}>
        <sphereGeometry args={[0.2, 18, 14]} />
        <meshStandardMaterial color={FROSTING} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[side * 0.06, 0.32, 0]} scale={[1, 1.1, 1]}>
        <sphereGeometry args={[0.135, 16, 12]} />
        <meshStandardMaterial color={FROSTING} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[side * 0.13, 0.5, 0.01]}>
        <sphereGeometry args={[0.078, 14, 12]} />
        <meshStandardMaterial color={FROSTING} roughness={0.92} />
      </mesh>
      <mesh castShadow position={[side * 0.17, 0.62, 0.02]}>
        <sphereGeometry args={[0.04, 12, 10]} />
        <meshStandardMaterial color={FROSTING} roughness={0.92} />
      </mesh>
    </group>
  )
}

export function ChocoSprite() {
  const root = useRef<Group>(null) // squash / stretch / hop / wobble
  const earRefs = useRef<(Group | null)[]>([])
  const cherryRef = useRef<Group>(null)
  const armRefs = useRef<(Group | null)[]>([])
  const footRefs = useRef<(Group | null)[]>([])
  const eyeRefs = useRef<(Group | null)[]>([])
  const packRef = useRef<Group>(null)
  const hop = useRef(0)
  const bodyVel = useRef(0)

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 1 / 30)
    const t = clock.elapsedTime
    const speedAbs = Math.abs(characterState.speed)
    const swim = characterState.swim
    const moveF = MathUtils.clamp(speedAbs / REF_SPEED, 0, 1) * (1 - swim)

    hop.current += (speedAbs * dt) / BOUNCE_STRIDE
    const hp = hop.current * Math.PI * 2
    const rise = Math.abs(Math.sin(hp)) // 0 at landing, 1 at apex
    const land = 1 - rise // 1 at landing

    const g = root.current
    if (g) {
      const prevY = g.position.y
      const hopY = rise * BOUNCE_HEIGHT * moveF
      g.position.y = hopY - swim * SWIM_SINK + (swim > 0.02 ? Math.sin(t * SWIM_BOB_SPEED) * SWIM_BOB * swim : 0)
      bodyVel.current = (g.position.y - prevY) / dt

      // squash on landing, stretch at apex — eased out when idle
      const sq = land * SQUASH * moveF
      const st = rise * STRETCH * moveF
      const breath = moveF < 0.05 && swim < 0.05 ? Math.sin(t * 2.5) * IDLE_BREATH : 0
      g.scale.set(1 + sq * 0.7 + breath, 1 - sq + st + breath, 1 + sq * 0.7 + breath)

      // idle wobble + swim forward-tilt + a little travel-lean
      g.rotation.z =
        (moveF < 0.05 && swim < 0.05 ? Math.sin(t * 2) * IDLE_WOBBLE : 0) +
        Math.sin(t * SWIM_PADDLE) * 0.14 * swim
      g.rotation.x = swim * SWIM_TILT + Math.sin(hp) * 0.05 * moveF
    }

    // ears + cherry + wafer backpack: secondary jiggle lagging vertical velocity
    const jig = MathUtils.clamp(-bodyVel.current * 0.12, -0.5, 0.5)
    const idleSway = Math.sin(t * 1.6) * 0.06
    earRefs.current.forEach((e, i) => {
      if (e) e.rotation.x = jig + idleSway * (i ? -1 : 1)
    })
    if (cherryRef.current) {
      cherryRef.current.rotation.x = jig * 1.3
      cherryRef.current.rotation.z = Math.sin(t * 2.2) * 0.12
    }
    if (packRef.current) {
      packRef.current.rotation.x = jig * 0.35
    }

    // stubby mitt arms: alternate gentle swing on hops + breaststroke paddle in water
    armRefs.current.forEach((a, i) => {
      if (!a) return
      const s = i === 0 ? -1 : 1
      const hopWave = Math.sin(hp + i * Math.PI) * 0.42 * moveF
      const idleWave = Math.sin(t * 2.4 + i * 0.8) * 0.08 * (1 - moveF) * (1 - swim)
      const breaststroke = Math.sin(t * SWIM_PADDLE) * 0.85 * swim
      a.rotation.x = hopWave + breaststroke
      a.rotation.z = s * (-0.36 + rise * 0.25 * moveF + idleWave + Math.cos(t * SWIM_PADDLE) * 0.45 * swim)
    })

    // feet tuck up at the apex of a hop; paddle-kick while swimming
    footRefs.current.forEach((f, i) => {
      if (!f) return
      const kick = Math.sin(t * SWIM_PADDLE * 1.6 + i * Math.PI) * 0.5 * swim
      f.position.y = rise * 0.14 * moveF
      f.rotation.x = -rise * 0.5 * moveF + kick
    })

    // blink
    const bp = (t + 0.6) % BLINK_PERIOD
    const blink = bp < BLINK_DURATION ? Math.sin((bp / BLINK_DURATION) * Math.PI) : 0
    eyeRefs.current.forEach((e) => {
      if (e) e.scale.y = 1 - blink * 0.9
    })
  })

  return (
    <group ref={root}>
      {/* ---- soft puff body + warm chocolate-dipped base & strawberry collar ---- */}
      <mesh castShadow receiveShadow position={[0, 0.92, 0]} scale={[1, 1.06, 0.96]}>
        <sphereGeometry args={[0.82, 36, 30]} />
        <meshStandardMaterial color={BODY} roughness={0.86} />
      </mesh>
      {/* chocolate-dipped lower hem so the mascot stands out against pale meadows */}
      <mesh castShadow receiveShadow position={[0, 0.54, 0]} scale={[1.02, 0.66, 0.98]}>
        <sphereGeometry args={[0.8, 32, 22, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62]} />
        <meshStandardMaterial color={candy.chocolateMilk} roughness={0.42} />
      </mesh>
      {/* strawberry ribbon sash separating cream puff and cocoa base */}
      <mesh castShadow position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.02, 0.98, 1]}>
        <torusGeometry args={[0.76, 0.065, 10, 32]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.strawberryDeep)} />
      </mesh>
      {/* faint strawberry tummy tint, low on the body */}
      <mesh position={[0, 0.44, 0.66]} scale={[1.15, 0.9, 0.28]}>
        <sphereGeometry args={[0.3, 20, 16]} />
        <meshStandardMaterial color={candy.strawberry} roughness={0.65} transparent opacity={0.32} />
      </mesh>

      {/* ---- stubby animated mitt arms ---- */}
      {[-1, 1].map((s, i) => (
        <group
          key={`arm-${s}`}
          ref={(el) => {
            armRefs.current[i] = el
          }}
          position={[s * 0.78, 0.88, 0.08]}
          rotation={[0, 0, s * -0.36]}
        >
          <mesh castShadow position={[s * 0.14, -0.06, 0.06]} scale={[1.15, 0.9, 0.95]}>
            <sphereGeometry args={[0.17, 16, 14]} />
            <meshStandardMaterial color={candy.cream} roughness={0.8} />
          </mesh>
          <mesh castShadow position={[s * 0.24, -0.1, 0.08]} scale={[0.95, 0.85, 0.9]}>
            <sphereGeometry args={[0.13, 14, 12]} />
            <meshStandardMaterial color={candy.strawberry} roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* ---- wafer-cookie backpack with pink ribbon bow (3rd-person rear view charm) ---- */}
      <group ref={packRef} position={[0, 0.86, -0.78]}>
        {/* chocolate-coated wafer pack */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.66, 0.3]} />
          <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
        </mesh>
        <mesh castShadow position={[0, 0.26, -0.02]}>
          <boxGeometry args={[0.68, 0.2, 0.34]} />
          <meshStandardMaterial {...cookieMaterialProps(candy.chocolateMilk)} />
        </mesh>
        {/* candy-pink bow & gold buckle */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.13, 0.2, -0.18]} rotation={[0, 0, s * 0.35]} scale={[1.2, 0.75, 0.6]} castShadow>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
          </mesh>
        ))}
        <mesh position={[0, 0.2, -0.2]} castShadow>
          <sphereGeometry args={[0.075, 12, 10]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
        </mesh>
      </group>

      {/* ---- tiny feet ---- */}
      {[-1, 1].map((s, i) => (
        <group
          key={s}
          ref={(el) => {
            footRefs.current[i] = el
          }}
          position={[s * 0.34, 0.13, 0.14]}
        >
          <mesh castShadow rotation={[0, s * 0.25, 0]} scale={[1, 0.5, 1.35]}>
            <sphereGeometry args={[0.22, 18, 14]} />
            <meshStandardMaterial color={candy.strawberryDeep} roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* ---- face ---- */}
      <group
        ref={(el) => {
          eyeRefs.current[0] = el
        }}
      >
        <Eye x={-0.24} />
      </group>
      <group
        ref={(el) => {
          eyeRefs.current[1] = el
        }}
      >
        <Eye x={0.24} />
      </group>
      {/* small happy mouth */}
      <mesh position={[0, 0.86, 0.8]} rotation={[0.12, 0, Math.PI]}>
        <torusGeometry args={[0.075, 0.02, 10, 18, Math.PI * 0.95]} />
        <meshStandardMaterial color={candy.chocolateMilk} roughness={0.5} />
      </mesh>
      {/* small soft blush */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.5, 0.96, 0.56]} scale={[1.25, 0.7, 0.3]}>
          <sphereGeometry args={[0.075, 14, 12]} />
          <meshStandardMaterial color={candy.candyPink} roughness={0.55} transparent opacity={0.58} />
        </mesh>
      ))}

      {/* ---- frosting ears ---- */}
      <FrostingEar side={-1} refFn={(g) => (earRefs.current[0] = g)} />
      <FrostingEar side={1} refFn={(g) => (earRefs.current[1] = g)} />

      {/* ---- the cherry ---- */}
      <group ref={cherryRef} position={[0.05, 1.62, 0.02]}>
        <mesh castShadow position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.135, 20, 16]} />
          <meshStandardMaterial {...candyShellMaterialProps(candy.candyRed)} />
        </mesh>
        <mesh position={[-0.02, 0.19, -0.02]} rotation={[0.3, 0, 0.35]}>
          <cylinderGeometry args={[0.016, 0.02, 0.24, 8]} />
          <meshStandardMaterial color={candy.cocoa} roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0.08, 0.3, -0.03]} rotation={[0.4, 0.3, 0.6]} scale={[1, 0.4, 0.7]}>
          <sphereGeometry args={[0.07, 12, 10]} />
          <meshStandardMaterial color={candy.candyGreen} roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}

