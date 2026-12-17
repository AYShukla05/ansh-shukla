import { useEffect, useState } from 'react'
import {
  LIGHTING_SHORT_LABELS,
  useChocoStore,
  type PostcardFrame,
} from '../chocoStore'
import { playHopSound, playShutterSound } from '../chocoAudio'
import { siteMeta } from '../../../content/sections'
import { characterState } from '../characterState'
import { districts, type SectionId } from '../districtLayout'
import { SUMMIT_OVERLOOK } from '../mountainTrailLayout'
import { clearPostcardCamera, postcardCameraState } from '../navigation'

const FRAMES: readonly { id: PostcardFrame; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'vintage', label: 'Vintage' },
]

const DISTRICT_CAPTIONS: Record<SectionId, string> = {
  about: 'Warm regards · Gingerbread Village',
  skills: 'Crafting at Toffee Workshop',
  project: 'Sailing from Project Harbour',
  experience: 'Climbing Toffee Beanstalk',
  education: 'Study break · Cupcake Academy',
  contact: 'Postcard from Candy Castle',
}

function getLocationCaption(): string {
  if (postcardCameraState.captionOverride) return postcardCameraState.captionOverride
  const { x, y, z } = characterState.position
  if (y > 60 || Math.hypot(x - SUMMIT_OVERLOOK.x, z - SUMMIT_OVERLOOK.z) < 28) {
    return 'Wish you were here · Cherry Summit'
  }
  let bestId: SectionId | null = null
  let bestDist = 58
  for (const d of districts) {
    const dist = Math.hypot(x - d.position[0], z - d.position[1])
    if (dist < bestDist) {
      bestDist = dist
      bestId = d.id
    }
  }
  return bestId ? DISTRICT_CAPTIONS[bestId] : 'Greetings from Bonbon Isle'
}

/** Floating Postcard / Photo Mode overlay with 3 frame styles (Classic, Polaroid,
 *  Vintage), location-aware captions, mascot pose & hide controls, zoom/FOV,
 *  3-way sky cycling, and PNG snapshot download. */
export function PostcardOverlay() {
  const postcardMode = useChocoStore((s) => s.postcardMode)
  const setPostcardMode = useChocoStore((s) => s.setPostcardMode)
  const lightingMode = useChocoStore((s) => s.lightingMode)
  const toggleLightingMode = useChocoStore((s) => s.toggleLightingMode)
  const frame = useChocoStore((s) => s.postcardFrame)
  const setFrame = useChocoStore((s) => s.setPostcardFrame)
  const hideMascot = useChocoStore((s) => s.postcardHideMascot)
  const setHideMascot = useChocoStore((s) => s.setPostcardHideMascot)
  const triggerPose = useChocoStore((s) => s.triggerPostcardPose)
  const fov = useChocoStore((s) => s.postcardFov)
  const setFov = useChocoStore((s) => s.setPostcardFov)

  const [saved, setSaved] = useState(false)
  const [flashing, setFlashing] = useState(false)

  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(false), 2000)
    return () => window.clearTimeout(t)
  }, [saved])

  useEffect(() => {
    if (!flashing) return
    const t = window.setTimeout(() => setFlashing(false), 220)
    return () => window.clearTimeout(t)
  }, [flashing])

  if (!postcardMode) return null

  const caption = getLocationCaption()
  const fullLabel = `${caption}  ·  ${siteMeta.name}`

  const handleExit = () => {
    clearPostcardCamera()
    setPostcardMode(false)
  }

  const cycleFrame = () => {
    const idx = FRAMES.findIndex((f) => f.id === frame)
    setFrame(FRAMES[(idx + 1) % FRAMES.length].id)
  }

  const handlePose = () => {
    if (hideMascot) setHideMascot(false)
    triggerPose()
    playHopSound()
  }

  const handleSnapshot = () => {
    const src = document.querySelector<HTMLCanvasElement>('.world-shell--choco-island canvas')
    if (!src || src.width === 0 || src.height === 0) return

    const out = document.createElement('canvas')
    const ctx = out.getContext('2d')
    if (!ctx) return

    if (frame === 'polaroid') {
      const border = Math.round(Math.max(28, src.width * 0.032))
      const bottom = Math.round(border * 3.1)
      out.width = src.width + border * 2
      out.height = src.height + border + bottom
      ctx.fillStyle = '#fffaf2'
      ctx.fillRect(0, 0, out.width, out.height)
      ctx.drawImage(src, border, border, src.width, src.height)
      ctx.strokeStyle = 'rgba(79, 34, 13, 0.14)'
      ctx.lineWidth = 2
      ctx.strokeRect(border, border, src.width, src.height)
      const fs = Math.round(Math.max(18, Math.min(34, src.width * 0.02)))
      ctx.fillStyle = '#4f220d'
      ctx.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(fullLabel, out.width / 2, border + src.height + bottom * 0.52)
    } else if (frame === 'vintage') {
      const border = Math.round(Math.max(24, src.width * 0.026))
      out.width = src.width + border * 2
      out.height = src.height + border * 2
      ctx.fillStyle = '#f5e6cc'
      ctx.fillRect(0, 0, out.width, out.height)
      ctx.drawImage(src, border, border, src.width, src.height)
      // Warm gentle sepia wash
      ctx.fillStyle = 'rgba(176, 122, 62, 0.16)'
      ctx.fillRect(border, border, src.width, src.height)
      // Double inner brass border
      ctx.strokeStyle = '#9c6e21'
      ctx.lineWidth = Math.max(3, border * 0.16)
      ctx.strokeRect(border * 0.52, border * 0.52, out.width - border * 1.04, out.height - border * 1.04)
      ctx.strokeStyle = '#cf4f7d'
      ctx.lineWidth = 2
      ctx.strokeRect(border + 6, border + 6, src.width - 12, src.height - 12)
      // Top-right airmail stamp
      const stampR = Math.round(Math.max(42, src.width * 0.044))
      const sx = out.width - border - stampR - 18
      const sy = border + stampR + 18
      ctx.save()
      ctx.translate(sx, sy)
      ctx.rotate(-0.18)
      ctx.fillStyle = 'rgba(245, 230, 204, 0.86)'
      ctx.strokeStyle = '#9c3d5e'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, stampR, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.font = `700 ${Math.round(stampR * 0.22)}px Georgia, serif`
      ctx.fillStyle = '#7a2c47'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('AIR MAIL', 0, -stampR * 0.22)
      ctx.fillText('BONBON', 0, stampR * 0.08)
      ctx.fillText('ISLE', 0, stampR * 0.34)
      ctx.restore()
      // Bottom-center vintage ribbon caption
      const fs = Math.round(Math.max(16, Math.min(30, src.width * 0.017)))
      ctx.font = `700 ${fs}px Georgia, "Times New Roman", serif`
      const tw = ctx.measureText(fullLabel).width
      const bw = tw + fs * 2.2
      const bh = fs * 2.1
      const bx = (out.width - bw) / 2
      const by = out.height - border - bh - 18
      ctx.fillStyle = 'rgba(245, 230, 204, 0.94)'
      ctx.strokeStyle = '#9c6e21'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect(bx, by, bw, bh, 8)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#4f220d'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(fullLabel, out.width / 2, by + bh / 2 + 1)
    } else {
      out.width = src.width
      out.height = src.height
      ctx.drawImage(src, 0, 0, out.width, out.height)
      const pad = Math.round(Math.max(18, out.width * 0.02))
      const fontSize = Math.round(Math.max(14, Math.min(28, out.width * 0.016)))
      ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`
      const textW = ctx.measureText(fullLabel).width
      const boxW = textW + fontSize * 1.8
      const boxH = fontSize * 2.1
      const bx = out.width - pad - boxW
      const by = out.height - pad - boxH

      ctx.fillStyle = 'rgba(255, 248, 236, 0.92)'
      ctx.strokeStyle = '#cf4f7d'
      ctx.lineWidth = Math.max(2, fontSize * 0.12)
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, boxH, 10)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#4f220d'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(fullLabel, bx + boxW / 2, by + boxH / 2 + 1)
    }

    try {
      const dataUrl = out.toDataURL('image/png')
      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `bonbon-isle-${frame}-${lightingMode}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      playShutterSound()
      setFlashing(true)
      setSaved(true)
    } catch {
      // Ignore tainted canvas errors in restricted browsers
    }
  }

  const activeFrameLabel = FRAMES.find((f) => f.id === frame)?.label ?? 'Classic'

  return (
    <>
      <div className={`choco-postcard-frame choco-postcard-frame--${frame}`} aria-hidden="true">
        <span className="choco-postcard-stamp">{caption}</span>
      </div>
      {flashing && <div className="choco-postcard-flash" aria-hidden="true" />}
      <div className="choco-postcard-bar" role="toolbar" aria-label="Postcard mode controls">
        <button type="button" className="choco-postcard-btn" onClick={cycleFrame} title="Switch postcard frame style">
          Frame: {activeFrameLabel}
        </button>
        <button type="button" className="choco-postcard-btn" onClick={toggleLightingMode} title="Cycle sky mood (G)">
          Sky: {LIGHTING_SHORT_LABELS[lightingMode]}
        </button>
        <button type="button" className="choco-postcard-btn" onClick={handlePose} title="Make your mascot hop & twirl">
          Pose
        </button>
        <button
          type="button"
          className="choco-postcard-btn"
          onClick={() => setHideMascot(!hideMascot)}
          aria-pressed={hideMascot}
        >
          {hideMascot ? 'Show Mascot' : 'Hide Mascot'}
        </button>
        <div className="choco-postcard-zoom" aria-label="Zoom">
          <button
            type="button"
            className="choco-postcard-btn choco-postcard-zoom-btn"
            onClick={() => setFov(fov + 6)}
            disabled={fov >= 72}
            aria-label="Zoom out"
          >
            −
          </button>
          <span className="choco-postcard-zoom-label">Zoom</span>
          <button
            type="button"
            className="choco-postcard-btn choco-postcard-zoom-btn"
            onClick={() => setFov(fov - 6)}
            disabled={fov <= 24}
            aria-label="Zoom in"
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="choco-postcard-btn choco-postcard-btn--primary"
          onClick={handleSnapshot}
        >
          {saved ? 'Saved!' : 'Save Snapshot'}
        </button>
        <button type="button" className="choco-postcard-btn" onClick={handleExit}>
          Exit (Esc)
        </button>
      </div>
    </>
  )
}
