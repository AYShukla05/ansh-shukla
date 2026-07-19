import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/useGameStore'
import { sections } from '../content/sections'

const VISIBLE_MS = 6000

/** A one-time congratulatory message once every stop has been visited — a
 * small reason to actually finish the loop instead of stopping after 2-3. */
export function CompletionToast() {
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const [visible, setVisible] = useState(false)
  const fired = useRef(false)

  useEffect(() => {
    if (fired.current || visitedCount < sections.length) return
    fired.current = true
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [visitedCount])

  return (
    <div className={`completion-toast${visible ? '' : ' completion-toast-hidden'}`}>
      <div className="completion-toast-title">All 5 stops explored</div>
      <div className="completion-toast-body">Thanks for taking the full tour.</div>
    </div>
  )
}
