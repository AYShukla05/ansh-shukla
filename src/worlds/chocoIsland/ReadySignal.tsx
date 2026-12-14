import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../store/useGameStore'

/** Flips the store's appReady flag true on the first real rendered frame,
 * so LoadingScreen can hide itself based on actual WebGL output rather than
 * a fixed timer. */
export function ReadySignal() {
  const setAppReady = useGameStore((s) => s.setAppReady)
  const done = useRef(false)

  useFrame(() => {
    if (done.current) return
    done.current = true
    setAppReady(true)
  })

  useEffect(() => () => setAppReady(false), [setAppReady])

  return null
}
