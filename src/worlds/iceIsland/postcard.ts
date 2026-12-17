import { useIceShowcaseStore } from './iceShowcaseState'
import { isPenguinAtSummit } from './penguinState'

/** Captures the active Ice Island WebGL canvas onto a subtly stamped expedition postcard PNG and downloads it. */
export function captureExpeditionPostcard(): void {
  const srcCanvas = document.querySelector('canvas')
  if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) return

  const out = document.createElement('canvas')
  out.width = srcCanvas.width
  out.height = srcCanvas.height
  const ctx = out.getContext('2d')
  if (!ctx) return

  ctx.drawImage(srcCanvas, 0, 0)

  const w = out.width
  const h = out.height
  const pad = Math.max(18, Math.round(Math.min(w, h) * 0.028))

  // Clean delicate hairline framing + bottom-left expedition postcard stamp
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)'
  ctx.lineWidth = Math.max(2, Math.round(pad * 0.12))
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2)

  const { liveWeather, skyMood } = useIceShowcaseStore.getState()
  const atSummit = isPenguinAtSummit()
  const fontSize = Math.max(13, Math.round(h * 0.019))
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`

  const title = atSummit ? 'SOUTHERN ALPS SUMMIT · AURORA ISLE' : 'AURORA ISLE · POLAR EXPEDITION'
  const detailParts = [
    skyMood === 'alpenglow' ? 'Alpenglow' : 'Aurora Polar Night',
    liveWeather ? `${Math.round(liveWeather.tempC)}°C · Mt Cook ${Math.round(liveWeather.windKmh)} km/h` : null,
  ].filter(Boolean)
  const subtitle = detailParts.join(' · ')

  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(4, 14, 34, 0.62)'
  const boxW = Math.min(w - pad * 3, Math.max(ctx.measureText(title).width, ctx.measureText(subtitle).width) + pad * 1.4)
  const boxH = fontSize * 2.9 + pad * 0.6
  const bx = pad * 1.5
  const by = h - pad * 1.5 - boxH
  ctx.beginPath()
  ctx.roundRect(bx, by, boxW, boxH, 10)
  ctx.fill()

  ctx.fillStyle = '#f0f9ff'
  ctx.fillText(title, bx + pad * 0.7, by + fontSize * 1.35)
  ctx.font = `600 ${Math.round(fontSize * 0.82)}px ui-monospace, monospace`
  ctx.fillStyle = '#7dd3fc'
  ctx.fillText(subtitle, bx + pad * 0.7, by + fontSize * 2.5)

  const link = document.createElement('a')
  link.download = `aurora-isle-postcard-${Date.now()}.png`
  link.href = out.toDataURL('image/png')
  link.click()

  useIceShowcaseStore.getState().setDescentToast('Expedition Postcard Saved ✓')
}
