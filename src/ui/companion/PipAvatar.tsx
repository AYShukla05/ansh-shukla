import { useEffect, useId, useRef, useState } from 'react'
import type { CompanionMood, CompanionSurface } from '../../store/useCompanionStore'

/** Single-flag toggle for Ansh.ai's thin dark rounded-rectangle glasses (shared with 3D sidekick). */
export const AVATAR_SHOW_GLASSES = true

interface PipAvatarProps {
  mood: CompanionMood
  surface?: CompanionSurface
  speaking?: boolean
  size?: number
  trackCursor?: boolean
  className?: string
}

const SURFACE_BACKDROPS: Record<
  CompanionSurface,
  { bgTop: string; bgBottom: string; rimStart: string; rimEnd: string; glow: string }
> = {
  landing: {
    bgTop: '#1f3562',
    bgBottom: '#081022',
    rimStart: '#ffe2b3',
    rimEnd: '#34f5c5',
    glow: 'rgba(52, 245, 197, 0.22)',
  },
  'choco-island': {
    bgTop: '#fff3df',
    bgBottom: '#e3b98c',
    rimStart: '#fff2cc',
    rimEnd: '#c83771',
    glow: 'rgba(200, 55, 113, 0.2)',
  },
  'ice-island': {
    bgTop: '#154769',
    bgBottom: '#061526',
    rimStart: '#e0f2fe',
    rimEnd: '#34f5c5',
    glow: 'rgba(56, 189, 248, 0.26)',
  },
  'origami-grove': {
    bgTop: '#faf5ea',
    bgBottom: '#e5d5bc',
    rimStart: '#f4cd6c',
    rimEnd: '#d64f3b',
    glow: 'rgba(214, 79, 59, 0.2)',
  },
  'royal-india': {
    bgTop: '#3e2318',
    bgBottom: '#1c110d',
    rimStart: '#f4c75c',
    rimEnd: '#a6143b',
    glow: 'rgba(244, 199, 92, 0.24)',
  },
}

/**
 * Crisp geometric illustrated portrait of Ansh ("Ansh.ai") inside a medallion frame.
 * Adapts outfit automatically to the active surface (hoodie + neck headphones on landing,
 * pastry beret + cocoa mug on Bonbon Isle, knit beanie + brass lantern on Aurora Isle).
 */
export function PipAvatar({
  mood,
  surface = 'landing',
  speaking = false,
  size = 56,
  trackCursor = false,
  className = '',
}: PipAvatarProps) {
  const uid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const [gaze, setGaze] = useState({ x: 0, y: 0 })
  const [blinking, setBlinking] = useState(false)

  // Natural randomized blink cadence
  useEffect(() => {
    let blinkTimer = 0
    let reopenTimer = 0
    const schedule = () => {
      const delay = 2600 + Math.random() * 3400
      blinkTimer = window.setTimeout(() => {
        setBlinking(true)
        reopenTimer = window.setTimeout(() => {
          setBlinking(false)
          schedule()
        }, 125)
      }, delay)
    }
    schedule()
    return () => {
      window.clearTimeout(blinkTimer)
      window.clearTimeout(reopenTimer)
    }
  }, [])

  // Subtle pointer gaze tracking on fine-pointer desktops
  useEffect(() => {
    if (!trackCursor) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    let raf = 0
    let pendingX = 0
    let pendingY = 0
    const onMove = (e: PointerEvent) => {
      pendingX = e.clientX
      pendingY = e.clientY
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        const el = svgRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width * 0.5
        const cy = rect.top + rect.height * 0.46
        const dx = pendingX - cx
        const dy = pendingY - cy
        const dist = Math.hypot(dx, dy) || 1
        const scale = Math.min(1, dist / 240)
        setGaze({
          x: (dx / dist) * 2.0 * scale,
          y: (dy / dist) * 1.25 * scale,
        })
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [trackCursor])

  const palette = SURFACE_BACKDROPS[surface]
  const isThinking = mood === 'thinking'
  const isHappy = mood === 'happy'
  const isCurious = mood === 'curious'
  const isActing = mood === 'acting'
  const isListening = mood === 'listening'

  const eyeOffsetX = isThinking ? 1.5 : trackCursor ? gaze.x : 0
  const eyeOffsetY = isThinking ? -1.1 : trackCursor ? gaze.y : 0

  const clipId = `ansh-clip-${uid}`
  const bgId = `ansh-bg-${uid}`
  const rimId = `ansh-rim-${uid}`
  const skinId = `ansh-skin-${uid}`
  const auroraId = `ansh-aur-${uid}`

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`pip-avatar pip-avatar--${mood} pip-avatar--${surface}${speaking ? ' is-speaking' : ''}${className ? ` ${className}` : ''}`}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="46.2" />
        </clipPath>
        <radialGradient id={bgId} cx="36%" cy="28%" r="76%">
          <stop offset="0%" stopColor={palette.bgTop} />
          <stop offset="100%" stopColor={palette.bgBottom} />
        </radialGradient>
        <linearGradient id={rimId} x1="14" y1="10" x2="86" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.rimStart} />
          <stop offset="100%" stopColor={palette.rimEnd} />
        </linearGradient>
        <linearGradient id={skinId} x1="50" y1="28" x2="50" y2="69" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d3966d" />
          <stop offset="62%" stopColor="#c88b62" />
          <stop offset="100%" stopColor="#b47750" />
        </linearGradient>
        {surface === 'ice-island' && (
          <linearGradient id={auroraId} x1="8" y1="22" x2="92" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34f5c5" stopOpacity="0" />
            <stop offset="45%" stopColor="#34f5c5" stopOpacity="0.45" />
            <stop offset="78%" stopColor="#a78bfa" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
        )}
      </defs>

      {/* Active listening pulse ring (shown strictly while microphone is live) */}
      {isListening && (
        <circle
          cx="50"
          cy="50"
          r="49"
          stroke={palette.rimEnd}
          strokeWidth="2"
          className="pip-avatar-listen-ring"
        />
      )}

      {/* Medallion backdrop */}
      <circle cx="50" cy="50" r="47.2" fill={`url(#${bgId})`} />

      <g clipPath={`url(#${clipId})`}>
        {/* Subtle world backdrop accents */}
        {surface === 'landing' && (
          <g opacity="0.55">
            <circle cx="21" cy="24" r="1.2" fill="#ffe2b3" />
            <circle cx="79" cy="28" r="1.1" fill="#93c5fd" />
            <circle cx="17" cy="48" r="0.9" fill="#34f5c5" />
            <circle cx="83" cy="52" r="1" fill="#c7d2fe" />
          </g>
        )}
        {surface === 'choco-island' && (
          <g opacity="0.42">
            <circle cx="22" cy="26" r="7" fill="#fffaf0" />
            <circle cx="79" cy="34" r="5.5" fill="#ffd6e7" />
          </g>
        )}
        {surface === 'ice-island' && (
          <g>
            <path
              d="M6 34 C28 18, 56 38, 94 20 L94 34 C58 50, 30 30, 6 44 Z"
              fill={`url(#${auroraId})`}
            />
            <circle cx="20" cy="24" r="1.2" fill="#e0f2fe" opacity="0.7" />
            <circle cx="76" cy="20" r="1.1" fill="#ffffff" opacity="0.65" />
          </g>
        )}

        {/* Animated character bust */}
        <g className="pip-avatar-body">
          {/* Shoulders & outfit base */}
          {surface === 'landing' && (
            <g>
              {/* Charcoal-indigo hoodie shoulders */}
              <path
                d="M14 98 C16 74, 30 67, 50 67 C70 67, 84 74, 86 98 Z"
                fill="#252c44"
              />
              {/* Hoodie side shading */}
              <path
                d="M14 98 C16 78, 25 71, 35 69 L32 98 Z"
                fill="#1b2136"
                opacity="0.65"
              />
              {/* Subtle hood fold behind neck */}
              <path
                d="M31 70 C36 62, 64 62, 69 70 C65 78, 35 78, 31 70 Z"
                fill="#323b5c"
              />
              {/* Center zip seam & crisp drawstrings */}
              <path d="M50 76 L50 98" stroke="#181e30" strokeWidth="1.2" opacity="0.65" />
              <path d="M44 76 L43 87" stroke="#c8d6f0" strokeWidth="1.25" strokeLinecap="round" opacity="0.72" />
              <path d="M56 76 L57 87" stroke="#c8d6f0" strokeWidth="1.25" strokeLinecap="round" opacity="0.72" />
              {/* Subtle stitched AS monogram */}
              <text
                x="60"
                y="88"
                fill="#7efce0"
                fontSize="6.4"
                fontWeight="700"
                fontFamily="Space Grotesk, system-ui, sans-serif"
                letterSpacing="0.03em"
                opacity="0.78"
              >
                AS
              </text>
              {/* Over-ear headphones resting around neck */}
              <path
                d="M34 71 C36 80, 64 80, 66 71"
                stroke="#141826"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="29.5" y="69" width="7.2" height="10.2" rx="3.4" fill="#181d2e" stroke="#455073" strokeWidth="0.9" />
              <rect x="63.3" y="69" width="7.2" height="10.2" rx="3.4" fill="#181d2e" stroke="#455073" strokeWidth="0.9" />
              <circle cx="33.1" cy="74.1" r="1.4" fill="#34f5c5" />
              <circle cx="66.9" cy="74.1" r="1.4" fill="#34f5c5" />
            </g>
          )}

          {surface === 'choco-island' && (
            <g>
              {/* Warm cream pastry sweater */}
              <path
                d="M14 98 C16 74, 30 67, 50 67 C70 67, 84 74, 86 98 Z"
                fill="#fff6e8"
              />
              <path
                d="M14 98 C16 78, 25 71, 34 69 L31 98 Z"
                fill="#ebd2b5"
                opacity="0.72"
              />
              {/* Apron panel with golden trim */}
              <path d="M35 74 L65 74 L68 98 L32 98 Z" fill="#f7e5cf" />
              <path d="M35 74 L32 98 M65 74 L68 98" stroke="#d89638" strokeWidth="1.5" />
              <path d="M38 68 L36 76 M62 68 L64 76" stroke="#d89638" strokeWidth="2.1" strokeLinecap="round" />
              {/* Cocoa-berry scarf & knotted tail */}
              <path
                d="M32 70 C38 78, 62 78, 68 70 C70 74, 66 80, 50 81 C34 80, 30 74, 32 70 Z"
                fill="#9e285a"
              />
              <path d="M35 73 C42 77, 58 77, 65 73" stroke="#d44d84" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M40 78 L36 91 C36 92, 43 92, 44 90 L46 79 Z" fill="#b43168" />
              {/* Steaming mini cocoa mug */}
              <g transform="translate(69, 77)">
                <path
                  d="M4 -3 C3 -6, 6 -7, 5 -10 M8 -3 C7 -6, 10 -7, 9 -10"
                  stroke="#fffaf2"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  className="pip-avatar-steam"
                />
                <path d="M12 3 C16 3, 16 10, 12 10" stroke="#fff9ef" strokeWidth="1.8" fill="none" />
                <rect x="0" y="0" width="12.5" height="13" rx="2.6" fill="#fffaf2" stroke="#c89b6e" strokeWidth="0.9" />
                <ellipse cx="6.25" cy="1.8" rx="4.8" ry="1.3" fill="#5e2a16" />
              </g>
            </g>
          )}

          {surface === 'ice-island' && (
            <g>
              {/* Deep polar navy parka */}
              <path
                d="M14 98 C16 74, 30 67, 50 67 C70 67, 84 74, 86 98 Z"
                fill="#173452"
              />
              <path
                d="M14 98 C16 78, 25 71, 35 69 L32 98 Z"
                fill="#0f2338"
                opacity="0.72"
              />
              <path d="M50 78 L50 98" stroke="#0c1b2c" strokeWidth="1.5" />
              {/* Fluffy cream shearling parka collar */}
              <path
                d="M28 73 C28 67, 36 64, 42 67 C46 64, 54 64, 58 67 C64 64, 72 67, 72 73 C70 78, 30 78, 28 73 Z"
                fill="#ebf4fa"
              />
              {/* Aurora-violet scarf */}
              <path
                d="M34 72 C40 79, 60 79, 66 72 C68 76, 63 82, 50 82 C37 82, 32 76, 34 72 Z"
                fill="#6743f0"
              />
              <path d="M37 75 C44 79, 56 79, 63 75" stroke="#b69eff" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M39 79 L34 92 L42 93 L45 80 Z" fill="#7c5cff" />
              {/* Warm glowing mini brass lantern */}
              <g transform="translate(71, 75)" className="pip-avatar-lantern">
                <circle cx="5.5" cy="9" r="8" fill="#ffe082" opacity="0.22" />
                <path d="M2.5 2 C2.5 -1, 8.5 -1, 8.5 2" stroke="#e6b85c" strokeWidth="1.3" fill="none" />
                <rect x="1" y="2" width="9" height="2" rx="1" fill="#e6b85c" />
                <rect x="2" y="4" width="7" height="9.5" rx="1.5" fill="#ffd966" stroke="#d4a040" strokeWidth="1" />
                <rect x="3.8" y="6" width="3.4" height="5.5" rx="1" fill="#fff9db" />
                <rect x="0.8" y="13" width="9.4" height="2.2" rx="1" fill="#d4a040" />
              </g>
            </g>
          )}

          {/* Neck & chin cast shadow */}
          <rect x="43.2" y="61" width="13.6" height="12" rx="5.5" fill="#b47750" />
          <path d="M43.2 64 C47 68.5, 53 68.5, 56.8 64 L56.8 61.5 L43.2 61.5 Z" fill="#925b39" opacity="0.7" />

          {/* Head pivot group */}
          <g className="pip-avatar-head">
            {/* Ears */}
            <circle cx="30.8" cy="49.5" r="4.1" fill="#c1845b" />
            <circle cx="31.3" cy="49.5" r="1.9" fill="#a46842" opacity="0.65" />
            <circle cx="69.2" cy="49.5" r="4.1" fill="#c1845b" />
            <circle cx="68.7" cy="49.5" r="1.9" fill="#a46842" opacity="0.65" />

            {/* Head shape */}
            <path
              d="M31.5 45 C31.5 32.5, 39.2 27.2, 50 27.2 C60.8 27.2, 68.5 32.5, 68.5 45 C68.5 57.5, 61.6 66.2, 50 66.2 C38.4 66.2, 31.5 57.5, 31.5 45 Z"
              fill={`url(#${skinId})`}
            />

            {/* Subtle warm cheek glow */}
            <ellipse cx="38.2" cy="53.4" rx="3.4" ry="1.8" fill="#d97166" opacity="0.22" />
            <ellipse cx="61.8" cy="53.4" rx="3.4" ry="1.8" fill="#d97166" opacity="0.22" />

            {/* Subtle neat stubble along jawline & chin */}
            <path
              d="M33.2 51.8 C34.5 60.4, 41 65.8, 50 65.8 C59 65.8, 65.5 60.4, 66.8 51.8 C64.2 57.2, 59.5 60.6, 50 60.6 C40.5 60.6, 35.8 57.2, 33.2 51.8 Z"
              fill="#2a1d17"
              opacity="0.18"
            />
            <path
              d="M44.5 55.2 C47.5 54.4, 52.5 54.4, 55.5 55.2"
              stroke="#2a1d17"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.14"
            />

            {/* Neat short dark side-swept hair (underneath headgear on worlds) */}
            <path
              d="M30.6 46 C29.6 37.5, 33.4 28.5, 42.2 25.4 C49.5 22.8, 60.2 24.4, 65.8 30.8 C69.4 35, 70 40.8, 69.3 46 C68 41.2, 66.2 38.6, 63.4 37.2 C58.5 34.8, 50.8 35.4, 43.2 34.2 C41 36.2, 38.2 37.8, 35.6 38.6 C33.2 39.4, 31.6 42, 30.6 46 Z"
              fill="#1d1f2a"
            />
            {/* Side-swept volume tuft */}
            <path
              d="M36 29.8 C41.5 22.6, 54.8 21.8, 63.6 28.2 C59.8 26.8, 54.6 27, 49.4 28.8 C44.2 30.5, 39.6 31.2, 36 29.8 Z"
              fill="#33384d"
              opacity="0.82"
            />

            {/* Expressive eyebrows */}
            <g stroke="#1b1d26" strokeWidth="2.0" strokeLinecap="round">
              <path
                d={
                  isHappy
                    ? 'M37.5 42.2 Q41.5 40.2 45.2 42'
                    : isThinking
                      ? 'M37.5 43.4 Q41.5 42.4 45.2 43.8'
                      : isCurious
                        ? 'M37.5 43.6 Q41.5 42.4 45.2 43.2'
                        : 'M37.5 43.2 Q41.5 41.6 45.2 42.8'
                }
              />
              <path
                d={
                  isHappy
                    ? 'M54.8 42 Q58.5 40.2 62.5 42.2'
                    : isThinking
                      ? 'M54.8 42.2 Q58.5 40.8 62.5 42.4'
                      : isCurious
                        ? 'M54.8 42.2 Q58.5 40.2 62.5 41.8'
                        : 'M54.8 42.8 Q58.5 41.6 62.5 43.2'
                }
              />
            </g>

            {/* Eyes with natural blink & smooth cursor gaze */}
            <g className={`pip-avatar-eyes${blinking ? ' is-blinking' : ''}`}>
              {isHappy ? (
                <g stroke="#171923" strokeWidth="2.3" strokeLinecap="round" fill="none">
                  <path d="M38.6 48.2 Q41.5 45.4 44.4 48.2" />
                  <path d="M55.6 48.2 Q58.5 45.4 61.4 48.2" />
                </g>
              ) : (
                <g transform={`translate(${eyeOffsetX.toFixed(2)}, ${eyeOffsetY.toFixed(2)})`}>
                  <circle cx="41.5" cy="48" r="2.45" fill="#151722" />
                  <circle cx="42.3" cy="47.1" r="0.82" fill="#ffffff" />
                  <circle cx="58.5" cy="48" r="2.45" fill="#151722" />
                  <circle cx="59.3" cy="47.1" r="0.82" fill="#ffffff" />
                </g>
              )}
            </g>

            {/* Clean minimal nose */}
            <path
              d="M50 48.4 L49.4 52.6 Q50.2 53.5 51.4 52.7"
              stroke="#9a603c"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />

            {/* Optional thin dark rounded-rectangle glasses */}
            {AVATAR_SHOW_GLASSES && (
              <g>
                <rect
                  x="35.1"
                  y="44.2"
                  width="12.6"
                  height="8.0"
                  rx="2.6"
                  fill="rgba(255, 255, 255, 0.08)"
                  stroke="#191c26"
                  strokeWidth="1.55"
                />
                <rect
                  x="52.3"
                  y="44.2"
                  width="12.6"
                  height="8.0"
                  rx="2.6"
                  fill="rgba(255, 255, 255, 0.08)"
                  stroke="#191c26"
                  strokeWidth="1.55"
                />
                <path d="M47.7 47.4 Q50 46.6 52.3 47.4" stroke="#191c26" strokeWidth="1.5" fill="none" />
                <path d="M31.6 47.2 L35.1 47.4 M64.9 47.4 L68.4 47.2" stroke="#191c26" strokeWidth="1.45" />
                <path d="M37.2 46.1 L39.8 50.2 M54.4 46.1 L57.0 50.2" stroke="#ffffff" strokeWidth="0.9" opacity="0.26" strokeLinecap="round" />
              </g>
            )}

            {/* Reactive mouth */}
            {speaking ? (
              <ellipse
                cx="50"
                cy="58.2"
                rx="3.9"
                ry="2.2"
                fill="#59221f"
                className="pip-avatar-mouth--speaking"
              />
            ) : isHappy ? (
              <path d="M44.2 56.6 Q50 61.8 55.8 56.6 Z" fill="#fffaf5" stroke="#5d261f" strokeWidth="1.15" strokeLinejoin="round" />
            ) : isActing ? (
              <path d="M44.8 57.1 Q50 61.2 55.2 56.8" stroke="#4f2019" strokeWidth="1.9" strokeLinecap="round" fill="none" />
            ) : isThinking ? (
              <path d="M46.6 58.2 Q50.2 57.5 53.2 58.5" stroke="#59251d" strokeWidth="1.7" strokeLinecap="round" fill="none" />
            ) : isCurious ? (
              <path d="M46.2 58.1 Q50.6 59.8 54.4 56.9" stroke="#59251d" strokeWidth="1.75" strokeLinecap="round" fill="none" />
            ) : isListening ? (
              <path d="M46 57.8 Q50 60.2 54 57.8" stroke="#59251d" strokeWidth="1.75" strokeLinecap="round" fill="none" />
            ) : (
              <path d="M45.2 57.2 Q50 60.8 54.8 57.2" stroke="#59251d" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            )}

            {/* World-specific headgear */}
            {surface === 'choco-island' && (
              <g transform="rotate(-7 50 28)">
                {/* Cream pastry-chef beret */}
                <path
                  d="M27 33 C25 22, 37 16, 52 16.5 C66 17, 75 23, 72 32.5 C64 30.2, 37 30.4, 27 33 Z"
                  fill="#fff7ea"
                  stroke="#e0be92"
                  strokeWidth="1"
                />
                <path
                  d="M32 30.8 C42 28.4, 58 28.4, 69 30.8 C64 26.8, 43 26.2, 32 30.8 Z"
                  fill="#ecd0ab"
                  opacity="0.72"
                />
                <path
                  d="M30 33.2 C41 30.4, 59 30.4, 70 33"
                  stroke="#d5a874"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Glossy cherry pin */}
                <circle cx="62.5" cy="24.2" r="3.4" fill="#c8235d" />
                <circle cx="61.5" cy="23.1" r="1.05" fill="#ffb3d1" />
                <path d="M63.4 20.9 Q66.4 18.6 67.8 20.4 Q65.6 22 63.4 20.9 Z" fill="#2f855a" />
              </g>
            )}

            {surface === 'ice-island' && (
              <g>
                {/* Fluffy pom-pom */}
                <circle cx="50" cy="15.2" r="4.8" fill="#f1f8fc" stroke="#cfe4f2" strokeWidth="0.8" />
                {/* Frost-teal ribbed knit beanie */}
                <path
                  d="M30.5 34.5 C31.5 22.8, 39.2 17.6, 50 17.6 C60.8 17.6, 68.5 22.8, 69.5 34.5 Z"
                  fill="#1a7d8c"
                />
                <path d="M39 21.5 C38 25.5, 37.5 29.5, 37.5 33 M45 18.6 C44.5 23.5, 44.2 28, 44.2 33 M50 18 L50 33 M55 18.6 C55.5 23.5, 55.8 28, 55.8 33 M61 21.5 C62 25.5, 62.5 29.5, 62.5 33" stroke="#135d69" strokeWidth="1.2" opacity="0.72" />
                {/* Fold-up ribbed cuff */}
                <rect x="29.4" y="30.2" width="41.2" height="6.8" rx="3.4" fill="#289eb0" />
                <path d="M35 30.8 L35 36.4 M41 30.8 L41 36.4 M47 30.8 L47 36.4 M53 30.8 L53 36.4 M59 30.8 L59 36.4 M65 30.8 L65 36.4" stroke="#186c7a" strokeWidth="1.05" opacity="0.6" />
              </g>
            )}
          </g>
        </g>
      </g>

      {/* Outer crisp hairline medallion rim */}
      <circle
        cx="50"
        cy="50"
        r="47.2"
        stroke={`url(#${rimId})`}
        strokeWidth="2.1"
        fill="none"
      />

      {/* Tiny crisp mint accent spark on landing & happy/acting celebrations */}
      {surface === 'landing' && (
        <path
          d="M84 11 L85.5 14.5 L89 16 L85.5 17.5 L84 21 L82.5 17.5 L79 16 L82.5 14.5 Z"
          fill="#34f5c5"
          className="pip-avatar-spark"
        />
      )}
      <g className="pip-avatar-sparkles">
        <path d="M16 14 L17.3 17 L20.2 18.2 L17.3 19.4 L16 22.4 L14.7 19.4 L11.8 18.2 L14.7 17 Z" fill={palette.rimStart} />
        <path d="M84 14 L85.1 16.5 L87.6 17.6 L85.1 18.7 L84 21.2 L82.9 18.7 L80.4 17.6 L82.9 16.5 Z" fill={palette.rimEnd} />
      </g>
    </svg>
  )
}
