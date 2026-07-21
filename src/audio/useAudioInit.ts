import { useEffect } from 'react'
import { initAudio } from './audioEngine'

/**
 * Browsers block audio until a genuine user gesture. Rather than adding a
 * separate "click to enable sound" prompt, this piggybacks on the first
 * interaction of any kind (keyboard, touch, or click) — the driving
 * controls already require one before the visitor does anything else, so
 * this never asks for input that wasn't already coming.
 */
export function useAudioInit() {
  useEffect(() => {
    function handleFirstGesture() {
      initAudio()
      window.removeEventListener('keydown', handleFirstGesture)
      window.removeEventListener('touchstart', handleFirstGesture)
      window.removeEventListener('pointerdown', handleFirstGesture)
    }
    window.addEventListener('keydown', handleFirstGesture)
    window.addEventListener('touchstart', handleFirstGesture)
    window.addEventListener('pointerdown', handleFirstGesture)
    return () => {
      window.removeEventListener('keydown', handleFirstGesture)
      window.removeEventListener('touchstart', handleFirstGesture)
      window.removeEventListener('pointerdown', handleFirstGesture)
    }
  }, [])
}
