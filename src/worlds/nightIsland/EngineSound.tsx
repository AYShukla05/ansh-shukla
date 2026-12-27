import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { carState } from './carState'
import { MAX_SPEED } from './Car'
import { updateEngineSound } from '../../audio/audioEngine'
import { disposeNightMusic, updateNightMusic } from './nightMusic'

/** Ties the synthesized engine hum & Night Drive synthwave soundtrack to the car's live speed. */
export function EngineSound() {
  useEffect(() => () => disposeNightMusic(), [])

  useFrame(() => {
    const speedFactor = THREE.MathUtils.clamp(Math.abs(carState.speed) / MAX_SPEED, 0, 1)
    updateEngineSound(speedFactor)
    updateNightMusic(speedFactor)
  })

  return null
}
