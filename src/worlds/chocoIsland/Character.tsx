import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import type { Group } from 'three'
import { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { getTerrainHeight } from './terrainHeight'
import { getRiverChannelInfo } from './riverPath'
import { getBridgeHeightAt } from './bridgeLayout'
import { characterState, type CharacterSurface } from './characterState'
import { useGameStore } from '../../store/useGameStore'
import { ChocoSprite } from './characters/ChocoSprite'

const MAX_SPEED = 30
const ACCEL = 80
const FRICTION = 66
const TURN_RATE = 2.9
/** How far the feet-origin dips below the water surface while wading — a
 * small dip only; the ChocoSprite floats its own body the rest of the way so
 * crossing the waterline reads as a smooth wade, not a plunge. */
const WADE_DIP = 0.15
/** Terrain this far below zero — well past the beach ramp — means the
 * avatar has walked off the island into open sea, so it swims. */
const OCEAN_FLOOR_Y = -0.35
const OCEAN_SURFACE_Y = -0.5

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Hand-rolled kinematic walking controller — no physics engine, matching
 * the rest of this codebase's own convention (`nightIsland`'s car
 * controller is built the same way). Grounds every frame via
 * terrainHeight.ts's own getTerrainHeight, the same pure function
 * GroundMesh uses to build its geometry, so the character can never
 * visually desync from the ground it's standing on. Publishes speed / swim
 * amount / surface to `characterState`; ChocoSprite reads those to drive
 * its walk and swim animation. */
export function Character() {
  const groupRef = useRef<Group>(null)
  const [, getKeys] = useKeyboardControls<Controls>()

  useFrame((_, delta) => {
    // Dev-only screenshot/QA teleport channel: a `document.title` of
    // `TELEPORT_x_z_yaw` moves the character there. Must clear the title
    // right after consuming it or it re-fires every frame forever.
    if (import.meta.env.DEV) {
      if (document.title.startsWith('TELEPORT_')) {
        const [tx, tz, tyaw] = document.title
          .slice('TELEPORT_'.length)
          .split('_')
          .map(Number)
        if (Number.isFinite(tx) && Number.isFinite(tz)) {
          characterState.position.x = tx
          characterState.position.z = tz
          characterState.speed = 0
          if (Number.isFinite(tyaw)) characterState.yaw = tyaw
        }
        document.title = 'TELEPORTED'
      } else {
        document.title = `POS_${characterState.position.x.toFixed(1)}_${characterState.position.y.toFixed(1)}_${characterState.position.z.toFixed(1)}_yaw${characterState.yaw.toFixed(2)}_${characterState.surface}`
      }
    }

    const dt = Math.min(delta, 0.05)
    const controlsEnabled = useGameStore.getState().controlsEnabled
    const keys = getKeys()

    let throttle = 0
    let turn = 0
    // Movement is always in world space (turn keys rotate yaw, forward/back
    // drive along it) and never reads the camera's current mode — the
    // character can be walked under the chase cam, mid-orbit-drag, or in
    // top-down, identically. Only controlsEnabled (an open content panel,
    // the intro) suspends it.
    if (controlsEnabled) {
      if (keys.forward) throttle += 1
      if (keys.back) throttle -= 1
      throttle = clamp(throttle + touchInput.throttle, -1, 1)

      if (keys.left) turn += 1
      if (keys.right) turn -= 1
      turn = clamp(turn + touchInput.steer, -1, 1)
    }

    characterState.yaw += turn * TURN_RATE * dt

    const targetSpeed = throttle * MAX_SPEED
    const rate = Math.abs(targetSpeed) > Math.abs(characterState.speed) ? ACCEL : FRICTION
    const diff = targetSpeed - characterState.speed
    const maxDelta = rate * dt
    characterState.speed += clamp(diff, -maxDelta, maxDelta)
    if (Math.abs(characterState.speed) < 0.01) characterState.speed = 0

    characterState.position.x += Math.sin(characterState.yaw) * characterState.speed * dt
    characterState.position.z += Math.cos(characterState.yaw) * characterState.speed * dt

    // Grounding, in priority order: a bridge deck if we're on a span (full
    // height), else the chocolate river if we're in its channel and the bed
    // sits below the surface (swim), else open sea if we've walked off the
    // island past the beach (swim), else the terrain itself.
    const { x, z } = characterState.position
    const terrainY = getTerrainHeight(x, z)
    const bridgeY = getBridgeHeightAt(x, z)
    let targetSwim = 0
    let surface: CharacterSurface = 'ground'
    if (bridgeY !== null) {
      characterState.position.y = bridgeY
      surface = 'bridge'
    } else {
      const river = getRiverChannelInfo(x, z)
      if (river.distance < river.halfWidth && terrainY < river.surfaceY - 0.4) {
        characterState.position.y = river.surfaceY - WADE_DIP
        targetSwim = 1
        surface = 'river'
      } else if (terrainY < OCEAN_FLOOR_Y) {
        characterState.position.y = OCEAN_SURFACE_Y - WADE_DIP
        targetSwim = 1
        surface = 'ocean'
      } else {
        characterState.position.y = terrainY
      }
    }
    // ease the swim blend so entering/leaving water isn't a snap
    characterState.swim += (targetSwim - characterState.swim) * Math.min(1, dt * 6)
    characterState.surface = surface

    if (groupRef.current) {
      groupRef.current.position.copy(characterState.position)
      groupRef.current.rotation.y = characterState.yaw
    }
  })

  return (
    <group ref={groupRef}>
      <ChocoSprite />
    </group>
  )
}
