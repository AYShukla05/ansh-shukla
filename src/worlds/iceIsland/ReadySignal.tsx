import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../store/useGameStore'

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
