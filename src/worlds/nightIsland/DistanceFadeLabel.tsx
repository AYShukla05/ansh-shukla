import { useContext, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { carState } from './carState'

const worldPos = new THREE.Vector3()
const MINIMAP_MARGIN = 10

// Shared across every label instance — it's one singleton element, no
// need for each label to run its own querySelector every frame.
let minimapEl: Element | null | undefined

// Giving labels a higher z-index than the minimap (via the shared html
// portal layer) stops the minimap from drawing over them, but a label
// sitting directly on top of the minimap's own graphics is still hard to
// read — busy dark panel behind dark panel. Actively pushing a label out
// of the minimap's rect is the fix that actually keeps it legible.
function clearMinimapOverlap(el: HTMLDivElement) {
  if (minimapEl === undefined) minimapEl = document.querySelector('.minimap')
  if (!minimapEl) {
    el.style.transform = ''
    return
  }
  const mm = minimapEl.getBoundingClientRect()
  // Measure the parent (drei's own positioning wrapper), not this element
  // itself — this element may already carry a transform from a previous
  // frame, which would corrupt a fresh "natural position" reading.
  const anchor = el.parentElement?.getBoundingClientRect()
  if (!anchor) {
    el.style.transform = ''
    return
  }
  const overlaps =
    anchor.right > mm.left - MINIMAP_MARGIN &&
    anchor.left < mm.right + MINIMAP_MARGIN &&
    anchor.bottom > mm.top - MINIMAP_MARGIN &&
    anchor.top < mm.bottom + MINIMAP_MARGIN
  if (!overlaps) {
    el.style.transform = ''
    return
  }
  // Push it below the minimap's bottom edge rather than sideways — nearly
  // every label that can reach the minimap's corner is doing so from
  // above (tall buildings, or the camera looking up/across), so "down"
  // clears it in one move instead of guessing left vs. right.
  const offsetY = mm.bottom + MINIMAP_MARGIN - anchor.top
  el.style.transform = `translateY(${offsetY}px)`
}

interface DistanceFadeLabelProps {
  position: [number, number, number]
  distanceFactor?: number
  fadeStart: number
  fadeEnd: number
  className?: string
  style?: CSSProperties
  children: ReactNode
  /** Measure from the car instead of the camera — see note below. */
  measureFromCar?: boolean
}

/**
 * An Html label that fades to fully transparent between fadeStart and
 * fadeEnd, instead of just shrinking. Shrinking alone (via distanceFactor)
 * still leaves a small legible speck floating with no obvious anchor once
 * a building is mostly out of view — fading lets it disappear instead.
 *
 * Distance defaults to camera-based, but the chase camera trails the car
 * by a roughly constant offset (~5-6 units, more when zoomed out) that
 * doesn't track any specific building — parked anywhere near the plaza,
 * every building ends up reading as "about the same, fairly far" distance
 * from the camera regardless of which one the player is actually near.
 * `measureFromCar` uses the car's own position instead, which reflects
 * actual gameplay proximity to *that* building specifically.
 */
export function DistanceFadeLabel({
  position,
  distanceFactor,
  fadeStart,
  fadeEnd,
  className,
  style,
  children,
  measureFromCar = false,
}: DistanceFadeLabelProps) {
  const groupRef = useRef<THREE.Group>(null)
  const divRef = useRef<HTMLDivElement>(null)
  const portal = useContext(HtmlPortalContext)

  useFrame(({ camera }) => {
    if (!groupRef.current || !divRef.current) return
    groupRef.current.getWorldPosition(worldPos)
    const dist = measureFromCar
      ? carState.position.distanceTo(worldPos)
      : camera.position.distanceTo(worldPos)
    const t = THREE.MathUtils.clamp((dist - fadeStart) / (fadeEnd - fadeStart), 0, 1)
    divRef.current.style.opacity = String(1 - t)
    clearMinimapOverlap(divRef.current)
  })

  return (
    <group ref={groupRef} position={position}>
      <Html
        center
        distanceFactor={distanceFactor}
        portal={portal ? (portal as RefObject<HTMLElement>) : undefined}
      >
        <div ref={divRef} className={className} style={style}>
          {children}
        </div>
      </Html>
    </group>
  )
}
