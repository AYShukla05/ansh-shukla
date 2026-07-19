import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { useGameStore } from '../store/useGameStore'
import { getSection } from '../content/sections'
import { SectionBody } from './SectionBody'

export function ContentPanel() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const closePanel = useGameStore((s) => s.closePanel)
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const section = openSectionId ? getSection(openSectionId) : undefined

  // Establish the closed baseline entirely through gsap (not a plain CSS/inline
  // transform) so later xPercent tweens don't stack on top of a separate,
  // non-gsap-owned transform value. useLayoutEffect so it applies before paint.
  useLayoutEffect(() => {
    if (!panelRef.current || !backdropRef.current) return
    gsap.set(panelRef.current, { xPercent: 105 })
    gsap.set(backdropRef.current, { autoAlpha: 0 })
  }, [])

  useEffect(() => {
    if (!panelRef.current || !backdropRef.current) return

    if (openSectionId) {
      gsap.to(backdropRef.current, { autoAlpha: 1, duration: 0.25 })
      gsap.to(panelRef.current, { xPercent: 0, duration: 0.45, ease: 'power3.out' })
    } else {
      gsap.to(backdropRef.current, { autoAlpha: 0, duration: 0.25 })
      gsap.to(panelRef.current, { xPercent: 105, duration: 0.35, ease: 'power2.in' })
    }
  }, [openSectionId])

  return (
    <>
      <div ref={backdropRef} className="panel-backdrop" onClick={closePanel} />
      <div
        ref={panelRef}
        className="content-panel"
        role="dialog"
        aria-modal="true"
        aria-hidden={!openSectionId}
      >
        {section && (
          <>
            <button className="panel-close" onClick={closePanel} aria-label="Close panel">
              &times;
            </button>
            <h2>{section.title}</h2>
            <SectionBody section={section} />
          </>
        )}
      </div>
    </>
  )
}
