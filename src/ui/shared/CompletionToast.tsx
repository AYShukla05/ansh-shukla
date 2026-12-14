import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../../store/useGameStore'

const VISIBLE_MS = 6000

/** A one-time congratulatory message once every stop has been visited — a
 * small reason to actually finish the loop instead of stopping after 2-3. */
export function CompletionToast({ sectionIds }: { sectionIds: string[] }) {
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const [visible, setVisible] = useState(false)
  const fired = useRef(false)

  useEffect(() => {
    if (fired.current || visitedCount < sectionIds.length) return
    fired.current = true
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [visitedCount, sectionIds.length])

  return (
    <div className={`completion-toast${visible ? '' : ' completion-toast-hidden'}`}>
      <div className="completion-toast-title">All {sectionIds.length} stops explored</div>
      <div className="completion-toast-body">Thanks for taking the full tour.</div>
    </div>
  )
}
