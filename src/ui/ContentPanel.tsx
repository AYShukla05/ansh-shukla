import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { useGameStore } from '../store/useGameStore'
import { getSection } from '../content/sections'
import { SectionBody } from './SectionBody'

// Optional per-world visual theme, applied as an extra `content-panel--x`
// class — purely additive, the shared component/logic below is otherwise
// untouched. Added so Choco Island's own dreamy candy-world palette can
// override the panel's default dark/night look (still used as-is by
// nightIsland and GaragePortal) without forking this shared component or
// globally retinting every world's panel — the same "split shared tokens,
// don't flatten" approach this codebase already uses elsewhere (see
// index.css's .garage-portal .landing-section override).
export function ContentPanel({ theme }: { theme?: string } = {}) {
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
        className={theme ? `content-panel content-panel--${theme}` : 'content-panel'}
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
