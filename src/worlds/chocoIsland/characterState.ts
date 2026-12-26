import { Vector3 } from 'three'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'

// A module-level singleton (not React state) so CameraRig can read it every
// frame without a re-render — the same pattern nightIsland's carState.ts
// uses for its own vehicle.
export type CharacterSurface = 'ground' | 'bridge' | 'river' | 'ocean'

export const characterState = {
  position: new Vector3(SPAWN_POINT[0], 0, SPAWN_POINT[1]),
  yaw: SPAWN_YAW,
  speed: 0,
  /** Vertical hop/bounce-pad velocity and height offset above ground. */
  velocityY: 0,
  airHeight: 0,
  /** 0 = walking on solid ground, 1 = fully wading/swimming. Eased by
   *  Character.tsx; read by ChocoSprite.tsx to blend the bounce/swim. */
  swim: 0,
  /** What the avatar is currently standing on / in. */
  surface: 'ground' as CharacterSurface,
  /** True while actively pressing backward in camera-relative chase mode so
   *  the chase camera holds its yaw steady instead of spinning the player in circles. */
  backingUp: false,
  /** True while holding diagonal/lateral/reverse input so chaseYaw stays rock-steady. */
  lockChaseYaw: false,
  /** Reference yaw locked when manual movement starts for razor-straight diagonal travel. */
  moveRefYaw: SPAWN_YAW,
}

export function resetCharacterSpawn(): void {
  characterState.position.set(SPAWN_POINT[0], 0, SPAWN_POINT[1])
  characterState.yaw = SPAWN_YAW
  characterState.speed = 0
  characterState.velocityY = 0
  characterState.airHeight = 0
  characterState.swim = 0
  characterState.surface = 'ground'
  characterState.backingUp = false
  characterState.lockChaseYaw = false
  characterState.moveRefYaw = SPAWN_YAW
}
