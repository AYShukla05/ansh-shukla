import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import { Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { Controls } from '../../input/controls'
import {
  BOAT_SPEED,
  GLIDE_BOOST_MULT,
  GLIDE_FALL_SPEED,
  GRAVITY,
  INTERACT_RADIUS,
  JUMP_SPEED,
  SUMMIT_POS,
  TRAVELER_SPEED,
  TURN_SPEED,
  WORLD_PLAY_HALF_X,
  WORLD_PLAY_HALF_Z,
} from './islandConfig'
import { districts, goldenCranes, projectPavilions } from './districtLayout'
import { getWalkSurfaceHeight, isOnWater } from './terrainHeight'
import {
  cancelArrivalIntro,
  shortestAngleDiff,
  travelerState,
} from './travelerState'
import { useGameStore } from '../../store/useGameStore'
import { useOrigamiStore } from './origamiStore'
import { touchInput } from '../../input/touchState'
import { MOOD_PALETTES, orig } from './palette'
import {
  playCraneCollectSound,
  playKotoChime,
  playPaperFoldSound,
  playPaperStepSound,
  updateOrigamiAmbience,
} from './origamiAudio'
import { stopOrigamiTour } from './tour'

const tmpWakePos = new Vector3()

export function OrigamiTraveler() {
  const rootRef = useRef<Group>(null)
  const humanRef = useRef<Group>(null)
  const boatRef = useRef<Group>(null)
  const wingLeftRef = useRef<Group>(null)
  const wingRightRef = useRef<Group>(null)
  const capeRef = useRef<Mesh>(null)
  const lanternBulbRef = useRef<MeshStandardMaterial>(null)
  const wakeRef = useRef<Group>(null)
  const [, getKeys] = useKeyboardControls<Controls>()

  const wakeIndices = useMemo(() => [0, 1, 2], [])
  const prevWaterRef = useRef(false)
  const stepAccumRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const controlsEnabled = useGameStore.getState().controlsEnabled
    const store = useOrigamiStore.getState()

    let throttle = 0
    let steer = 0 // +1 = turn left (CCW), -1 = turn right (CW)
    let driftHeld = false

    if (controlsEnabled) {
      const keys = getKeys()
      if (keys.forward) throttle += 1
      if (keys.back) throttle -= 0.72
      if (keys.left) steer += 1
      if (keys.right) steer -= 1
      driftHeld = Boolean(keys.drift)

      // Merge touch joystick seamlessly (steer is left-positive)
      if (Math.hypot(touchInput.steer, touchInput.throttle) > 0.08) {
        steer += touchInput.steer
        throttle += touchInput.throttle
      }
      if (touchInput.drift) driftHeld = true
    }

    const hasManualInput = Math.abs(throttle) > 0.06 || Math.abs(steer) > 0.06
    if (hasManualInput) {
      cancelArrivalIntro()
      travelerState.targetX = null
      travelerState.targetZ = null
      if (store.tourActive) stopOrigamiTour(true)
    }

    // HEADING-RELATIVE STEERING:
    // A/D rotate the character's facing direction smoothly; W/S walk forward/back along heading!
    if (Math.abs(steer) > 0.04) {
      const turnMult = travelerState.onWater ? 0.92 : 1.0
      travelerState.yaw += Math.max(-1, Math.min(1, steer)) * TURN_SPEED * turnMult * dt
      // Gently relax any temporary mouse free-look offset back behind character shoulder
      travelerState.orbitYawOffset = MathUtils.damp(travelerState.orbitYawOffset, 0, 3.2, dt)
    } else if (Math.abs(throttle) > 0.08) {
      travelerState.orbitYawOffset = MathUtils.damp(travelerState.orbitYawOffset, 0, 2.4, dt)
    }

    const boostMult = store.speedBoostActive ? GLIDE_BOOST_MULT : 1
    const baseSpeed = (travelerState.onWater ? BOAT_SPEED : TRAVELER_SPEED) * boostMult

    let desiredVX = 0
    let desiredVZ = 0

    if (hasManualInput) {
      // Exact forward direction the character is pointing: (sin(yaw), cos(yaw))
      const fwdX = Math.sin(travelerState.yaw)
      const fwdZ = Math.cos(travelerState.yaw)
      const moveAmt = Math.max(-0.75, Math.min(1, throttle))
      desiredVX = fwdX * moveAmt * baseSpeed
      desiredVZ = fwdZ * moveAmt * baseSpeed
    } else if (controlsEnabled && travelerState.targetX !== null && travelerState.targetZ !== null) {
      // Click-to-walk smoothly turns character toward target & walks straight there!
      const dx = travelerState.targetX - travelerState.x
      const dz = travelerState.targetZ - travelerState.z
      const dist = Math.hypot(dx, dz)
      if (dist > 1.0) {
        const targetYaw = Math.atan2(dx, dz)
        travelerState.yaw += shortestAngleDiff(travelerState.yaw, targetYaw) * Math.min(1, dt * 7.5)
        const moveScale = Math.min(1, dist / 3.8)
        desiredVX = (dx / dist) * baseSpeed * moveScale
        desiredVZ = (dz / dist) * baseSpeed * moveScale
        travelerState.orbitYawOffset = MathUtils.damp(travelerState.orbitYawOffset, 0, 1.8, dt)
      } else {
        travelerState.targetX = null
        travelerState.targetZ = null
      }
    }

    travelerState.vx = MathUtils.damp(travelerState.vx, desiredVX, 10, dt)
    travelerState.vz = MathUtils.damp(travelerState.vz, desiredVZ, 10, dt)

    // Keep comfortably inside the canyon archipelago bounds
    travelerState.x = MathUtils.clamp(travelerState.x + travelerState.vx * dt, -WORLD_PLAY_HALF_X, WORLD_PLAY_HALF_X)
    travelerState.z = MathUtils.clamp(travelerState.z + travelerState.vz * dt, -WORLD_PLAY_HALF_Z, WORLD_PLAY_HALF_Z)

    const surfaceY = getWalkSurfaceHeight(travelerState.x, travelerState.z)
    const waterNow = isOnWater(travelerState.x, travelerState.z)

    // Hop / paper-glider physics
    if (controlsEnabled && travelerState.hopRequested && travelerState.grounded) {
      travelerState.vy = JUMP_SPEED
      travelerState.grounded = false
      playPaperFoldSound(1.2)
    }
    travelerState.hopRequested = false

    const glidingNow = !travelerState.grounded && travelerState.vy < 0 && (driftHeld || travelerState.y - surfaceY > 3.2)
    travelerState.glideHeld = glidingNow

    if (!travelerState.grounded) {
      travelerState.vy -= GRAVITY * dt
      if (glidingNow) {
        travelerState.vy = Math.max(travelerState.vy, -GLIDE_FALL_SPEED)
      }
      travelerState.y += travelerState.vy * dt
      if (travelerState.y <= surfaceY) {
        travelerState.y = surfaceY
        travelerState.vy = 0
        travelerState.grounded = true
      }
    } else {
      // Smoothly follow cliff stairs, arched bridges & floating project barges
      travelerState.y = MathUtils.damp(travelerState.y, surfaceY, 16, dt)
    }

    // Smoothly morph between origami traveler <-> paper boat when entering lagoon!
    travelerState.onWater = waterNow && travelerState.grounded
    if (travelerState.onWater !== prevWaterRef.current) {
      prevWaterRef.current = travelerState.onWater
      store.setBoatMode(travelerState.onWater)
      playPaperFoldSound(travelerState.onWater ? 0.85 : 1.15)
    }
    travelerState.boatMorph = MathUtils.damp(travelerState.boatMorph, travelerState.onWater ? 1 : 0, 9, dt)
    travelerState.gliderMorph = MathUtils.damp(travelerState.gliderMorph, glidingNow ? 1 : 0, 10, dt)

    if (store.isGliding !== glidingNow) {
      store.setGliding(glidingNow)
    }

    const spd = Math.hypot(travelerState.vx, travelerState.vz)
    travelerState.speed = spd
    if (spd > 0.35 || Math.abs(steer) > 0.08) {
      travelerState.walkCycle += dt * (travelerState.onWater ? 4 : Math.max(4, spd * 0.72))
      if (spd > 0.35) {
        stepAccumRef.current += dt * spd
        if (stepAccumRef.current > 4.8) {
          stepAccumRef.current = 0
          playPaperStepSound(travelerState.onWater)
        }
      }
    }

    updateOrigamiAmbience(travelerState.onWater, spd)

    // Check Waterfall Bell Summit arrival
    const dSummit = Math.hypot(travelerState.x - SUMMIT_POS[0], travelerState.z - SUMMIT_POS[1])
    if (dSummit < 10.5 && travelerState.y > 18 && !travelerState.summitReachedOnce) {
      travelerState.summitReachedOnce = true
      store.showSummitToast()
      playKotoChime(6, true)
    }

    // Collectible Golden Paper Cranes
    for (const crane of goldenCranes) {
      if (store.collectedCranes.includes(crane.id)) continue
      const dc = Math.hypot(travelerState.x - crane.position[0], travelerState.z - crane.position[2])
      if (dc < 3.6 && Math.abs(travelerState.y + 1.2 - crane.position[1]) < 4.8) {
        if (store.collectCrane(crane.id, goldenCranes.length)) {
          playCraneCollectSound(store.collectedCranes.length, goldenCranes.length)
        }
      }
    }

    // Proximity checks for Districts & dynamic floating Project Barges
    let closestId: string | null = null
    let closestDist = INTERACT_RADIUS
    for (const d of districts) {
      if (d.id === 'project') continue
      const dist = Math.hypot(travelerState.x - d.position[0], travelerState.z - d.position[1])
      if (dist < closestDist) {
        closestDist = dist
        closestId = d.id
      }
    }

    let nearProjIdx: number | null = null
    let nearProjTitle: string | null = null
    let closestProjDist = 11.2
    for (const pav of projectPavilions) {
      const dist = Math.hypot(travelerState.x - pav.position[0], travelerState.z - pav.position[1])
      if (dist < closestProjDist) {
        closestProjDist = dist
        nearProjIdx = pav.index
        nearProjTitle = pav.title
      }
    }
    if (nearProjIdx !== null && closestProjDist < closestDist) {
      closestId = `project::${nearProjTitle}`
      if (store.nearProjectIndex !== nearProjIdx) {
        store.setNearProject(nearProjIdx, nearProjTitle)
      }
    } else if (store.nearProjectIndex !== null) {
      store.setNearProject(null, null)
    }

    // Contact Market hosts the World Compass Portal Gate
    const contactDist = districts.find((d) => d.id === 'contact')
    const nearCompass = contactDist
      ? Math.hypot(travelerState.x - (contactDist.position[0] + 6.8), travelerState.z - (contactDist.position[1] - 1.5)) < 6.0
      : false
    if (store.nearPortal !== nearCompass) {
      store.setNearPortal(nearCompass)
    }

    const gameStore = useGameStore.getState()
    const rawNearId = closestId ? closestId.split('::')[0] : null
    if (gameStore.nearBuildingId !== rawNearId) {
      gameStore.setNearBuilding(rawNearId)
    }

    // Update composite model transforms
    if (rootRef.current) {
      const bob = travelerState.onWater
        ? Math.sin(t * 2.8) * 0.08
        : spd > 0.4 && travelerState.grounded
          ? Math.abs(Math.sin(travelerState.walkCycle)) * 0.2
          : Math.sin(t * 1.9) * 0.03

      rootRef.current.position.set(travelerState.x, travelerState.y + bob, travelerState.z)
      rootRef.current.rotation.y = travelerState.yaw
      rootRef.current.rotation.z = MathUtils.damp(
        rootRef.current.rotation.z,
        travelerState.onWater
          ? Math.sin(t * 2.1) * 0.05
          : -steer * 0.14 + Math.sin(travelerState.walkCycle) * 0.035 * Math.min(1, spd / 6),
        8,
        dt,
      )
      rootRef.current.rotation.x = MathUtils.damp(
        rootRef.current.rotation.x,
        glidingNow ? 0.26 : Math.min(0.12, throttle * 0.08),
        8,
        dt,
      )
    }

    const bm = travelerState.boatMorph
    if (humanRef.current) {
      const hs = Math.max(0.001, 1 - bm)
      humanRef.current.scale.set(hs, Math.max(0.001, 1 - bm * 0.72), hs)
      humanRef.current.visible = hs > 0.04
    }
    if (boatRef.current) {
      const bs = Math.max(0.001, bm)
      boatRef.current.scale.set(bs, Math.max(0.001, bm), bs)
      boatRef.current.visible = bs > 0.04
    }

    const gm = travelerState.gliderMorph
    if (wingLeftRef.current && wingRightRef.current) {
      const flap = glidingNow ? Math.sin(t * 7.2) * 0.16 : 0
      wingLeftRef.current.scale.setScalar(Math.max(0.001, gm))
      wingRightRef.current.scale.setScalar(Math.max(0.001, gm))
      wingLeftRef.current.rotation.z = 0.18 + flap
      wingRightRef.current.rotation.z = -0.18 - flap
      wingLeftRef.current.visible = gm > 0.05
      wingRightRef.current.visible = gm > 0.05
    }

    if (capeRef.current) {
      capeRef.current.rotation.x = 0.22 + Math.min(0.65, spd * 0.036) + Math.sin(t * 5.2) * 0.07
    }

    if (lanternBulbRef.current) {
      const glowTarget = Math.max(0.9, MOOD_PALETTES[store.mood].lanternGlow * 0.85)
      lanternBulbRef.current.emissiveIntensity = MathUtils.damp(
        lanternBulbRef.current.emissiveIntensity,
        glowTarget,
        5,
        dt,
      )
    }

    if (wakeRef.current) {
      wakeRef.current.visible = bm > 0.3 && spd > 0.5
      if (wakeRef.current.visible) {
        wakeRef.current.children.forEach((w, idx) => {
          const cycle = (t * 1.9 + idx * 0.33) % 1
          tmpWakePos.set(0, 0.08, -1.4 - cycle * 2.8)
          w.position.copy(tmpWakePos)
          const sc = (0.45 + cycle * 1.4) * (1 - cycle * 0.45)
          w.scale.set(sc, 0.08, sc * 0.55)
          w.rotation.y = Math.PI
        })
      }
    }
  })

  return (
    <group ref={rootRef}>
      {/* Composite Articulated Origami Traveler with Hand-Held Lantern Staff */}
      <group ref={humanRef}>
        {/* Deep indigo hakama skirt base (pivot flush at ground!) */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.78, 1.12, 6]} />
          <meshStandardMaterial color={orig.indigoDeep} roughness={0.78} flatShading />
        </mesh>
        {/* Warm ivory pleated haori cloak */}
        <mesh position={[0, 1.24, 0]} castShadow>
          <coneGeometry args={[0.66, 1.32, 6]} />
          <meshStandardMaterial color={orig.washiIvory} roughness={0.74} flatShading />
        </mesh>
        {/* Vermilion obi sash */}
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.52, 0.55, 0.24, 6]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.58} flatShading />
        </mesh>
        {/* Dark cedar folded scroll backpack */}
        <mesh position={[0, 1.38, -0.52]} rotation={[0.1, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.92, 6]} />
          <meshStandardMaterial color={orig.cedar} roughness={0.75} flatShading />
        </mesh>
        {/* Head */}
        <mesh position={[0, 2.02, 0]} castShadow>
          <octahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial color="#f0dcc2" roughness={0.78} flatShading />
        </mesh>
        {/* Wide ribbed woven bamboo kasa hat with dark rim & gold finial */}
        <mesh position={[0, 2.38, 0]} castShadow>
          <coneGeometry args={[1.05, 0.56, 8]} />
          <meshStandardMaterial color={orig.hinoki} roughness={0.72} flatShading />
        </mesh>
        <mesh position={[0, 2.16, 0]} castShadow>
          <cylinderGeometry args={[1.08, 1.08, 0.06, 8]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.68} flatShading />
        </mesh>
        <mesh position={[0, 2.68, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color={orig.goldBright} metalness={0.75} roughness={0.28} flatShading />
        </mesh>
        {/* Glowing traveling chochin lantern staff in right hand */}
        <group position={[0.72, 1.15, 0.45]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 2.1, 5]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.76} flatShading />
          </mesh>
          <mesh position={[0, 1.38, 0.35]}>
            <boxGeometry args={[0.04, 0.04, 0.72]} />
            <meshStandardMaterial color={orig.yakisugi} roughness={0.76} flatShading />
          </mesh>
          <mesh position={[0, 1.02, 0.65]}>
            <cylinderGeometry args={[0.18, 0.16, 0.38, 6]} />
            <meshStandardMaterial
              ref={lanternBulbRef}
              color="#ffe6a8"
              emissive="#ff9f3c"
              emissiveIntensity={1.6}
              roughness={0.35}
            />
          </mesh>
        </group>
        {/* Fluttering crimson scarf */}
        <mesh ref={capeRef} position={[0, 1.56, -0.44]} castShadow>
          <boxGeometry args={[0.38, 0.96, 0.06]} />
          <meshStandardMaterial color={orig.vermilionBright} roughness={0.66} flatShading />
        </mesh>
        {/* Deployable crane glider wings */}
        <group ref={wingLeftRef} position={[-0.65, 1.68, -0.1]} visible={false}>
          <mesh position={[-1.4, 0, -0.1]} rotation={[0, 0, Math.PI / 2]} scale={[0.18, 2.8, 1.4]} castShadow>
            <coneGeometry args={[0.68, 1.0, 3]} />
            <meshStandardMaterial color={orig.washiIvory} roughness={0.66} flatShading />
          </mesh>
          <mesh position={[-0.95, 0.04, 0.32]} scale={[1.8, 0.08, 0.18]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={orig.vermilion} roughness={0.58} />
          </mesh>
        </group>
        <group ref={wingRightRef} position={[0.65, 1.68, -0.1]} visible={false}>
          <mesh position={[1.4, 0, -0.1]} rotation={[0, 0, -Math.PI / 2]} scale={[0.18, 2.8, 1.4]} castShadow>
            <coneGeometry args={[0.68, 1.0, 3]} />
            <meshStandardMaterial color={orig.washiIvory} roughness={0.66} flatShading />
          </mesh>
          <mesh position={[0.95, 0.04, 0.32]} scale={[1.8, 0.08, 0.18]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={orig.vermilion} roughness={0.58} />
          </mesh>
        </group>
      </group>

      {/* Composite Lacquered Paper Sampan Boat (morphs smoothly over lagoon water!) */}
      <group ref={boatRef} visible={false}>
        <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 1.9, 0.56]} castShadow>
          <octahedronGeometry args={[1.08, 0]} />
          <meshStandardMaterial color={orig.yakisugi} roughness={0.64} flatShading />
        </mesh>
        <mesh position={[0, 0.48, 0]} scale={[0.92, 0.16, 1.68]}>
          <boxGeometry args={[1.15, 1, 1]} />
          <meshStandardMaterial color={orig.vermilion} roughness={0.56} flatShading />
        </mesh>
        {/* Crisp pleated ivory paper sail */}
        <mesh position={[0, 1.25, -0.15]} rotation={[0, Math.PI / 4, 0]} scale={[0.75, 1.55, 0.75]} castShadow>
          <coneGeometry args={[0.72, 1.0, 4]} />
          <meshStandardMaterial color={orig.washiIvory} roughness={0.7} flatShading />
        </mesh>
        {/* Glowing gold bow lantern */}
        <mesh position={[0, 0.85, 1.56]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color={orig.goldBright}
            emissive="#ff9f3c"
            emissiveIntensity={2.1}
            roughness={0.3}
            flatShading
          />
        </mesh>
      </group>

      {/* Trailing folded wake chevrons */}
      <group ref={wakeRef} visible={false}>
        {wakeIndices.map((idx) => (
          <mesh key={idx} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.58, 0.78, 3]} />
            <meshStandardMaterial color="#f4e6c8" roughness={0.58} transparent opacity={0.65} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  )
}
