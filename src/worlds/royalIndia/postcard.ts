import { useGameStore } from '../../store/useGameStore'
import { districts } from './districtLayout'
import { RIDE_MODE_LABELS, useRoyalStore, WEATHER_MOOD_LABELS } from './royalStore'

/** Captures the 3D scene and stamps a clean heritage travel-postcard caption band. */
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
        : store.activeVista?.title ?? nearDistrict?.landmark ?? 'Grand India · Sacred Courtyard'
    const region =
      store.followTrain
        ? 'Darjeeling & Shimla Foothills'
        : store.activeVista?.region ?? nearDistrict?.region ?? 'Subcontinent Panorama'
    const meta = `${WEATHER_MOOD_LABELS[store.weatherMood]} · ${RIDE_MODE_LABELS[store.rideMode]}`

    const bandH = Math.max(54, Math.round(out.height * 0.085))
    const grad = ctx.createLinearGradient(0, out.height - bandH * 1.4, 0, out.height)
    grad.addColorStop(0, 'rgba(24, 14, 11, 0)')
    grad.addColorStop(0.55, 'rgba(24, 14, 11, 0.78)')
    grad.addColorStop(1, 'rgba(24, 14, 11, 0.92)')
    ctx.fillStyle = grad
    ctx.fillRect(0, out.height - bandH * 1.4, out.width, bandH * 1.4)

    const padX = Math.max(22, Math.round(out.width * 0.025))
    const baseY = out.height - Math.max(18, Math.round(bandH * 0.28))
    ctx.fillStyle = '#f4c75c'
    ctx.font = `700 ${Math.max(11, Math.round(bandH * 0.2))}px system-ui, sans-serif`
    ctx.textBaseline = 'bottom'
    ctx.fillText(region.toUpperCase(), padX, baseY - Math.round(bandH * 0.34))

    ctx.fillStyle = '#fff8eb'
    ctx.font = `700 ${Math.max(16, Math.round(bandH * 0.32))}px system-ui, sans-serif`
    ctx.fillText(title, padX, baseY)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#eadbc6'
    ctx.font = `600 ${Math.max(12, Math.round(bandH * 0.22))}px system-ui, sans-serif`
    ctx.fillText(`GRAND INDIA  ·  ${meta}`, out.width - padX, baseY)

    const link = document.createElement('a')
    link.download = `grand-india-${store.weatherMood}.png`
    link.href = out.toDataURL('image/png')
    link.click()
  } catch {
    // Ignore taint or restricted-context snapshot failures
  }
}
