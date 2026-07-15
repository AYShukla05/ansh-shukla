import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

interface Star {
  x: number
  y: number
  r: number
  baseAlpha: number
  twinkleSpeed: number
  twinklePhase: number
  layer: number
}

interface Nebula {
  xFrac: number
  yFrac: number
  r: number
  color: string
  layer: number
  phase: number
}

interface Ripple {
  x: number
  y: number
  r: number
  life: number
  strong: boolean
}

const NEBULAE: Omit<Nebula, 'r'>[] = [
  { xFrac: 0.18, yFrac: 0.24, color: 'rgba(124, 108, 240, 0.14)', layer: 0.35, phase: 0 },
  { xFrac: 0.78, yFrac: 0.55, color: 'rgba(79, 184, 201, 0.1)', layer: 0.55, phase: 2.1 },
  { xFrac: 0.45, yFrac: 0.82, color: 'rgba(150, 90, 220, 0.11)', layer: 0.7, phase: 4.2 },
]

// The landing page's ambient backdrop — a deep-space starfield with slow
// drifting nebula glow, replacing the earlier grey brushed-metal treatment
// (that stayed scoped to the orbit widget; this is the whole page). The
// cursor still disturbs it like touching a mercury-still surface (kept from
// the metal version — that interaction was well-liked, only its color and
// the texture underneath it changed) and clicks send the same stronger
// wave, just retinted toward a cool starlight blue-white instead of pure
// white. Fixed to the viewport and behind everything (negative z-index, see
// .space-bg in landing.css) so the glass cards sit on top of it.
//
// Global window listeners rather than canvas pointer events — the canvas
// has pointer-events: none so it never blocks clicks on real content, so it
// has to watch the page for motion instead of the element itself.
export function SpaceBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let w = 0
    let h = 0
    let stars: Star[] = []
    let nebulae: Nebula[] = []

    function buildField() {
      const count = Math.round((w * h) / 5500)
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.3 + 0.3,
        baseAlpha: Math.random() * 0.5 + 0.25,
        twinkleSpeed: Math.random() * 0.6 + 0.15,
        twinklePhase: Math.random() * Math.PI * 2,
        layer: Math.random() < 0.5 ? 0.4 : 0.85,
      }))
      nebulae = NEBULAE.map((n) => ({ ...n, r: Math.max(w, h) * 0.32 }))
    }

    function drawStatic() {
      ctx!.fillStyle = '#0a0817'
      ctx!.fillRect(0, 0, w, h)
      nebulae.forEach((n) => {
        const grd = ctx!.createRadialGradient(n.xFrac * w, n.yFrac * h, 0, n.xFrac * w, n.yFrac * h, n.r)
        grd.addColorStop(0, n.color)
        grd.addColorStop(1, 'rgba(0,0,0,0)')
        ctx!.fillStyle = grd
        ctx!.fillRect(0, 0, w, h)
      })
      stars.forEach((s) => {
        ctx!.fillStyle = `rgba(220,225,255,${s.baseAlpha})`
        ctx!.beginPath()
        ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx!.fill()
      })
    }

    function resize() {
      w = window.innerWidth
      h = window.innerHeight
      canvas!.width = w * devicePixelRatio
      canvas!.height = h * devicePixelRatio
      canvas!.style.width = `${w}px`
      canvas!.style.height = `${h}px`
      ctx!.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      buildField()
      if (reducedMotion) drawStatic()
    }

    resize()
    window.addEventListener('resize', resize)

    // Reduced motion: paint the field once and stop — no twinkle, no
    // nebula drift, no ripples, no rAF loop at all.
    if (reducedMotion) {
      return () => window.removeEventListener('resize', resize)
    }

    const ripples: Ripple[] = []
    let lastRippleAt = 0

    function handleMove(e: MouseEvent) {
      const now = performance.now()
      if (now - lastRippleAt < 110) return
      lastRippleAt = now
      ripples.push({ x: e.clientX, y: e.clientY, r: 2, life: 1, strong: false })
    }
    function handleClick(e: MouseEvent) {
      ripples.push({ x: e.clientX, y: e.clientY, r: 4, life: 1, strong: true })
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('click', handleClick)

    let raf = 0
    let t = 0
    function frame() {
      t++
      const scrollY = window.scrollY
      const time = t / 60

      ctx!.fillStyle = '#0a0817'
      ctx!.fillRect(0, 0, w, h)

      nebulae.forEach((n) => {
        const drift = Math.sin(time * 0.04 + n.phase) * 40
        const nx = n.xFrac * w - scrollY * n.layer + drift
        const ny = n.yFrac * h + Math.cos(time * 0.03 + n.phase) * 30
        const grd = ctx!.createRadialGradient(nx, ny, 0, nx, ny, n.r)
        grd.addColorStop(0, n.color)
        grd.addColorStop(1, 'rgba(0,0,0,0)')
        ctx!.fillStyle = grd
        ctx!.fillRect(0, 0, w, h)
      })

      stars.forEach((s) => {
        const alpha = s.baseAlpha * (0.6 + 0.4 * Math.sin(time * s.twinkleSpeed + s.twinklePhase))
        const sy = ((s.y - scrollY * s.layer) % h + h) % h
        ctx!.fillStyle = `rgba(220,225,255,${Math.max(alpha, 0)})`
        ctx!.beginPath()
        ctx!.arc(s.x, sy, s.r, 0, Math.PI * 2)
        ctx!.fill()
      })

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]
        r.r += r.strong ? 3.4 : 1.8
        r.life -= r.strong ? 0.014 : 0.032
        if (r.life <= 0) {
          ripples.splice(i, 1)
          continue
        }
        ctx!.strokeStyle = `rgba(200,220,255,${Math.max(r.life, 0) * (r.strong ? 0.65 : 0.4)})`
        ctx!.lineWidth = r.strong ? 1.8 : 1.3
        ctx!.beginPath()
        ctx!.arc(r.x, r.y, r.r, 0, Math.PI * 2)
        ctx!.stroke()
      }

      raf = requestAnimationFrame(frame)
    }
    frame()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('click', handleClick)
    }
  }, [reducedMotion])

  return <canvas ref={canvasRef} className="space-bg" aria-hidden="true" />
}
