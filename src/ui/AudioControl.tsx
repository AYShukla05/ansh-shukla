import { useEffect, useState } from 'react'
import {
  initAudio,
  isAudioInitialized,
  isMusicMuted,
  isMuted,
  setMusicMuted,
  setMuted,
  subscribeAudioState,
} from '../audio/audioEngine'

interface AudioControlProps {
  /** Short world-specific soundscape description shown briefly until audio wakes. */
  soundscapeName?: string
  /** Live track / raga name shown softly beside the audio button once unlocked. */
  nowPlaying?: string
  /** Show a separate Music toggle alongside the master Sound mute button. */
  showMusicToggle?: boolean
}

/** Ambient audio (procedural music, foley, & SFX) is on by default once
 *  the browser receives a gesture — surfaces an intuitive toggle, optional
 *  music-only switch, & live Now Playing badge. */
export function AudioControl({ soundscapeName, nowPlaying, showMusicToggle = false }: AudioControlProps) {
  const [muted, setMutedState] = useState(isMuted)
  const [musicOff, setMusicOff] = useState(isMusicMuted)
  const [unlocked, setUnlocked] = useState(isAudioInitialized)
  const [cueVisible, setCueVisible] = useState(Boolean(soundscapeName))

  useEffect(() => {
    const sync = () => {
      setMutedState(isMuted())
      setMusicOff(isMusicMuted())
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

  function toggleMusic() {
    const next = !musicOff
    if (!next) {
      initAudio()
      if (muted) setMuted(false)
    }
    setMusicMuted(next)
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
      {!cueVisible && nowPlaying && !muted && !musicOff && (
        <div
          className={`audio-now-playing${unlocked ? ' is-live' : ''}`}
          aria-live="polite"
          title={unlocked ? `Now playing: ${nowPlaying}` : `Ready to play: ${nowPlaying} (click Sound: On to start)`}
        >
          <span className="audio-eq-bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>{nowPlaying}</span>
        </div>
      )}
      {showMusicToggle && (
        <button
          type="button"
          className={`audio-control audio-music-btn${!musicOff && !muted && unlocked ? ' is-live' : ''}${musicOff || muted ? ' is-muted' : ''}`}
          onClick={toggleMusic}
          aria-label={musicOff ? 'Turn music on' : 'Turn music off'}
          aria-pressed={musicOff}
          title={musicOff ? 'Enable soundtrack while keeping ambience' : 'Mute soundtrack only (keep nature & foley)'}
        >
          <span>{musicOff ? 'Music: Off' : 'Music: On'}</span>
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

