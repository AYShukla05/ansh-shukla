import { Vector3 } from 'three'
import { getRiverPointAt, getRiverWidthAt } from './riverPath'
import { characterState } from './characterState'
import { getTerrainHeight } from './terrainHeight'
import { useChocoStore } from './chocoStore'
import { playRaftBoardSound } from './chocoAudio'

export const RAFT_MIN_T = 0.245
export const RAFT_MAX_T = 0.78
export const RAFT_DEFAULT_T = 0.285

const initialPos = getRiverPointAt(RAFT_DEFAULT_T)

export const raftState = {
  t: RAFT_DEFAULT_T,
  dir: 1 as 1 | -1,
  position: new Vector3(initialPos.x, initialPos.y + 0.25, initialPos.z),
  yaw: 0,
  steerTrim: 0,
  paddleSpeed: 0.4,
}

export function resetRaftState(): void {
  const p = getRiverPointAt(RAFT_DEFAULT_T)
  raftState.t = RAFT_DEFAULT_T
  raftState.dir = 1
  raftState.position.set(p.x, p.y + 0.25, p.z)
  raftState.yaw = 0
  raftState.steerTrim = 0
  raftState.paddleSpeed = 0.4
}

/** Toggle aboard / step off onto the nearest sunny riverbank safely. */
export function toggleRaftBoarding(): void {
  const choco = useChocoStore.getState()
  if (choco.ridingRaft) {
    // Disembark onto the safer / higher side of the riverbank
    const here = getRiverPointAt(raftState.t)
    const ahead = getRiverPointAt(Math.min(1, raftState.t + 0.008))
    const dx = ahead.x - here.x
    const dz = ahead.z - here.z
    const len = Math.hypot(dx, dz) || 1
    const nx = -dz / len
    const nz = dx / len
    const bankDist = getRiverWidthAt(raftState.t) * 0.5 + 4.5

    const leftX = here.x + nx * bankDist
    const leftZ = here.z + nz * bankDist
    const rightX = here.x - nx * bankDist
    const rightZ = here.z - nz * bankDist

    const leftH = getTerrainHeight(leftX, leftZ)
    const rightH = getTerrainHeight(rightX, rightZ)
    const useLeft = leftH >= rightH

    characterState.position.x = useLeft ? leftX : rightX
    characterState.position.z = useLeft ? leftZ : rightZ
    characterState.position.y = (useLeft ? leftH : rightH) + 0.4
    characterState.velocityY = 12
    characterState.airHeight = 0.4
    characterState.speed = 0
    characterState.swim = 0
    characterState.surface = 'ground'

    choco.setRidingRaft(false)
    playRaftBoardSound(false)
    return
  }

  if (choco.nearRaft) {
    characterState.velocityY = 0
    characterState.airHeight = 0
    characterState.speed = 0
    characterState.swim = 0
    choco.setRidingRaft(true)
    playRaftBoardSound(true)
  }
}
