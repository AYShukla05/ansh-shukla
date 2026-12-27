import { useGameStore } from '../../store/useGameStore'
import { districts } from './districtLayout'
import { RIDE_MODE_LABELS, useRoyalStore, WEATHER_MOOD_LABELS } from './royalStore'

/** Captures the 3D scene and stamps an editorial travel-postcard frame & caption band. */
export function captureRoyalPostcard(): void {
  const src = document.querySelector('canvas')
  if (!src) return
  try {
    const out = document.createElement('canvas')
    out.width = src.width
    out.height = src.height
    const ctx = out.getContext('2d')
    if (!ctx) return

    ctx.drawImage(src, 0, 0)

    const store = useRoyalStore.getState()
    const nearId = useGameStore.getState().nearBuildingId
    const nearDistrict = nearId ? districts.find((d) => d.id === nearId) : undefined
    const title =
      store.followTrain
        ? 'Himalayan Toy Train Viaduct'
        : store.activeVista?.title ?? nearDistrict?.landmark ?? 'Royal India · Subcontinent Panorama'
    const region =
      store.followTrain
        ? 'Darjeeling & Shimla Foothills'
        : store.activeVista?.region ?? nearDistrict?.region ?? 'Incredible India · Interactive World'
    const meta = `${WEATHER_MOOD_LABELS[store.weatherMood]} · ${RIDE_MODE_LABELS[store.rideMode]}`

    // Subtle thin gold inner heritage postcard border
    const inset = Math.max(10, Math.round(out.width * 0.012))
    ctx.strokeStyle = 'rgba(244, 199, 92, 0.45)'
    ctx.lineWidth = Math.max(1.5, Math.round(out.width * 0.0018))
    ctx.strokeRect(inset, inset, out.width - inset * 2, out.height - inset * 2)

    // Minimal circular stamp badge top-right
    const stampR = Math.max(26, Math.round(out.height * 0.048))
    const sx = out.width - inset - stampR - 14
    const sy = inset + stampR + 14
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(-0.18)
    ctx.strokeStyle = 'rgba(244, 199, 92, 0.85)'
    ctx.fillStyle = 'rgba(28, 16, 12, 0.56)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, stampR, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, stampR * 0.82, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#f4c75c'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${Math.max(8, Math.round(stampR * 0.24))}px system-ui, sans-serif`
    ctx.fillText('POSTCARD', 0, -stampR * 0.2)
    ctx.fillStyle = '#fff8eb'
    ctx.font = `600 ${Math.max(7, Math.round(stampR * 0.2))}px system-ui, sans-serif`
    ctx.fillText('INDIA', 0, stampR * 0.2)
    ctx.restore()

    // Editorial bottom caption gradient band
    const bandH = Math.max(60, Math.round(out.height * 0.095))
    const grad = ctx.createLinearGradient(0, out.height - bandH * 1.5, 0, out.height)
    grad.addColorStop(0, 'rgba(20, 12, 9, 0)')
    grad.addColorStop(0.55, 'rgba(20, 12, 9, 0.78)')
    grad.addColorStop(1, 'rgba(20, 12, 9, 0.94)')
    ctx.fillStyle = grad
    ctx.fillRect(0, out.height - bandH * 1.5, out.width, bandH * 1.5)

    const padX = Math.max(24, Math.round(out.width * 0.026))
    const baseY = out.height - Math.max(20, Math.round(bandH * 0.28))
    ctx.fillStyle = '#f4c75c'
    ctx.textAlign = 'left'
    ctx.font = `700 ${Math.max(11, Math.round(bandH * 0.19))}px system-ui, sans-serif`
    ctx.textBaseline = 'bottom'
    ctx.fillText(`GREETINGS FROM ${region.toUpperCase()}`, padX, baseY - Math.round(bandH * 0.34))

    ctx.fillStyle = '#fff8eb'
    ctx.font = `700 ${Math.max(17, Math.round(bandH * 0.31))}px Georgia, serif`
    ctx.fillText(title, padX, baseY)

    const siteLabel =
      typeof window !== 'undefined' && window.location?.host ? window.location.host : 'ansh-shukla.dev'
    ctx.textAlign = 'right'
    ctx.fillStyle = '#eadbc6'
    ctx.font = `600 ${Math.max(11, Math.round(bandH * 0.2))}px system-ui, sans-serif`
    ctx.fillText(`ANSH SHUKLA  ·  ${siteLabel}  ·  ${meta}`, out.width - padX, baseY)

    const link = document.createElement('a')
    link.download = `royal-india-postcard-${store.weatherMood}.png`
    link.href = out.toDataURL('image/png')
    link.click()
  } catch {
    // Ignore taint or restricted-context snapshot failures
  }
}
