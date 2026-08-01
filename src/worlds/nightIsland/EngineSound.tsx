import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { carState } from './carState'
import { MAX_SPEED } from './Car'
import { updateEngineSound } from '../../audio/audioEngine'

/** Ties the synthesized engine hum's pitch/volume to the car's live speed. */
export function EngineSound() {
  useFrame(() => {
    const speedFactor = THREE.MathUtils.clamp(Math.abs(carState.speed) / MAX_SPEED, 0, 1)
    updateEngineSound(speedFactor)
  })

  return null
}
