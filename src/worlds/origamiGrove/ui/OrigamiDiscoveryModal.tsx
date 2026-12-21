import { useEffect, useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { getSection } from '../../../content/sections'
import { SectionBody } from '../../../ui/SectionBody'

import { useOrigamiStore } from '../origamiStore'

export function OrigamiDiscoveryModal() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const focusedProjectTitle = useGameStore((s) => s.focusedProjectTitle)
  const nearProjectTitle = useOrigamiStore((s) => s.nearProjectTitle)
  const closePanel = useGameStore((s) => s.closePanel)
  const [copiedTitle, setCopiedTitle] = useState<string | null>(null)
  const effectiveFocus =
    focusedProjectTitle ?? (openSectionId === 'project' ? nearProjectTitle : null)

  useEffect(() => {
    if (!openSectionId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') closePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSectionId, closePanel])

  if (!openSectionId) return null
  const section = getSection(openSectionId)
  if (!section) return null

  const handleCopyProjectLink = (title: string) => {
    if (typeof window === 'undefined') return
    const url = new URL('/worlds/origami-grove', window.location.origin)
    url.searchParams.set('project', title)
    void navigator.clipboard?.writeText(url.toString()).catch(() => {})
    setCopiedTitle(title)
    window.setTimeout(() => setCopiedTitle((cur) => (cur === title ? null : cur)), 2000)
  }

  return (
    <div
      className="orig-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orig-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePanel()
      }}
    >
      <div className="orig-modal-card">
        <div className="orig-modal-header">
          <div>
            <div className="orig-modal-kicker">Origami Grove · Portfolio Folio</div>
            <h2 id="orig-modal-title" className="orig-modal-title">
              {section.title}
            </h2>
          </div>
          <button
            type="button"
            className="orig-modal-close"
            onClick={closePanel}
            aria-label="Close panel"
          >
            ×
          </button>
        </div>
        <SectionBody
          section={section}
          focusedProjectTitle={effectiveFocus}
          onCopyProjectLink={handleCopyProjectLink}
          copiedProjectTitle={copiedTitle}
        />
      </div>
    </div>
  )
}
