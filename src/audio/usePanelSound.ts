import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/useGameStore'
import { playPanelOpenSound } from './audioEngine'

/** Plays a short whoosh whenever a content panel opens (not on close). */
export function usePanelSound() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const wasOpen = useRef(false)

  useEffect(() => {
    const isOpen = openSectionId !== null
    if (isOpen && !wasOpen.current) {
      playPanelOpenSound(openSectionId ?? undefined)
    }
    wasOpen.current = isOpen
  }, [openSectionId])
}
