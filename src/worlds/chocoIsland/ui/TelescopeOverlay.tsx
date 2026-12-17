import { useCallback, useEffect } from 'react'
import { useChocoStore } from '../chocoStore'
import {
  getTelescopeEyePosition,
  requestTelescopePostcard,
  TELESCOPE_TARGETS,
} from '../navigation'
import { playTelescopeClickSound } from '../chocoAudio'

/** Minimal brass-vignette binocular viewfinder overlay for the Cherry Summit
 *  lookout telescope, supporting keyboard cycling and 1-click Postcard framing. */
export function TelescopeOverlay() {
  const active = useChocoStore((s) => s.telescopeActive)
  const index = useChocoStore((s) => s.telescopeIndex)
  const setIndex = useChocoStore((s) => s.setTelescopeIndex)
  const close = useChocoStore((s) => s.closeTelescope)

  const stepTarget = useCallback(
    (delta: number) => {
      const len = TELESCOPE_TARGETS.length
      const next = (index + delta + len) % len
      setIndex(next)
      playTelescopeClickSound()
    },
    [index, setIndex],
  )

  useEffect(() => {
    document.body.classList.toggle('choco-telescope-mode', active)
    return () => {
      document.body.classList.remove('choco-telescope-mode')
    }
  }, [active])

  useEffect(() => {
    if (!active) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault()
        stepTarget(1)
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault()
        stepTarget(-1)
      } else if (e.code === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, close, stepTarget])

  if (!active) return null

  const target = TELESCOPE_TARGETS[index % TELESCOPE_TARGETS.length]
  const [ex, ey, ez] = getTelescopeEyePosition()
  const distM = Math.round(
    Math.hypot(target.lookAt[0] - ex, target.lookAt[1] - ey, target.lookAt[2] - ez),
  )

  return (
    <div className="choco-telescope-overlay" role="dialog" aria-label="Summit lookout telescope">
      <div className="choco-telescope-reticle" aria-hidden="true">
        <span className="choco-telescope-cross choco-telescope-cross--h" />
        <span className="choco-telescope-cross choco-telescope-cross--v" />
        <span className="choco-telescope-ring" />
      </div>

      <div className="choco-telescope-bar">
        <button
          type="button"
          className="choco-telescope-nav"
          onClick={() => stepTarget(-1)}
          aria-label="Previous landmark"
        >
          ‹
        </button>

        <div className="choco-telescope-readout">
          <strong className="choco-telescope-name">{target.label}</strong>
          <span className="choco-telescope-meta">
            {target.mystery ? '??? · Beyond the mist' : `${target.subtitle} · ${distM}m`} · {index + 1}/
            {TELESCOPE_TARGETS.length}
          </span>
        </div>

        <button
          type="button"
          className="choco-telescope-nav"
          onClick={() => stepTarget(1)}
          aria-label="Next landmark"
        >
          ›
        </button>

        <div className="choco-telescope-actions">
          <button type="button" className="is-primary" onClick={requestTelescopePostcard}>
            Snap Postcard
          </button>
          <button type="button" onClick={close}>
            Exit (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}
