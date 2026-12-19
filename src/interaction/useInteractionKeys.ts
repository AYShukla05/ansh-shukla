import { useEffect } from 'react'
import { useGameStore } from '../store/useGameStore'
import { controlsMap } from '../input/controls'

const DRIVE_KEYS = new Set(controlsMap.flatMap((c) => c.keys))

/** Enter/E opens the panel for the nearby building; Escape closes it. */
export function useInteractionKeys() {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      // Driving implies the visitor's intent has shifted back to the game,
      // not whatever UI element (e.g. a hidden-nav button) still happens to
      // hold focus from earlier keyboard navigation. Left focused, that
      // element would silently hijack the *next* Enter press via the
      // browser's native "Enter activates the focused button" behavior —
      // opening the wrong section instead of (or as well as) the nearby one.
      if (DRIVE_KEYS.has(e.code)) {
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body) {
          active.blur()
        }
        return
      }

      const {
        nearBuildingId,
        openSectionId,
        openPanel,
        closePanel,
        garagePortalOpen,
        openGaragePortal,
        closeGaragePortal,
      } = useGameStore.getState()

      if (e.code === 'Escape') {
        if (openSectionId) closePanel()
        else if (garagePortalOpen) closeGaragePortal()
        return
      }

      if (e.code === 'Enter' || e.code === 'KeyE') {
        if (openSectionId || garagePortalOpen) return
        if (nearBuildingId === 'garage') openGaragePortal()
        else if (nearBuildingId) openPanel(nearBuildingId)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
