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
import { cameraModeState } from './cameraMode'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore } from './chocoStore'
import { raftState } from './raftState'
import { BOUNCE_PADS, SUGAR_STARS, triggerBouncePad } from './sugarPropsLayout'
import { playAllStarsFanfare, playBounceSound, playChocoStepSound, playStarCollectSound } from './chocoAudio'
import { ChocoSprite } from './characters/ChocoSprite'

const MAX_SPEED = 30
const BOOSTED_MAX_SPEED = 36
const ACCEL = 80
const FRICTION = 66
const TURN_RATE = 2.9
const GRAVITY = 48
const BOUNCE_IMPULSE = 24
const WADE_DIP = 0.15
const OCEAN_FLOOR_Y = -0.35
const OCEAN_SURFACE_Y = -0.5

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Hand-rolled kinematic walking & bounce controller where forward always moves
 *  in the direction the mascot is pointing across every camera view. */
export function Character() {
  const groupRef = useRef<Group>(null)
  const spriteGroupRef = useRef<Group>(null)
  const [, getKeys] = useKeyboardControls<Controls>()

  useFrame((_, delta) => {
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
    const mode = cameraModeState.mode
    const choco = useChocoStore.getState()

    if (choco.ridingRaft) {
      characterState.position.set(
        raftState.position.x,
        raftState.position.y + 0.56,
        raftState.position.z,
      )
      if (mode !== 'firstperson') {
        characterState.yaw = raftState.yaw
      }
      characterState.speed = 0
      characterState.velocityY = 0
      characterState.airHeight = 0
      characterState.swim = 0
      characterState.surface = 'bridge'

      const { x, z } = characterState.position
      for (const star of SUGAR_STARS) {
        if (
          !choco.collectedStars.includes(star.id) &&
          Math.hypot(x - star.x, z - star.z) < 5.2 &&
          Math.abs(characterState.position.y + 1.4 - star.y) < 5.0
        ) {
          const prevCount = choco.collectedStars.length
          choco.collectStar(star.id)
          if (prevCount + 1 >= choco.totalStars) playAllStarsFanfare()
          else playStarCollectSound(prevCount)
        }
      }

      if (groupRef.current) {
        groupRef.current.position.copy(characterState.position)
        groupRef.current.rotation.y = characterState.yaw
      }
      if (spriteGroupRef.current) {
        spriteGroupRef.current.visible = mode !== 'firstperson'
      }
      return
    }

    let throttle = 0
    let turn = 0
    if (controlsEnabled) {
      if (keys.forward) throttle += 1
      if (keys.back) throttle -= 1
      throttle = clamp(throttle + touchInput.throttle, -1, 1)

      if (keys.left) turn += 1
      if (keys.right) turn -= 1
      turn = clamp(turn + touchInput.steer, -1, 1)
    }

    // Forward/back ALWAYS follows the direction the mascot is pointing, while
    // left/right rotates the mascot smoothly in every camera view.
    characterState.yaw += turn * TURN_RATE * dt
    if (mode === 'firstperson') {
      cameraModeState.orbitYaw += turn * TURN_RATE * dt
    }

    const activeMaxSpeed = choco.sugarRushUnlocked ? BOOSTED_MAX_SPEED : MAX_SPEED
    const targetSpeed = throttle * activeMaxSpeed

    const rate = Math.abs(targetSpeed) > Math.abs(characterState.speed) ? ACCEL : FRICTION
    const diff = targetSpeed - characterState.speed
    const maxDelta = rate * dt
    characterState.speed += clamp(diff, -maxDelta, maxDelta)
    if (Math.abs(characterState.speed) < 0.01) characterState.speed = 0

    characterState.position.x += Math.sin(characterState.yaw) * characterState.speed * dt
    characterState.position.z += Math.cos(characterState.yaw) * characterState.speed * dt

    const { x, z } = characterState.position
    const terrainY = getTerrainHeight(x, z)
    const bridgeY = getBridgeHeightAt(x, z)
    let targetSwim = 0
    let surface: CharacterSurface = 'ground'
    let baseGroundY = terrainY

    if (bridgeY !== null) {
      baseGroundY = bridgeY
      surface = 'bridge'
    } else {
      const river = getRiverChannelInfo(x, z)
      if (river.distance < river.halfWidth && terrainY < river.surfaceY - 0.4) {
        baseGroundY = river.surfaceY - WADE_DIP
        targetSwim = 1
        surface = 'river'
      } else if (terrainY < OCEAN_FLOOR_Y) {
        baseGroundY = OCEAN_SURFACE_Y - WADE_DIP
        targetSwim = 1
        surface = 'ocean'
      }
    }

    // Marshmallow bounce pads + gravity arc
    if (characterState.airHeight > 0 || characterState.velocityY > 0) {
      characterState.velocityY -= GRAVITY * dt
      characterState.airHeight += characterState.velocityY * dt
      if (characterState.airHeight <= 0) {
        characterState.airHeight = 0
        characterState.velocityY = 0
      }
    }

    for (const pad of BOUNCE_PADS) {
      if (
        Math.hypot(x - pad.x, z - pad.z) < pad.radius &&
        characterState.airHeight < 1.2 &&
        characterState.velocityY <= 2
      ) {
        characterState.velocityY = BOUNCE_IMPULSE
        characterState.airHeight = Math.max(characterState.airHeight, 0.25)
        triggerBouncePad(pad.id)
        playBounceSound()
        break
      }
    }

    characterState.position.y = baseGroundY + characterState.airHeight
    characterState.swim += (targetSwim - characterState.swim) * Math.min(1, dt * 6)
    characterState.surface = surface

    // Surface-aware footsteps & splashes when grounded
    if (characterState.airHeight < 0.08 && Math.abs(characterState.speed) > 1.2) {
      playChocoStepSound(surface, Math.abs(characterState.speed) / activeMaxSpeed)
    }

    // Sugar Star collection check
    for (const star of SUGAR_STARS) {
      if (
        !choco.collectedStars.includes(star.id) &&
        Math.hypot(x - star.x, z - star.z) < 3.6 &&
        Math.abs(characterState.position.y + 1.4 - star.y) < 3.8
      ) {
        const prevCount = choco.collectedStars.length
        choco.collectStar(star.id)
        if (prevCount + 1 >= choco.totalStars) playAllStarsFanfare()
        else playStarCollectSound(prevCount)
      }
    }

    if (groupRef.current) {
      groupRef.current.position.copy(characterState.position)
      groupRef.current.rotation.y = characterState.yaw
    }
    if (spriteGroupRef.current) {
      spriteGroupRef.current.visible = mode !== 'firstperson'
    }
  })

  return (
    <group ref={groupRef}>
      <group ref={spriteGroupRef}>
        <ChocoSprite />
      </group>
    </group>
  )
}
