import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../store/useGameStore'
import { areDecalsReady } from './decals/decalLoadTracker'

/** Flips the store's appReady flag once a frame has actually rendered AND
 * every building's graffiti decal has finished baking — useFrame firing at
 * all is a more honest "canvas is truly up" signal than Suspense resolving
 * (nothing here is loaded asynchronously) or a fixed timeout, but on its
 * own it fired before GraffitiDecal's async texture bakes (see
 * decalLoadTracker.ts) had even started, which hid LoadingScreen over a
 * still-blank-walled scene and let CameraRig's own intro sweep start
 * before there was anything finished to reveal. Waiting on both here means
 * LoadingScreen only lifts, and the sweep only begins (CameraRig.tsx reads
 * this same appReady flag), once the world is actually done loading. */
export function ReadySignal() {
  const fired = useRef(false)
  const setAppReady = useGameStore((s) => s.setAppReady)

  useFrame(() => {
    if (fired.current) return
    if (!areDecalsReady()) return
    fired.current = true
    setAppReady(true)
  })

  return null
}
