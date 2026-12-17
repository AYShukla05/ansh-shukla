import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGameStore } from '../store/useGameStore'
import { getSection, sections, siteMeta } from '../content/sections'
import { SectionBody } from './SectionBody'

const CHOCO_LANDMARK_NAMES: Record<string, string> = {
  about: 'Gingerbread Village',
  skills: "Toffee Tinker's Workshop",
  project: 'Project Harbour',
  experience: 'Toffee Beanstalk',
  education: 'Cupcake Academy',
  contact: 'Candy Castle',
}

// Optional per-world visual theme, applied as an extra `content-panel--x`
// class — Night Island's dark slide-in drawer stays untouched when `theme`
// is omitted, while Choco Island (`theme="choco"`) opens as a centered
// Storybook Candy Folio pop-up with chapter navigation.
export function ContentPanel({ theme }: { theme?: string } = {}) {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const focusedProjectTitle = useGameStore((s) => s.focusedProjectTitle)
  const visitedSectionIds = useGameStore((s) => s.visitedSectionIds)
  const openPanel = useGameStore((s) => s.openPanel)
  const closePanel = useGameStore((s) => s.closePanel)
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const isChoco = theme === 'choco'
  const section = openSectionId ? getSection(openSectionId) : undefined
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!copiedKey) return
    const timer = window.setTimeout(() => setCopiedKey(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  const copyChocoLink = useCallback((key: string, params: { section?: string; project?: string }) => {
    try {
      const url = new URL('/worlds/choco-island', window.location.origin)
      if (params.project) url.searchParams.set('project', params.project)
      else if (params.section) url.searchParams.set('section', params.section)
      void navigator.clipboard?.writeText(url.toString())
      setCopiedKey(key)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }, [])

  const currentIndex = openSectionId ? sections.findIndex((s) => s.id === openSectionId) : -1
  const prevSection = currentIndex >= 0 ? sections[(currentIndex - 1 + sections.length) % sections.length] : undefined
  const nextSection = currentIndex >= 0 ? sections[(currentIndex + 1) % sections.length] : undefined

  // Establish the closed baseline entirely through gsap so transforms don't stack.
  useLayoutEffect(() => {
    if (!panelRef.current || !backdropRef.current) return
    if (isChoco) {
      gsap.set(panelRef.current, { xPercent: -50, yPercent: -50, y: 28, scale: 0.94, autoAlpha: 0 })
    } else {
      gsap.set(panelRef.current, { xPercent: 105 })
    }
    gsap.set(backdropRef.current, { autoAlpha: 0 })
  }, [isChoco])

  useEffect(() => {
    if (!panelRef.current || !backdropRef.current) return

    if (openSectionId) {
      if (bodyRef.current) bodyRef.current.scrollTop = 0
      gsap.to(backdropRef.current, { autoAlpha: 1, duration: 0.25 })
      if (isChoco) {
        gsap.to(panelRef.current, {
          xPercent: -50,
          yPercent: -50,
          y: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.42,
          ease: 'back.out(1.25)',
        })
      } else {
        gsap.to(panelRef.current, { xPercent: 0, duration: 0.45, ease: 'power3.out' })
      }
    } else {
      gsap.to(backdropRef.current, { autoAlpha: 0, duration: 0.22 })
      if (isChoco) {
        gsap.to(panelRef.current, {
          xPercent: -50,
          yPercent: -50,
          y: 20,
          scale: 0.95,
          autoAlpha: 0,
          duration: 0.26,
          ease: 'power2.in',
        })
      } else {
        gsap.to(panelRef.current, { xPercent: 105, duration: 0.35, ease: 'power2.in' })
      }
    }
  }, [openSectionId, isChoco])

  useEffect(() => {
    if (openSectionId !== 'project' || !focusedProjectTitle || !bodyRef.current) return
    const container = bodyRef.current
    const frame = window.requestAnimationFrame(() => {
      const entries = container.querySelectorAll<HTMLElement>('.project-entry[data-project-title]')
      const target = Array.from(entries).find((el) => el.dataset.projectTitle === focusedProjectTitle)
      if (!target) return
      const containerRect = container.getBoundingClientRect()
      const targetRect = target.getBoundingClientRect()
      const top = Math.max(0, targetRect.top - containerRect.top + container.scrollTop - 16)
      container.scrollTo({ top, behavior: 'smooth' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [openSectionId, focusedProjectTitle])

  useEffect(() => {
    if (!openSectionId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openSectionId, closePanel])

  const exploredCount = visitedSectionIds.filter((id) => sections.some((s) => s.id === id)).length

  return (
    <>
      <div
        ref={backdropRef}
        className={isChoco ? 'panel-backdrop panel-backdrop--choco' : 'panel-backdrop'}
        onClick={closePanel}
      />
      <div
        ref={panelRef}
        className={theme ? `content-panel content-panel--${theme}` : 'content-panel'}
        role="dialog"
        aria-modal="true"
        aria-hidden={!openSectionId}
      >
        {section && isChoco && (
          <div className="choco-folio-shell">
            <header className="choco-folio-header">
              <div className="choco-folio-meta">
                <span className="choco-folio-landmark">
                  {CHOCO_LANDMARK_NAMES[section.id] ?? section.title} · {siteMeta.name}
                </span>
                <span className="choco-folio-progress">
                  {exploredCount} of {sections.length} Landmarks
                </span>
              </div>
              <div className="choco-folio-title-row">
                <h2>{section.title}</h2>
                <div className="choco-folio-title-actions">
                  <button
                    type="button"
                    className="choco-copy-link-btn"
                    onClick={() =>
                      copyChocoLink('header', {
                        section: section.id,
                        project: section.id === 'project' && focusedProjectTitle ? focusedProjectTitle : undefined,
                      })
                    }
                    title="Copy direct link to this section"
                  >
                    {copiedKey === 'header' ? 'Copied!' : 'Copy Link'}
                  </button>
                  <button className="panel-close" onClick={closePanel} aria-label="Close panel">
                    &times;
                  </button>
                </div>
              </div>
            </header>

            <div ref={bodyRef} className="choco-folio-body">
              <SectionBody
                section={section}
                focusedProjectTitle={focusedProjectTitle}
                onCopyProjectLink={(title) => copyChocoLink(`proj:${title}`, { project: title })}
                copiedProjectTitle={copiedKey?.startsWith('proj:') ? copiedKey.slice(5) : null}
              />
            </div>

            <footer className="choco-folio-footer">
              {prevSection && (
                <button
                  type="button"
                  className="choco-folio-nav-btn"
                  onClick={() => openPanel(prevSection.id)}
                >
                  &larr; {prevSection.title}
                </button>
              )}
              <button
                type="button"
                className="choco-folio-done-btn"
                onClick={closePanel}
              >
                Explore Island
              </button>
              {nextSection && (
                <button
                  type="button"
                  className="choco-folio-nav-btn"
                  onClick={() => openPanel(nextSection.id)}
                >
                  {nextSection.title} &rarr;
                </button>
              )}
            </footer>
          </div>
        )}

        {section && !isChoco && (
          <>
            <button className="panel-close" onClick={closePanel} aria-label="Close panel">
              &times;
            </button>
            <h2>{section.title}</h2>
            <SectionBody section={section} focusedProjectTitle={focusedProjectTitle} />
          </>
        )}
      </div>
    </>
  )
}
