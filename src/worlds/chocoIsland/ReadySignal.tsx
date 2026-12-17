import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGameStore } from '../../store/useGameStore'

const FRAMES_AFTER_ENV = 2
const MAX_ENV_WAIT_TICKS = 8

/** Flips the store's appReady flag true only after the full island has mounted,
 * the procedural environment map has baked, and two real frames have rendered —
 * so LoadingScreen hides based on actual populated WebGL output rather than a
 * fixed timer or an empty first frame. */
export function ReadySignal() {
  const setAppReady = useGameStore((s) => s.setAppReady)
  const scene = useThree((s) => s.scene)
  const done = useRef(false)
  const envWaitTicks = useRef(0)
  const renderedFrames = useRef(0)

  useFrame(() => {
    if (done.current) return
    if (!scene.environment && envWaitTicks.current < MAX_ENV_WAIT_TICKS) {
      envWaitTicks.current += 1
      return
    }
    renderedFrames.current += 1
    if (renderedFrames.current < FRAMES_AFTER_ENV + 1) return
    done.current = true
    setAppReady(true)
  })

  useEffect(() => () => setAppReady(false), [setAppReady])

  return null
}
