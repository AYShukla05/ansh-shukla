import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIceShowcaseStore } from '../iceShowcaseState'
import { playTelescopeLockSound, setTelescopeSlewSound } from '../polarAudio'
import {
  BRIGHT_SOUTHERN_STARS,
  OBSERVATORY_LAT,
  OBSERVATORY_LON,
  SPACE_TARGETS,
  fetchLiveAuroraKp,
  fetchLiveIssTelemetry,
  fetchNasaSpaceImagery,
  formatLst,
  getIssSkyBearing,
  getLocalSiderealHours,
  getMoonSkyData,
  getTargetEquatorialCoords,
  raDecToAltAz,
  type AuroraKpData,
  type IssTelemetry,
  type NasaImageResult,
} from '../spaceApi'

interface BgStar {
  raHours: number
  decDeg: number
  mag: number
  tint: string
}

// Deterministic 700-star Southern & Equatorial background sky catalog
const STAR_TINTS = ['#e0f2fe', '#bae6fd', '#f8fafc', '#fef3c7', '#fed7aa', '#c7d2fe']
const BG_STARS: BgStar[] = Array.from({ length: 700 }, (_, i) => {
  const h1 = ((Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1 + 1) % 1
  const h2 = ((Math.sin(i * 269.5 + 183.3) * 29183.1) % 1 + 1) % 1
  const h3 = ((Math.sin(i * 419.2 + 71.9) * 19412.7) % 1 + 1) % 1
  return {
    raHours: h1 * 24,
    decDeg: (Math.asin(h2 * 2 - 1) * 180) / Math.PI,
    mag: 1.4 + Math.pow(h3, 1.5) * 4.0,
    tint: STAR_TINTS[i % STAR_TINTS.length],
  }
})

function altAzToVec(altDeg: number, azDeg: number): [number, number, number] {
  const alt = (altDeg * Math.PI) / 180
  const az = (azDeg * Math.PI) / 180
  const ca = Math.cos(alt)
  return [Math.sin(az) * ca, Math.sin(alt), Math.cos(az) * ca]
}

function angularSeparationDeg(alt1: number, az1: number, alt2: number, az2: number): number {
  const v1 = altAzToVec(alt1, az1)
  const v2 = altAzToVec(alt2, az2)
  const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]))
  return (Math.acos(dot) * 180) / Math.PI
}

function normalizeAz(az: number): number {
  return ((az % 360) + 360) % 360
}

function shortestAzDelta(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180
}

function formatCardinal(azDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round(normalizeAz(azDeg) / 45) % 8]
}

interface NasaFeedState {
  query: string
  items: NasaImageResult[]
  error: string | null
}

interface SkyReadout {
  az: number
  alt: number
  zoom: number
  lockedId: string | null
  issLocked: boolean
  nowMs: number
}

function getCarinaInitialAim(): { azimuthDeg: number; altitudeDeg: number } {
  const first = SPACE_TARGETS[0]
  const coords = getTargetEquatorialCoords(first, Date.now())
  if (coords) {
    return raDecToAltAz(coords.raHours, coords.decDeg, Date.now())
  }
  return { altitudeDeg: 45, azimuthDeg: 180 }
}

export function TelescopeModal() {
  const open = useIceShowcaseStore((s) => s.telescopeOpen)
  const setOpen = useIceShowcaseStore((s) => s.setTelescopeOpen)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const keysRef = useRef<Set<string>>(new Set())
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  })
  const slewRef = useRef<{ az: number; alt: number; targetZoom?: number } | null>(null)
  const nudgeRef = useRef<{ dAz: number; dAlt: number }>({ dAz: 0, dAlt: 0 })

  const [readout, setReadout] = useState<SkyReadout>(() => {
    const pos = getCarinaInitialAim()
    return {
      az: pos.azimuthDeg,
      alt: Math.max(8, pos.altitudeDeg),
      zoom: 1.8,
      lockedId: SPACE_TARGETS[0].id,
      issLocked: false,
      nowMs: Date.now(),
    }
  })

  const aimRef = useRef({
    az: readout.az,
    alt: readout.alt,
    zoom: 1.8,
    targetZoom: 1.8,
    velAz: 0,
    velAlt: 0,
  })
  const [iss, setIss] = useState<IssTelemetry | null>(null)
  const [kp, setKp] = useState<AuroraKpData | null>(null)
  const [nasaState, setNasaState] = useState<NasaFeedState | null>(null)
  const [photoIndex, setPhotoIndex] = useState(0)

  const issRef = useRef<IssTelemetry | null>(null)
  const kpRef = useRef<AuroraKpData | null>(null)
  const inLensImgRef = useRef<{ url: string; img: HTMLImageElement; ready: boolean } | null>(null)
  const prevLockKeyRef = useRef<string | null>(null)

  const fetchTelemetryAsync = useCallback((signal?: AbortSignal) => {
    fetchLiveIssTelemetry(signal)
      .then((res) => {
        issRef.current = res
        setIss(res)
      })
      .catch(() => {})

    fetchLiveAuroraKp(signal)
      .then((res) => {
        kpRef.current = res
        setKp(res)
        useIceShowcaseStore.getState().setLiveKpIndex(res.kpIndex)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    fetchTelemetryAsync(controller.signal)
    const id = window.setInterval(() => {
      fetchTelemetryAsync(controller.signal)
    }, 10000)
    return () => {
      controller.abort()
      window.clearInterval(id)
    }
  }, [open, fetchTelemetryAsync])

  const lockedTarget = useMemo(
    () => SPACE_TARGETS.find((t) => t.id === readout.lockedId) ?? null,
    [readout.lockedId],
  )

  // Fetch NASA/JWST imagery whenever locked target changes
  useEffect(() => {
    if (!open || !lockedTarget) return
    const controller = new AbortController()
    const query = lockedTarget.nasaQuery
    fetchNasaSpaceImagery(query, controller.signal)
      .then((items) => {
        setPhotoIndex(0)
        setNasaState({
          query,
          items,
          error: items.length === 0 ? 'No imagery found' : null,
        })
      })
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError') {
          setNasaState({ query, items: [], error: 'NASA feed unavailable' })
        }
      })
    return () => controller.abort()
  }, [open, lockedTarget])

  // Preload active NASA frame for soft circular optical blend inside the eyepiece reticle at >= 3x zoom
  const activePreviewUrl =
    open && lockedTarget && nasaState?.query === lockedTarget.nasaQuery
      ? (nasaState.items[photoIndex]?.imageUrl ?? null)
      : null

  useEffect(() => {
    if (!activePreviewUrl) {
      inLensImgRef.current = null
      return
    }
    if (inLensImgRef.current?.url === activePreviewUrl) return
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const entry = { url: activePreviewUrl, img, ready: false }
    inLensImgRef.current = entry
    img.onload = () => {
      if (!cancelled) entry.ready = true
    }
    img.onerror = () => {
      // Retry without CORS attribute in case upstream host blocks anonymous canvas read
      const fallback = new Image()
      fallback.onload = () => {
        if (!cancelled) {
          entry.img = fallback
          entry.ready = true
        }
      }
      fallback.src = activePreviewUrl
    }
    img.src = activePreviewUrl
    return () => {
      cancelled = true
    }
  }, [activePreviewUrl])

  // Keyboard panning with Arrow keys / WASD and +/- zoom
  useEffect(() => {
    if (!open) return
    const pressed = keysRef.current

    function onKeyDown(e: KeyboardEvent) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        e.stopPropagation()
        pressed.add(e.code)
        slewRef.current = null
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault()
        aimRef.current.targetZoom = Math.min(10, aimRef.current.targetZoom * 1.35)
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault()
        aimRef.current.targetZoom = Math.max(1, aimRef.current.targetZoom / 1.35)
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      pressed.delete(e.code)
    }

    function onWheel(e: WheelEvent) {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.16 : 0.86
      aimRef.current.targetZoom = Math.max(1, Math.min(10, aimRef.current.targetZoom * factor))
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      pressed.clear()
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('wheel', onWheel)
    }
  }, [open])

  // Main 60fps interactive circular eyepiece sky renderer
  useEffect(() => {
    if (!open) return
    let raf = 0
    let lastTime = performance.now()
    let lastReadoutPush = 0

    const render = (nowPerf: number) => {
      const dt = Math.min(0.05, (nowPerf - lastTime) / 1000)
      lastTime = nowPerf
      const aim = aimRef.current
      const keys = keysRef.current

      // Input steering from Arrow keys / WASD / Nudge buttons
      let inAz = nudgeRef.current.dAz
      let inAlt = nudgeRef.current.dAlt
      if (keys.has('ArrowLeft') || keys.has('KeyA')) inAz -= 1
      if (keys.has('ArrowRight') || keys.has('KeyD')) inAz += 1
      if (keys.has('ArrowUp') || keys.has('KeyW')) inAlt += 1
      if (keys.has('ArrowDown') || keys.has('KeyS')) inAlt -= 1

      let slewIntensity = 0
      if (slewRef.current) {
        const dAz = shortestAzDelta(aim.az, slewRef.current.az)
        const dAlt = slewRef.current.alt - aim.alt
        const alpha = 1 - Math.exp(-5.5 * dt)
        aim.az = normalizeAz(aim.az + dAz * alpha)
        aim.alt = Math.max(-5, Math.min(89, aim.alt + dAlt * alpha))
        if (slewRef.current.targetZoom !== undefined) {
          aim.targetZoom = slewRef.current.targetZoom
        }
        slewIntensity = Math.min(1, Math.hypot(dAz, dAlt) / 28)
        if (Math.abs(dAz) < 0.08 && Math.abs(dAlt) < 0.08) {
          aim.az = normalizeAz(slewRef.current.az)
          aim.alt = slewRef.current.alt
          slewRef.current = null
        }
      } else {
        const panSpeed = 48 / Math.sqrt(aim.zoom)
        const targetVelAz = (inAz * panSpeed) / Math.max(0.25, Math.cos((aim.alt * Math.PI) / 180))
        const targetVelAlt = inAlt * panSpeed
        const smooth = 1 - Math.exp(-10 * dt)
        aim.velAz += (targetVelAz - aim.velAz) * smooth
        aim.velAlt += (targetVelAlt - aim.velAlt) * smooth
        aim.az = normalizeAz(aim.az + aim.velAz * dt)
        aim.alt = Math.max(-5, Math.min(89, aim.alt + aim.velAlt * dt))
        const panMag = Math.hypot(aim.velAz * Math.cos((aim.alt * Math.PI) / 180), aim.velAlt)
        slewIntensity = Math.min(1, panMag / Math.max(12, panSpeed * 0.9))
      }
      if (dragRef.current.active) {
        slewIntensity = Math.max(slewIntensity, 0.35)
      }
      setTelescopeSlewSound(slewIntensity)

      aim.zoom += (aim.targetZoom - aim.zoom) * (1 - Math.exp(-8 * dt))

      const nowMs = Date.now()
      const canvas = canvasRef.current
      let closestId: string | null = null
      let closestSep = Infinity
      let issSep = Infinity

      // Evaluate target lock distance using live planetary/lunar ephemeris + fixed deep-sky catalog
      const lockRadius = Math.max(3.5, 10.5 / Math.sqrt(aim.zoom))
      const projectedTargets = SPACE_TARGETS.map((t) => {
        const coords = getTargetEquatorialCoords(t, nowMs)
        const sky = coords
          ? raDecToAltAz(coords.raHours, coords.decDeg, nowMs)
          : { altitudeDeg: 30, azimuthDeg: 180, cardinal: 'S', visible: true }
        const sep = angularSeparationDeg(aim.alt, aim.az, sky.altitudeDeg, sky.azimuthDeg)
        if (sep < closestSep) {
          closestSep = sep
          closestId = t.id
        }
        return { target: t, sky, sep }
      })

      const activeIss = issRef.current
      const issSky = activeIss ? getIssSkyBearing(activeIss) : null
      if (issSky) {
        issSep = angularSeparationDeg(aim.alt, aim.az, issSky.altitudeDeg, issSky.azimuthDeg)
      }

      const lockedId = closestSep <= lockRadius ? closestId : null
      const issLocked = issSep <= lockRadius
      const nextLockKey = lockedId ?? (issLocked ? 'iss' : null)
      if (nextLockKey && nextLockKey !== prevLockKeyRef.current) {
        playTelescopeLockSound()
      }
      prevLockKeyRef.current = nextLockKey

      if (nowPerf - lastReadoutPush > 75) {
        lastReadoutPush = nowPerf
        setReadout({
          az: aim.az,
          alt: aim.alt,
          zoom: aim.zoom,
          lockedId,
          issLocked,
          nowMs,
        })
      }

      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const rect = canvas.getBoundingClientRect()
        const targetW = Math.max(320, Math.round(rect.width * dpr))
        const targetH = Math.max(320, Math.round(rect.height * dpr))
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW
          canvas.height = targetH
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const w = canvas.width
          const h = canvas.height
          const cx = w / 2
          const cy = h / 2
          const rad = Math.min(cx, cy)

          ctx.clearRect(0, 0, w, h)
          ctx.save()
          ctx.beginPath()
          ctx.arc(cx, cy, rad, 0, Math.PI * 2)
          ctx.clip()

          // Deep polar sky background tint subtly warmer/emerald toward horizon based on live NOAA Kp
          const kpVal = kpRef.current?.kpIndex ?? 2.2
          const fovDeg = 54 / aim.zoom
          const focal = rad / Math.tan(((fovDeg * 0.5) * Math.PI) / 180)

          const grad = ctx.createLinearGradient(0, 0, 0, h)
          grad.addColorStop(0, '#020817')
          grad.addColorStop(0.65, '#06142e')
          grad.addColorStop(1, '#0b2447')
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, w, h)

          // Build camera basis vectors from (aim.az, aim.alt)
          const fwd = altAzToVec(aim.alt, aim.az)
          const azRad = (aim.az * Math.PI) / 180
          const right: [number, number, number] = [Math.cos(azRad), 0, -Math.sin(azRad)]
          const up: [number, number, number] = [
            right[1] * fwd[2] - right[2] * fwd[1],
            right[2] * fwd[0] - right[0] * fwd[2],
            right[0] * fwd[1] - right[1] * fwd[0],
          ]

          const projectVec = (v: [number, number, number]) => {
            const dz = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2]
            if (dz <= 0.08) return null
            const dx = v[0] * right[0] + v[1] * right[1] + v[2] * right[2]
            const dy = v[0] * up[0] + v[1] * up[1] + v[2] * up[2]
            return {
              x: cx + (dx / dz) * focal,
              y: cy - (dy / dz) * focal,
            }
          }

          // Horizon line & compass ticks projected cleanly in 3D sky space
          ctx.strokeStyle = 'rgba(52, 245, 197, 0.35)'
          ctx.lineWidth = 1.5 * dpr
          ctx.beginPath()
          let started = false
          for (let a = 0; a <= 360; a += 4) {
            const hp = projectVec(altAzToVec(0, a))
            if (hp) {
              if (!started) {
                ctx.moveTo(hp.x, hp.y)
                started = true
              } else {
                ctx.lineTo(hp.x, hp.y)
              }
            } else {
              started = false
            }
          }
          ctx.stroke()

          // Subtle Antarctic ocean dark band below 0° altitude
          const horizonSamples = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
          ctx.font = `700 ${11 * dpr}px ui-monospace, monospace`
          ctx.fillStyle = 'rgba(94, 234, 212, 0.72)'
          ctx.textAlign = 'center'
          for (const deg of horizonSamples) {
            const cp = projectVec(altAzToVec(1.6, deg))
            if (cp && Math.hypot(cp.x - cx, cp.y - cy) < rad * 0.94) {
              const label =
                deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : `${deg}°`
              ctx.fillText(label, cp.x, cp.y)
            }
          }

          // Live Aurora Australis horizon curtain band driven by live NOAA Kp index
          const auroraStrength = Math.min(0.42, 0.1 + kpVal * 0.05)
          const auroraTime = nowPerf * 0.001
          for (let band = 0; band < 18; band++) {
            const az = 110 + band * 16 + Math.sin(auroraTime * 0.4 + band) * 5
            const altBase = 6 + Math.sin(auroraTime * 0.7 + band * 0.6) * 2
            const pLow = projectVec(altAzToVec(altBase, az))
            const pHigh = projectVec(altAzToVec(altBase + 16 + kpVal * 2.2, az + 2))
            if (pLow && pHigh) {
              const g = ctx.createLinearGradient(pLow.x, pLow.y, pHigh.x, pHigh.y)
              g.addColorStop(0, `rgba(52, 245, 197, ${auroraStrength})`)
              g.addColorStop(0.55, `rgba(96, 165, 250, ${auroraStrength * 0.65})`)
              g.addColorStop(1, 'rgba(168, 85, 247, 0)')
              ctx.strokeStyle = g
              ctx.lineWidth = (28 + aim.zoom * 10) * dpr
              ctx.beginPath()
              ctx.moveTo(pLow.x, pLow.y)
              ctx.lineTo(pHigh.x, pHigh.y)
              ctx.stroke()
            }
          }

          // Background stars (real Sidereal RA/Dec -> Alt/Az)
          for (let i = 0; i < BG_STARS.length; i++) {
            const st = BG_STARS[i]
            const sky = raDecToAltAz(st.raHours, st.decDeg, nowMs)
            if (sky.altitudeDeg < -2) continue
            const p = projectVec(altAzToVec(sky.altitudeDeg, sky.azimuthDeg))
            if (!p || Math.hypot(p.x - cx, p.y - cy) > rad) continue
            const twinkle = 0.7 + 0.3 * Math.sin(auroraTime * 2.1 + i * 1.7)
            const size = Math.max(0.7, (2.6 - st.mag * 0.36) * Math.min(1.8, Math.sqrt(aim.zoom))) * dpr
            ctx.globalAlpha = twinkle * Math.max(0.28, 1 - (st.mag - 1.5) * 0.16)
            ctx.fillStyle = st.tint
            ctx.beginPath()
            ctx.arc(p.x, p.y, size, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = 1

          // Named Southern Stars & Crux constellation lines
          const cruxScreen: { x: number; y: number }[] = []
          for (const st of BRIGHT_SOUTHERN_STARS) {
            const sky = raDecToAltAz(st.raHours, st.decDeg, nowMs)
            if (sky.altitudeDeg < -2) continue
            const p = projectVec(altAzToVec(sky.altitudeDeg, sky.azimuthDeg))
            if (!p) continue
            if (st.crux) cruxScreen.push(p)
            if (Math.hypot(p.x - cx, p.y - cy) > rad) continue

            const rStar = Math.max(1.8, (3.4 - st.mag * 0.6) * Math.sqrt(aim.zoom * 0.8)) * dpr
            const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rStar * 3.4)
            halo.addColorStop(0, st.tint)
            halo.addColorStop(0.4, 'rgba(186, 230, 253, 0.35)')
            halo.addColorStop(1, 'rgba(186, 230, 253, 0)')
            ctx.fillStyle = halo
            ctx.beginPath()
            ctx.arc(p.x, p.y, rStar * 3.4, 0, Math.PI * 2)
            ctx.fill()

            ctx.font = `600 ${10.5 * dpr}px system-ui, sans-serif`
            ctx.fillStyle = 'rgba(224, 242, 254, 0.88)'
            ctx.textAlign = 'left'
            ctx.fillText(st.name, p.x + rStar * 2 + 4 * dpr, p.y + 3 * dpr)
          }

          if (cruxScreen.length === 4) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)'
            ctx.lineWidth = 1.2 * dpr
            ctx.beginPath()
            ctx.moveTo(cruxScreen[0].x, cruxScreen[0].y)
            ctx.lineTo(cruxScreen[2].x, cruxScreen[2].y)
            ctx.moveTo(cruxScreen[1].x, cruxScreen[1].y)
            ctx.lineTo(cruxScreen[3].x, cruxScreen[3].y)
            ctx.stroke()
          }

          // Deep-Sky & Planetary Catalog Objects (scale visually with optical zoom!)
          for (const { target, sky, sep } of projectedTargets) {
            const p = projectVec(altAzToVec(sky.altitudeDeg, sky.azimuthDeg))
            if (!p || Math.hypot(p.x - cx, p.y - cy) > rad + 40) continue

            const isLocked = sep <= lockRadius && target.id === lockedId
            const objRadius = (target.kind === 'Moon' ? 14 : target.kind === 'Planet' ? 9 : 16) * Math.pow(aim.zoom, 0.72) * dpr

            if (target.kind === 'Planet') {
              // Ringed Saturn glow
              ctx.save()
              ctx.translate(p.x, p.y)
              ctx.rotate(-0.35)
              ctx.strokeStyle = 'rgba(253, 230, 138, 0.75)'
              ctx.lineWidth = Math.max(1.5, objRadius * 0.22)
              ctx.beginPath()
              ctx.ellipse(0, 0, objRadius * 1.9, objRadius * 0.55, 0, 0, Math.PI * 2)
              ctx.stroke()
              ctx.fillStyle = '#fde68a'
              ctx.beginPath()
              ctx.arc(0, 0, objRadius * 0.75, 0, Math.PI * 2)
              ctx.fill()
              ctx.restore()
            } else if (target.kind === 'Moon') {
              const moonG = ctx.createRadialGradient(p.x - objRadius * 0.2, p.y - objRadius * 0.2, 0, p.x, p.y, objRadius)
              moonG.addColorStop(0, '#f8fafc')
              moonG.addColorStop(0.7, '#cbd5e1')
              moonG.addColorStop(1, 'rgba(148, 163, 184, 0)')
              ctx.fillStyle = moonG
              ctx.beginPath()
              ctx.arc(p.x, p.y, objRadius, 0, Math.PI * 2)
              ctx.fill()
            } else {
              const nebColor =
                target.id === 'carina'
                  ? 'rgba(251, 146, 60, 0.62)'
                  : target.id === 'tarantula'
                    ? 'rgba(244, 114, 182, 0.6)'
                    : target.id === 'southern-ring'
                      ? 'rgba(52, 245, 197, 0.6)'
                      : 'rgba(167, 139, 250, 0.58)'
              const nebG = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, objRadius * 1.45)
              nebG.addColorStop(0, '#f0f9ff')
              nebG.addColorStop(0.32, nebColor)
              nebG.addColorStop(1, 'rgba(56, 189, 248, 0)')
              ctx.fillStyle = nebG
              ctx.beginPath()
              ctx.arc(p.x, p.y, objRadius * 1.45, 0, Math.PI * 2)
              ctx.fill()
            }

            // Target bracket & label
            ctx.strokeStyle = isLocked ? '#fbbf24' : 'rgba(56, 189, 248, 0.55)'
            ctx.lineWidth = (isLocked ? 2 : 1.2) * dpr
            ctx.beginPath()
            ctx.arc(p.x, p.y, Math.max(12 * dpr, objRadius * 1.15), 0, Math.PI * 2)
            ctx.stroke()

            ctx.font = `700 ${11 * dpr}px system-ui, sans-serif`
            ctx.fillStyle = isLocked ? '#fde68a' : '#bae6fd'
            ctx.textAlign = 'left'
            ctx.fillText(target.name, p.x + Math.max(16 * dpr, objRadius * 1.25), p.y + 4 * dpr)
          }

          // Live International Space Station marker in the sky
          if (issSky) {
            const pIss = projectVec(altAzToVec(issSky.altitudeDeg, issSky.azimuthDeg))
            if (pIss && Math.hypot(pIss.x - cx, pIss.y - cy) <= rad) {
              const pulse = 1 + 0.25 * Math.sin(auroraTime * 5)
              ctx.strokeStyle = '#34f5c5'
              ctx.lineWidth = 1.8 * dpr
              ctx.beginPath()
              ctx.arc(pIss.x, pIss.y, 11 * pulse * dpr, 0, Math.PI * 2)
              ctx.stroke()
              ctx.fillStyle = '#34f5c5'
              ctx.fillRect(pIss.x - 4 * dpr, pIss.y - 1.5 * dpr, 8 * dpr, 3 * dpr)
              ctx.font = `700 ${10.5 * dpr}px ui-monospace, monospace`
              ctx.fillStyle = '#34f5c5'
              ctx.textAlign = 'left'
              ctx.fillText('ISS · LIVE', pIss.x + 14 * dpr, pIss.y + 4 * dpr)
            }
          }

          // Soft circular NASA optical image blend inside inner reticle when magnified >= 3x
          const lensImg = inLensImgRef.current
          if (lockedId && aim.zoom >= 3.0 && lensImg?.ready) {
            const centerStrength = Math.max(0, 1 - closestSep / Math.max(1.2, lockRadius * 0.72))
            const zoomAlpha = Math.min(1, (aim.zoom - 3.0) / 3.8)
            const blendAlpha = centerStrength * (0.28 + 0.56 * zoomAlpha)
            if (blendAlpha > 0.03) {
              const imgR = rad * 0.295
              ctx.save()
              ctx.beginPath()
              ctx.arc(cx, cy, imgR, 0, Math.PI * 2)
              ctx.clip()
              ctx.globalAlpha = blendAlpha
              const aspect = lensImg.img.naturalWidth > 0 ? lensImg.img.naturalWidth / lensImg.img.naturalHeight : 1
              const drawH = imgR * 2.1
              const drawW = aspect >= 1 ? drawH * aspect : drawH
              ctx.drawImage(lensImg.img, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH)
              // Soft radial feathered edge so optical photo melts cleanly into the deep sky
              const mask = ctx.createRadialGradient(cx, cy, imgR * 0.55, cx, cy, imgR)
              mask.addColorStop(0, 'rgba(2, 8, 23, 0)')
              mask.addColorStop(1, 'rgba(2, 8, 23, 0.96)')
              ctx.globalAlpha = 1
              ctx.fillStyle = mask
              ctx.fillRect(cx - imgR, cy - imgR, imgR * 2, imgR * 2)
              ctx.restore()
            }
          }

          // Brass optical crosshairs & degree rings
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)'
          ctx.lineWidth = 1 * dpr
          ctx.beginPath()
          ctx.arc(cx, cy, rad * 0.32, 0, Math.PI * 2)
          ctx.stroke()

          ctx.strokeStyle = 'rgba(52, 245, 197, 0.42)'
          const gap = 18 * dpr
          ctx.beginPath()
          ctx.moveTo(cx - rad * 0.45, cy)
          ctx.lineTo(cx - gap, cy)
          ctx.moveTo(cx + gap, cy)
          ctx.lineTo(cx + rad * 0.45, cy)
          ctx.moveTo(cx, cy - rad * 0.45)
          ctx.lineTo(cx, cy - gap)
          ctx.moveTo(cx, cy + gap)
          ctx.lineTo(cx, cy + rad * 0.45)
          ctx.stroke()

          // Subtle optical eyepiece inner edge vignette
          const vig = ctx.createRadialGradient(cx, cy, rad * 0.78, cx, cy, rad)
          vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
          vig.addColorStop(1, 'rgba(2, 6, 16, 0.92)')
          ctx.fillStyle = vig
          ctx.fillRect(0, 0, w, h)

          ctx.restore()
        }
      }

      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(raf)
      setTelescopeSlewSound(0)
    }
  }, [open])

  if (!open) return null

  const lst = formatLst(getLocalSiderealHours(readout.nowMs))
  const moonInfo = lockedTarget?.id === 'moon' ? getMoonSkyData(readout.nowMs) : null
  const nasaLoading = Boolean(lockedTarget && nasaState?.query !== lockedTarget.nasaQuery)
  const nasaPhotos = !nasaLoading && nasaState ? nasaState.items : []
  const nasaError = !nasaLoading && nasaState ? nasaState.error : null
  const activePhoto = nasaPhotos[photoIndex] ?? null

  function slewToTarget(targetId: string) {
    const t = SPACE_TARGETS.find((item) => item.id === targetId)
    if (!t) return
    const nowMs = Date.now()
    const coords = getTargetEquatorialCoords(t, nowMs)
    if (!coords) return
    const sky = raDecToAltAz(coords.raHours, coords.decDeg, nowMs)
    slewRef.current = {
      az: sky.azimuthDeg,
      alt: Math.max(-2, sky.altitudeDeg),
      targetZoom: Math.max(aimRef.current.zoom, 2.2),
    }
  }

  function slewToIss() {
    if (!iss) return
    const sky = getIssSkyBearing(iss)
    slewRef.current = {
      az: sky.azimuthDeg,
      alt: sky.altitudeDeg,
      targetZoom: Math.max(aimRef.current.zoom, 2.0),
    }
  }

  function setMagnification(z: number) {
    aimRef.current.targetZoom = z
  }

  return (
    <div
      className="ice-scope-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Live Polar Brass Telescope"
    >
      {/* Top observatory telemetry bezel strip */}
      <div className="ice-scope-topbar">
        <div className="ice-scope-readout">
          <span className="ice-scope-pill">
            AZ {readout.az.toFixed(1)}° {formatCardinal(readout.az)} · ALT {readout.alt >= 0 ? '+' : ''}
            {readout.alt.toFixed(1)}°
          </span>
          <span className="ice-scope-pill">MAG {readout.zoom.toFixed(1)}× · LST {lst}</span>
          {iss && (
            <span className="ice-scope-pill">
              ISS {Math.round(iss.altitudeKm)} km · {Math.round(iss.distanceFromStationKm).toLocaleString()} km
            </span>
          )}
          {kp && (
            <span className="ice-scope-pill">
              NOAA Kp {kp.kpIndex.toFixed(1)} · {kp.activity}
            </span>
          )}
        </div>
        <button type="button" className="ice-discovery-close" onClick={() => setOpen(false)}>
          Exit Eyepiece <kbd>Esc</kbd>
        </button>
      </div>

      {/* Main circular optical eyepiece + locked target NASA feed */}
      <div className="ice-scope-stage">
        <div
          className="ice-scope-bezel"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }
            slewRef.current = null
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return
            const dx = e.clientX - dragRef.current.lastX
            const dy = e.clientY - dragRef.current.lastY
            dragRef.current.lastX = e.clientX
            dragRef.current.lastY = e.clientY
            const degPerPx = 54 / aimRef.current.zoom / Math.max(300, e.currentTarget.clientWidth)
            aimRef.current.az = normalizeAz(aimRef.current.az - dx * degPerPx)
            aimRef.current.alt = Math.max(-5, Math.min(89, aimRef.current.alt + dy * degPerPx))
          }}
          onPointerUp={(e) => {
            dragRef.current.active = false
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId)
            }
          }}
          onPointerCancel={() => {
            dragRef.current.active = false
          }}
        >
          <canvas ref={canvasRef} className="ice-scope-canvas" />
          <div className="ice-scope-ring-label">
            SOUTHERN ALPS OBSERVATORY · {Math.abs(OBSERVATORY_LAT)}°S {OBSERVATORY_LON}°E
          </div>
        </div>

        {/* Locked-target optical NASA / ISS readout (appears cleanly beside the lens, no scrolling) */}
        {(lockedTarget || readout.issLocked) && (
          <aside className="ice-scope-lockcard">
            <div className="ice-scope-lockhead">
              <span className="ice-discovery-code">
                {readout.issLocked && !lockedTarget ? 'LIVE ORBITAL LOCK' : 'NASA OPTICAL RESOLVE'}
              </span>
              {lockedTarget && (
                <button
                  type="button"
                  className="ice-scope-zoomlock"
                  onClick={() => setMagnification(readout.zoom > 4 ? 1.8 : 6.0)}
                >
                  {readout.zoom > 4 ? 'Wide 1.8×' : 'Zoom 6×'}
                </button>
              )}
            </div>

            {lockedTarget ? (
              <>
                <h3>{lockedTarget.name}</h3>
                <div className="ice-scope-sub">
                  {lockedTarget.catalog} · {lockedTarget.distanceText}
                  {moonInfo ? ` · ${moonInfo.phaseName} (${moonInfo.illuminationPct}%)` : ''}
                </div>
                <div className="ice-scope-photobox">
                  {nasaLoading && <span className="ice-nasa-status">Acquiring NASA telemetry…</span>}
                  {!nasaLoading && activePhoto && (
                    <img src={activePhoto.imageUrl} alt={activePhoto.title} loading="lazy" />
                  )}
                  {!nasaLoading && !activePhoto && (
                    <span className="ice-nasa-status">{nasaError ?? lockedTarget.notes}</span>
                  )}
                </div>
                <p className="ice-scope-note">{activePhoto?.description || lockedTarget.notes}</p>
                {nasaPhotos.length > 1 && (
                  <button
                    type="button"
                    className="ice-action-link ice-copy-btn"
                    onClick={() => setPhotoIndex((i) => (i + 1) % nasaPhotos.length)}
                  >
                    Next NASA Frame ({photoIndex + 1}/{nasaPhotos.length})
                  </button>
                )}
              </>
            ) : (
              iss && (
                <>
                  <h3>International Space Station</h3>
                  <div className="ice-scope-sub">
                    Lat {iss.latitude.toFixed(2)}° · Lon {iss.longitude.toFixed(2)}°
                  </div>
                  <p className="ice-scope-note">
                    Orbiting at {Math.round(iss.altitudeKm)} km altitude moving at{' '}
                    {Math.round(iss.velocityKmh).toLocaleString()} km/h ({iss.visibility}),{' '}
                    {Math.round(iss.distanceFromStationKm).toLocaleString()} km from the Southern Alps station.
                  </p>
                </>
              )
            )}
          </aside>
        )}
      </div>

      {/* Bottom single-row GoTo Slews, Magnification & Directional Slew Pad */}
      <div className="ice-scope-dock">
        <div className="ice-scope-slews">
          {SPACE_TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={readout.lockedId === t.id ? 'is-active' : undefined}
              onClick={() => slewToTarget(t.id)}
            >
              {t.name}
            </button>
          ))}
          {iss && (
            <button
              type="button"
              className={readout.issLocked ? 'is-active' : undefined}
              onClick={slewToIss}
            >
              Track ISS
            </button>
          )}
        </div>

        <div className="ice-scope-controls">
          <div className="ice-scope-dpad" aria-label="Telescope Directional Controls">
            <button
              type="button"
              onPointerDown={() => {
                slewRef.current = null
                nudgeRef.current.dAz = -1
              }}
              onPointerUp={() => {
                nudgeRef.current.dAz = 0
              }}
              onPointerLeave={() => {
                nudgeRef.current.dAz = 0
              }}
              title="Pan Left (ArrowLeft)"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => {
                slewRef.current = null
                nudgeRef.current.dAlt = 1
              }}
              onPointerUp={() => {
                nudgeRef.current.dAlt = 0
              }}
              onPointerLeave={() => {
                nudgeRef.current.dAlt = 0
              }}
              title="Tilt Up (ArrowUp)"
            >
              ▲
            </button>
            <button
              type="button"
              onPointerDown={() => {
                slewRef.current = null
                nudgeRef.current.dAlt = -1
              }}
              onPointerUp={() => {
                nudgeRef.current.dAlt = 0
              }}
              onPointerLeave={() => {
                nudgeRef.current.dAlt = 0
              }}
              title="Tilt Down (ArrowDown)"
            >
              ▼
            </button>
            <button
              type="button"
              onPointerDown={() => {
                slewRef.current = null
                nudgeRef.current.dAz = 1
              }}
              onPointerUp={() => {
                nudgeRef.current.dAz = 0
              }}
              onPointerLeave={() => {
                nudgeRef.current.dAz = 0
              }}
              title="Pan Right (ArrowRight)"
            >
              ▶
            </button>
          </div>
          {[1, 3, 8].map((z) => (
            <button
              key={z}
              type="button"
              className={Math.abs(readout.zoom - z) < 0.8 ? 'is-active' : undefined}
              onClick={() => setMagnification(z)}
            >
              {z}×
            </button>
          ))}
        </div>
      </div>

      <div className="ice-scope-hint">
        Arrow Keys / Drag to slew sky · Scroll or +/- to zoom · Click a target to auto-lock
      </div>
    </div>
  )
}
