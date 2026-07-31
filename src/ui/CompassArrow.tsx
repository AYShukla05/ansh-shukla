import { useEffect, useRef, useState } from 'react'
import { carState } from '../scene/carState'
import { buildings, type BuildingConfig } from '../scene/buildings/buildingLayout'
import { startAutopilot } from '../scene/autopilot'
import { useGameStore } from '../store/useGameStore'
import { isTouchDevice } from '../input/touchState'
import { getSection } from '../content/sections'

// Touch's replacement for the minimap it lost (see Minimap.tsx) — rather
// than a spatial overview (which stopped working once it lost its per-
// building labels), this only ever answers one question: "what's left,
// and which way." A single arrow pointing at the nearest unvisited
// building, plus its name, tapping it starts the same autopilot shortcut
// the minimap's dots used to. Scales to however many buildings end up in
// buildingLayout.ts with zero layout work — it only ever shows one label
// at a time, unlike a map that has to fit every stop's own label without
// overlapping as more get added.
export function CompassArrow() {
  const containerRef = useRef<HTMLButtonElement>(null)
  const arrowRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const targetIdRef = useRef<string | null>(null)
  const [touch, setTouch] = useState(false)
  const openSectionId = useGameStore((s) => s.openSectionId)

  useEffect(() => {
    setTouch(isTouchDevice())
  }, [])

  // Recomputes the nearest unvisited building and this frame's bearing to
  // it every tick, straight off carState/the store's current values (not
  // React state) — the same direct-DOM-mutation approach Minimap's own car
  // marker already used, so a continuously-changing value doesn't force a
  // re-render 60x/sec.
  useEffect(() => {
    if (!touch || openSectionId) return
    let raf: number
    function tick() {
      const visited = useGameStore.getState().visitedSectionIds
      let nearest: BuildingConfig | null = null
      let nearestDistSq = Infinity
      for (const b of buildings) {
        // The Garage isn't a section (see buildingLayout.ts) — it never
        // enters visitedSectionIds, so without this it'd sit here forever
        // as a permanently "unvisited" candidate, occasionally winning
        // "nearest" against a real section still left to see.
        if (!getSection(b.id)) continue
        if (visited.includes(b.id)) continue
        const dx = b.position[0] - carState.position.x
        const dz = b.position[2] - carState.position.z
        const distSq = dx * dx + dz * dz
        if (distSq < nearestDistSq) {
          nearestDistSq = distSq
          nearest = b
        }
      }

      const container = containerRef.current
      if (!nearest) {
        // Nothing left to point at — CompletionToast already covers the
        // "you found everything" moment, this just steps out of the way.
        targetIdRef.current = null
        if (container) container.style.display = 'none'
        raf = requestAnimationFrame(tick)
        return
      }
      targetIdRef.current = nearest.id
      if (container) container.style.display = ''

      // Matches Car.tsx's own forward-vector convention
      // (sin(yaw), 0, cos(yaw)) so 0° here lines up with "straight ahead."
      const dx = nearest.position[0] - carState.position.x
      const dz = nearest.position[2] - carState.position.z
      const worldAngle = Math.atan2(dx, dz)
      const relative = Math.atan2(Math.sin(worldAngle - carState.yaw), Math.cos(worldAngle - carState.yaw))
      // Negated for the same reason as Minimap's marker rotation: the
      // chase camera's screen-right is world -x, so a positive (world-
      // frame) relative bearing is actually off to the player's left.
      // Without the flip the arrow pointed opposite the key you'd need
      // to hold to actually turn toward the target.
      const angleDeg = (-relative * 180) / Math.PI

      if (arrowRef.current) arrowRef.current.style.transform = `rotate(${angleDeg}deg)`
      if (labelRef.current) labelRef.current.textContent = nearest.label

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [touch, openSectionId])

  function handleClick() {
    if (!useGameStore.getState().controlsEnabled) return
    const id = targetIdRef.current
    if (id) startAutopilot(id)
  }

  if (!touch || openSectionId) return null

  return (
    <button
      type="button"
      className="compass-arrow"
      ref={containerRef}
      onClick={handleClick}
      aria-label="Drive to the nearest unvisited stop"
    >
      <div ref={arrowRef} className="compass-arrow-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 L19 20 L12 15 L5 20 Z" />
        </svg>
      </div>
      <div ref={labelRef} className="compass-arrow-label" />
    </button>
  )
}
