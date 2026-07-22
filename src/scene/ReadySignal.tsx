import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../store/useGameStore'

/** Flips the store's appReady flag the first time a frame actually
 * renders — useFrame only starts firing once the canvas is truly up
 * (WebGL context created, shaders compiled), which is a more honest
 * "done loading" signal than Suspense resolving (nothing here is loaded
 * asynchronously) or a fixed timeout (which either lags behind a fast
 * machine or cuts off a slow one). */
export function ReadySignal() {
  const fired = useRef(false)
  const setAppReady = useGameStore((s) => s.setAppReady)

  useFrame(() => {
    if (fired.current) return
    fired.current = true
    setAppReady(true)
  })

  return null
}
