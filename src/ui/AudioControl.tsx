import { useEffect, useState } from 'react'
import {
  initAudio,
  isAudioInitialized,
  isMuted,
  setMuted,
  subscribeAudioState,
} from '../audio/audioEngine'

interface AudioControlProps {
  /** Short world-specific soundscape description shown briefly until audio wakes. */
  soundscapeName?: string
}

/** Ambient audio (procedural music, foley, & SFX) is on by default once
 *  the browser receives a gesture — surfaces an intuitive toggle & subtle
 *  discovery cue so visitors know rich audio awaits. */
export function AudioControl({ soundscapeName }: AudioControlProps) {
  const [muted, setMutedState] = useState(isMuted)
  const [unlocked, setUnlocked] = useState(isAudioInitialized)
  const [cueVisible, setCueVisible] = useState(Boolean(soundscapeName))

  useEffect(() => {
    const sync = () => {
      setMutedState(isMuted())
      setUnlocked(isAudioInitialized())
    }
    sync()
    return subscribeAudioState(sync)
  }, [])

  useEffect(() => {
    if (!soundscapeName || unlocked || muted) {
      setCueVisible(false)
      return
    }
    setCueVisible(true)
    const timer = window.setTimeout(() => setCueVisible(false), 7500)
    return () => window.clearTimeout(timer)
  }, [soundscapeName, unlocked, muted])

  function toggle() {
    const next = !muted
    if (!next) initAudio()
    setMuted(next)
    setCueVisible(false)
  }

  function enableSoundscape() {
    initAudio()
    setMuted(false)
    setCueVisible(false)
  }

  return (
    <div className="audio-control-wrap">
      {cueVisible && soundscapeName && (
        <button
          type="button"
          className="audio-discovery-cue"
          onClick={enableSoundscape}
          title="Activate procedural world soundscape"
        >
          <span className="audio-eq-bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>Audio: {soundscapeName}</span>
        </button>
      )}
      <button
        type="button"
        className={`audio-control${!muted && unlocked ? ' is-live' : ''}${muted ? ' is-muted' : ''}`}
        onClick={toggle}
        aria-label={muted ? 'Unmute ambient sound' : 'Mute ambient sound'}
        aria-pressed={muted}
        title={soundscapeName ? `Procedural soundscape (${soundscapeName}) — click to ${muted ? 'unmute' : 'mute'}` : undefined}
      >
        <span className="audio-eq-bars" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span>{muted ? 'Sound: Off' : 'Sound: On'}</span>
      </button>
    </div>
  )
}

