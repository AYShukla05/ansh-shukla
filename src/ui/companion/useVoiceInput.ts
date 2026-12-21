import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  results: {
    length: number
    [index: number]: SpeechRecognitionResultLike
  }
}

interface SpeechRecognitionErrorEventLike {
  error?: string
}

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

function formatVoiceError(code: string | undefined): string | null {
  if (!code || code === 'aborted') return null
  if (code === 'not-allowed' || code === 'service-not-allowed') {
    return 'Microphone permission was blocked. Allow mic access in your browser to dictate.'
  }
  if (code === 'no-speech') {
    return 'No speech was detected. Tap the mic and try again.'
  }
  if (code === 'audio-capture') {
    return 'No microphone was found on this device.'
  }
  return 'Voice input stopped unexpectedly. You can keep typing or try again.'
}

interface UseVoiceInputOptions {
  getBaseText: () => string
  onTranscript: (text: string) => void
  onListeningChange?: (listening: boolean) => void
  maxChars?: number
}

/**
 * Free, zero-dependency browser speech dictation powered by the native Web Speech API.
 * Hidden automatically on browsers that do not expose SpeechRecognition.
 */
export function useVoiceInput({
  getBaseText,
  onTranscript,
  onListeningChange,
  maxChars = 1500,
}: UseVoiceInputOptions) {
  const ctor = useMemo(() => getSpeechRecognitionCtor(), [])
  const supported = ctor !== null

  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const prefixRef = useRef('')
  const callbacksRef = useRef({ getBaseText, onTranscript, onListeningChange, maxChars })
  callbacksRef.current = { getBaseText, onTranscript, onListeningChange, maxChars }

  const setListeningState = useCallback((next: boolean) => {
    setIsListening(next)
    callbacksRef.current.onListeningChange?.(next)
  }, [])

  const stop = useCallback(() => {
    const rec = recognitionRef.current
    if (rec) {
      recognitionRef.current = null
      try {
        rec.stop()
      } catch {
        // Ignore if already stopped
      }
    }
    setListeningState(false)
  }, [setListeningState])

  const start = useCallback(() => {
    if (!ctor) return
    setError(null)
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        // Ignore
      }
      recognitionRef.current = null
    }

    try {
      const rec = new ctor()
      rec.continuous = false
      rec.interimResults = true
      rec.maxAlternatives = 1
      rec.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US'

      prefixRef.current = callbacksRef.current.getBaseText().trimEnd()

      rec.onresult = (ev) => {
        const parts: string[] = []
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i]?.[0]?.transcript
          if (item) parts.push(item.trim())
        }
        const spoken = parts.join(' ').trim()
        const combined = [prefixRef.current, spoken].filter(Boolean).join(' ')
        callbacksRef.current.onTranscript(combined.slice(0, callbacksRef.current.maxChars))
      }

      rec.onerror = (ev) => {
        const msg = formatVoiceError(ev.error)
        if (msg) setError(msg)
        recognitionRef.current = null
        setListeningState(false)
      }

      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null
        }
        setListeningState(false)
      }

      recognitionRef.current = rec
      setListeningState(true)
      rec.start()
    } catch {
      recognitionRef.current = null
      setListeningState(false)
      setError('Could not start microphone dictation in this browser.')
    }
  }, [ctor, setListeningState])

  const toggle = useCallback(() => {
    if (isListening) stop()
    else start()
  }, [isListening, start, stop])

  const clearError = useCallback(() => setError(null), [])

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current
      if (rec) {
        recognitionRef.current = null
        try {
          rec.abort()
        } catch {
          // Ignore
        }
      }
    }
  }, [])

  return { supported, isListening, error, toggle, stop, clearError }
}
