import { useState } from 'react'
import { isMuted, setMuted } from '../audio/audioEngine'

/** Ambient audio (engine hum, panel-open whoosh) is quiet by default but
 * on — this is the one control to turn it off entirely. */
export function AudioControl() {
  const [muted, setMutedState] = useState(isMuted())

  function toggle() {
    const next = !muted
    setMuted(next)
    setMutedState(next)
  }

  return (
    <button
      type="button"
      className="audio-control"
      onClick={toggle}
      aria-label={muted ? 'Unmute ambient sound' : 'Mute ambient sound'}
      aria-pressed={muted}
    >
      {muted ? 'Sound: Off' : 'Sound: On'}
    </button>
  )
}
