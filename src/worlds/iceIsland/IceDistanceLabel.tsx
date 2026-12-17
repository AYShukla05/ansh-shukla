import { useContext, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { MathUtils, Vector3, type Group } from 'three'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { penguinState } from './penguinState'

const worldPos = new Vector3()
const MINIMAP_MARGIN = 10

let minimapEl: Element | null | undefined

function clearMinimapOverlap(el: HTMLDivElement) {
  if (!minimapEl || !minimapEl.isConnected) minimapEl = document.querySelector('.minimap')
  if (!minimapEl) {
    el.style.transform = ''
    return
  }
  const mm = minimapEl.getBoundingClientRect()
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
  const offsetY = mm.bottom + MINIMAP_MARGIN - anchor.top
  el.style.transform = `translateY(${offsetY}px)`
}

interface IceDistanceLabelProps {
  position: [number, number, number]
  distanceFactor?: number
  fadeStart: number
  fadeEnd: number
  className?: string
  style?: CSSProperties
  children: ReactNode
}

export function IceDistanceLabel({
  position,
  distanceFactor,
  fadeStart,
  fadeEnd,
  className,
  style,
  children,
}: IceDistanceLabelProps) {
  const groupRef = useRef<Group>(null)
  const divRef = useRef<HTMLDivElement>(null)
  const portal = useContext(HtmlPortalContext)

  useFrame(() => {
    if (!groupRef.current || !divRef.current) return
    groupRef.current.getWorldPosition(worldPos)
    const dist = penguinState.position.distanceTo(worldPos)
    const t = MathUtils.clamp((dist - fadeStart) / (fadeEnd - fadeStart), 0, 1)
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
