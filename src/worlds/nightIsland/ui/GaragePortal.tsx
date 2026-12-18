import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { useGameStore } from '../../../store/useGameStore'
import { WorldHub } from '../../../ui/landing/WorldHub'
import type { WorldComponentProps } from '../../../config/worldRegistry'

// The Garage's portal-hub overlay — same slide-in panel treatment as
// ContentPanel, but instead of a section's write-up it embeds WorldHub
// itself (the landing page's own worlds grid) rather than rebuilding a
// second, independent list of destinations. That keeps the featured-world
// cap and DEFAULT_THEME_ID pinning (see WorldHub.tsx) as the one place
// either of those rules lives — this is a second entry point into that
// same content, not a second source of it.
export function GaragePortal({ onEnterWorld, onExitWorld }: WorldComponentProps) {
  const garagePortalOpen = useGameStore((s) => s.garagePortalOpen)
  const closeGaragePortal = useGameStore((s) => s.closeGaragePortal)
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!panelRef.current || !backdropRef.current) return
    gsap.set(panelRef.current, { xPercent: 105 })
    gsap.set(backdropRef.current, { autoAlpha: 0 })
  }, [])

  useEffect(() => {
    if (!panelRef.current || !backdropRef.current) return

    if (garagePortalOpen) {
      gsap.to(backdropRef.current, { autoAlpha: 1, duration: 0.25 })
      gsap.to(panelRef.current, { xPercent: 0, duration: 0.45, ease: 'power3.out' })
    } else {
      gsap.to(backdropRef.current, { autoAlpha: 0, duration: 0.25 })
      gsap.to(panelRef.current, { xPercent: 105, duration: 0.35, ease: 'power2.in' })
    }
  }, [garagePortalOpen])

  function handleEnterWorld(worldId: string) {
    closeGaragePortal()
    onEnterWorld(worldId)
  }

  function handleExitWorld() {
    closeGaragePortal()
    onExitWorld()
  }

  return (
    <>
      <div ref={backdropRef} className="panel-backdrop" onClick={closeGaragePortal} />
      <div
        ref={panelRef}
        className="content-panel garage-portal"
        role="dialog"
        aria-modal="true"
        aria-hidden={!garagePortalOpen}
      >
        <button className="panel-close" onClick={closeGaragePortal} aria-label="Close garage portal">
          &times;
        </button>
        <h2>Garage</h2>
        <WorldHub onEnterWorld={handleEnterWorld} maxLiveGlobes={0} />
        <button className="garage-return-button" onClick={handleExitWorld}>
          ← Return to landing page
        </button>
      </div>
    </>
  )
}
