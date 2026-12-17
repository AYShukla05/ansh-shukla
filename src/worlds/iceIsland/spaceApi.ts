export const OBSERVATORY_LAT = -74.7 // Southern Polar / McMurdo-adjacent Southern Alps
export const OBSERVATORY_LON = 164.1

export interface SpaceTarget {
  id: string
  name: string
  catalog: string
  kind: 'Nebula' | 'Cluster' | 'Galaxy Core' | 'Planet' | 'Moon'
  raHours: number | null // J2000 Right Ascension in hours (null for moving solar-system bodies)
  decDeg: number | null  // J2000 Declination in degrees
  distanceText: string
  nasaQuery: string
  notes: string
}

export const SPACE_TARGETS: SpaceTarget[] = [
  {
    id: 'carina',
    name: 'Carina Nebula',
    catalog: 'NGC 3372',
    kind: 'Nebula',
    raHours: 10.75,
    decDeg: -59.87,
    distanceText: '8,500 light-years',
    nasaQuery: 'Carina Nebula Webb',
    notes: 'A colossal star-forming cliff of cosmic dust & ultraviolet cavities, circumpolar from the Southern Hemisphere.',
  },
  {
    id: 'tarantula',
    name: 'Tarantula Nebula',
    catalog: '30 Doradus · LMC',
    kind: 'Nebula',
    raHours: 5.64,
    decDeg: -69.1,
    distanceText: '161,000 light-years',
    nasaQuery: 'Tarantula Nebula Webb',
    notes: 'The largest, most luminous star-forming region in the Local Group inside the Large Magellanic Cloud.',
  },
  {
    id: 'crux',
    name: 'Jewel Box & Crux',
    catalog: 'NGC 4755 · Southern Cross',
    kind: 'Cluster',
    raHours: 12.89,
    decDeg: -60.37,
    distanceText: '6,440 light-years',
    nasaQuery: 'Jewel Box Cluster Hubble',
    notes: 'Embedded beside Mimosa in the Southern Cross, glowing with sapphire blue supergiants and a ruby red center.',
  },
  {
    id: 'southern-ring',
    name: 'Southern Ring Nebula',
    catalog: 'NGC 3132',
    kind: 'Nebula',
    raHours: 10.12,
    decDeg: -40.44,
    distanceText: '2,500 light-years',
    nasaQuery: 'Southern Ring Nebula Webb',
    notes: 'Expanding shells of gas sculpted by a binary star system in Vela, high in the Antarctic winter sky.',
  },
  {
    id: 'sagittarius',
    name: 'Milky Way Galactic Core',
    catalog: 'Sagittarius A*',
    kind: 'Galaxy Core',
    raHours: 17.76,
    decDeg: -29.01,
    distanceText: '26,670 light-years',
    nasaQuery: 'Galactic Center Milky Way Webb',
    notes: 'Dense stellar clouds and glowing ionized filaments framing the supermassive black hole at our galaxy center.',
  },
  {
    id: 'saturn',
    name: 'Saturn & Ring System',
    catalog: 'Outer Planet',
    kind: 'Planet',
    raHours: null,
    decDeg: null,
    distanceText: '~1.4 billion km',
    nasaQuery: 'Saturn rings Hubble',
    notes: 'Icy ring spokes and seasonal polar hexagon winds resolved cleanly by Hubble Space Telescope optics.',
  },
  {
    id: 'moon',
    name: 'Lunar South Pole',
    catalog: 'Shackleton Crater',
    kind: 'Moon',
    raHours: null,
    decDeg: null,
    distanceText: '~384,400 km',
    nasaQuery: 'Lunar South Pole Shackleton LRO',
    notes: 'Permanently shadowed polar craters holding ancient water-ice deposits imaged by NASA Lunar Reconnaissance Orbiter.',
  },
]

export interface SkyStar {
  name: string
  raHours: number
  decDeg: number
  mag: number
  tint: string
  crux?: boolean
}

export const BRIGHT_SOUTHERN_STARS: SkyStar[] = [
  { name: 'Acrux', raHours: 12.443, decDeg: -63.1, mag: 0.76, tint: '#bae6fd', crux: true },
  { name: 'Mimosa', raHours: 12.795, decDeg: -59.69, mag: 1.25, tint: '#e0f2fe', crux: true },
  { name: 'Gacrux', raHours: 12.519, decDeg: -57.11, mag: 1.64, tint: '#fed7aa', crux: true },
  { name: 'Imai', raHours: 12.252, decDeg: -58.75, mag: 2.79, tint: '#bae6fd', crux: true },
  { name: 'Alpha Cen', raHours: 14.66, decDeg: -60.83, mag: -0.01, tint: '#fef08a' },
  { name: 'Hadar', raHours: 14.064, decDeg: -60.37, mag: 0.61, tint: '#bae6fd' },
  { name: 'Canopus', raHours: 6.399, decDeg: -52.7, mag: -0.74, tint: '#f8fafc' },
  { name: 'Sirius', raHours: 6.752, decDeg: -16.72, mag: -1.46, tint: '#e0f2fe' },
  { name: 'Achernar', raHours: 1.629, decDeg: -57.24, mag: 0.46, tint: '#bae6fd' },
  { name: 'Fomalhaut', raHours: 22.961, decDeg: -29.62, mag: 1.16, tint: '#f0f9ff' },
  { name: 'Antares', raHours: 16.49, decDeg: -26.43, mag: 0.96, tint: '#fda4af' },
  { name: 'Rigel', raHours: 5.242, decDeg: -8.2, mag: 0.13, tint: '#bae6fd' },
  { name: 'Betelgeuse', raHours: 5.919, decDeg: 7.41, mag: 0.5, tint: '#fdba74' },
  { name: 'Peacock', raHours: 20.427, decDeg: -56.74, mag: 1.94, tint: '#bae6fd' },
  { name: 'Miaplacidus', raHours: 9.22, decDeg: -69.72, mag: 1.68, tint: '#e0f2fe' },
  { name: 'Atria', raHours: 16.811, decDeg: -69.03, mag: 1.91, tint: '#fed7aa' },
]

export interface AltAzCoords {
  altitudeDeg: number
  azimuthDeg: number
  cardinal: string
  visible: boolean
}

export function getLocalSiderealHours(dateMs: number, lonDeg = OBSERVATORY_LON): number {
  const jd = dateMs / 86400000 + 2440587.5
  const gmstDeg = 280.46061837 + 360.98564736629 * (jd - 2451545.0)
  const lstDeg = (((gmstDeg + lonDeg) % 360) + 360) % 360
  return lstDeg / 15
}

export function raDecToAltAz(
  raHours: number,
  decDeg: number,
  dateMs: number,
  latDeg = OBSERVATORY_LAT,
  lonDeg = OBSERVATORY_LON,
): AltAzCoords {
  const lstHours = getLocalSiderealHours(dateMs, lonDeg)
  const haRad = ((lstHours - raHours) * 15 * Math.PI) / 180
  const decRad = (decDeg * Math.PI) / 180
  const latRad = (latDeg * Math.PI) / 180

  const sinAlt = Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(haRad)
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)))
  const cosAlt = Math.cos(altRad)

  let azDeg = 0
  if (Math.abs(cosAlt) > 1e-5) {
    const cosAz = (Math.sin(decRad) - Math.sin(altRad) * Math.sin(latRad)) / (cosAlt * Math.cos(latRad))
    const sinAz = (-Math.cos(decRad) * Math.sin(haRad)) / cosAlt
    azDeg = (((Math.atan2(sinAz, Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI) % 360 + 360) % 360
  }

  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const cardinal = dirs[Math.round(azDeg / 45) % 8]
  const altitudeDeg = (altRad * 180) / Math.PI
  return { altitudeDeg, azimuthDeg: azDeg, cardinal, visible: altitudeDeg > 0 }
}

const DEG2RAD = Math.PI / 180
const RAD2DEG = 180 / Math.PI

function eclipticToEquatorial(lonDeg: number, latDeg: number, oblDeg: number): { raHours: number; decDeg: number } {
  const lam = lonDeg * DEG2RAD
  const bet = latDeg * DEG2RAD
  const eps = oblDeg * DEG2RAD
  const sinDec = Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam)
  const decDeg = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD2DEG
  const y = Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps)
  const x = Math.cos(lam)
  const raDeg = ((Math.atan2(y, x) * RAD2DEG) % 360 + 360) % 360
  return { raHours: raDeg / 15, decDeg }
}

export interface MoonSkyData {
  raHours: number
  decDeg: number
  illuminationPct: number
  phaseName: string
}

/** Analytical lunar sky coordinates & illumination percentage computed from live UTC time. */
export function getMoonSkyData(dateMs: number): MoonSkyData {
  const jd = dateMs / 86400000 + 2440587.5
  const d = jd - 2451543.5
  const obl = 23.4393 - 3.563e-7 * d

  // Moon orbital elements
  const N = 125.1228 - 0.0529538083 * d
  const i = 5.1454
  const w = 318.0634 + 0.1643573223 * d
  const a = 60.2666
  const e = 0.0549
  const M = (115.3654 + 13.0649929509 * d) % 360
  const mRad = M * DEG2RAD
  const E = mRad + e * Math.sin(mRad) * (1 + e * Math.cos(mRad))

  const xv = a * (Math.cos(E) - e)
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const v = Math.atan2(yv, xv) * RAD2DEG
  const r = Math.hypot(xv, yv)

  const vw = (v + w) * DEG2RAD
  const nRad = N * DEG2RAD
  const iRad = i * DEG2RAD
  const xh = r * (Math.cos(nRad) * Math.cos(vw) - Math.sin(nRad) * Math.sin(vw) * Math.cos(iRad))
  const yh = r * (Math.sin(nRad) * Math.cos(vw) + Math.cos(nRad) * Math.sin(vw) * Math.cos(iRad))
  const zh = r * Math.sin(vw) * Math.sin(iRad)

  let lon = Math.atan2(yh, xh) * RAD2DEG
  const lat = Math.atan2(zh, Math.hypot(xh, yh)) * RAD2DEG

  // Sun mean longitude & anomaly for perturbations + illumination phase
  const Ms = (356.047 + 0.9856002585 * d) % 360
  const ws = 282.9404 + 4.70935e-5 * d
  const Ls = (ws + Ms) % 360
  const Lm = (N + w + M) % 360
  const D = (Lm - Ls) % 360
  const F = (Lm - N) % 360

  lon +=
    -1.274 * Math.sin((M - 2 * D) * DEG2RAD) +
    0.658 * Math.sin(2 * D * DEG2RAD) -
    0.186 * Math.sin(Ms * DEG2RAD) -
    0.059 * Math.sin((2 * M - 2 * D) * DEG2RAD)
  const latCorr = lat - 0.173 * Math.sin((F - 2 * D) * DEG2RAD)

  const eq = eclipticToEquatorial(lon, latCorr, obl)

  const elongDeg = ((D % 360) + 360) % 360
  const illuminationPct = Math.round(((1 - Math.cos(elongDeg * DEG2RAD)) / 2) * 100)
  const phaseName =
    elongDeg < 22 || elongDeg >= 338
      ? 'New Moon'
      : elongDeg < 68
        ? 'Waxing Crescent'
        : elongDeg < 112
          ? 'First Quarter'
          : elongDeg < 158
            ? 'Waxing Gibbous'
            : elongDeg < 202
              ? 'Full Moon'
              : elongDeg < 248
                ? 'Waning Gibbous'
                : elongDeg < 292
                  ? 'Last Quarter'
                  : 'Waning Crescent'

  return { raHours: eq.raHours, decDeg: eq.decDeg, illuminationPct, phaseName }
}

/** Keplerian heliocentric-to-geocentric coordinates for Saturn from live UTC time. */
export function getSaturnEquatorialCoords(dateMs: number): { raHours: number; decDeg: number } {
  const jd = dateMs / 86400000 + 2440587.5
  const d = jd - 2451543.5
  const obl = 23.4393 - 3.563e-7 * d

  // Earth / Sun heliocentric ecliptic position
  const ws = 282.9404 + 4.70935e-5 * d
  const es = 0.016709 - 1.151e-9 * d
  const Ms = ((356.047 + 0.9856002585 * d) % 360) * DEG2RAD
  const Es = Ms + es * Math.sin(Ms) * (1 + es * Math.cos(Ms))
  const xSun = Math.cos(Es) - es
  const ySun = Math.sqrt(1 - es * es) * Math.sin(Es)
  const lonSun = Math.atan2(ySun, xSun) + ws * DEG2RAD
  const rSun = Math.hypot(xSun, ySun)
  const xs = rSun * Math.cos(lonSun)
  const ys = rSun * Math.sin(lonSun)

  // Saturn orbital elements
  const N = (113.6634 + 2.3898e-5 * d) * DEG2RAD
  const inc = (2.4886 - 1.081e-7 * d) * DEG2RAD
  const w = (339.3939 + 2.97661e-5 * d) * DEG2RAD
  const a = 9.55475
  const e = 0.055546 - 9.499e-9 * d
  const M = ((316.967 + 0.0334442282 * d) % 360) * DEG2RAD
  let E = M + e * Math.sin(M)
  for (let k = 0; k < 3; k++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
  }

  const xv = a * (Math.cos(E) - e)
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const v = Math.atan2(yv, xv)
  const r = Math.hypot(xv, yv)
  const vw = v + w

  const xh = r * (Math.cos(N) * Math.cos(vw) - Math.sin(N) * Math.sin(vw) * Math.cos(inc))
  const yh = r * (Math.sin(N) * Math.cos(vw) + Math.cos(N) * Math.sin(vw) * Math.cos(inc))
  const zh = r * Math.sin(vw) * Math.sin(inc)

  // Geocentric ecliptic (Earth is at -xs, -ys relative to Sun, so Saturn - Earth = planet + sun vector)
  const gx = xh + xs
  const gy = yh + ys
  const gz = zh
  const lonGeo = Math.atan2(gy, gx) * RAD2DEG
  const latGeo = Math.atan2(gz, Math.hypot(gx, gy)) * RAD2DEG

  return eclipticToEquatorial(lonGeo, latGeo, obl)
}

export function getTargetEquatorialCoords(
  target: SpaceTarget,
  dateMs: number,
): { raHours: number; decDeg: number } | null {
  if (target.id === 'moon') {
    const m = getMoonSkyData(dateMs)
    return { raHours: m.raHours, decDeg: m.decDeg }
  }
  if (target.id === 'saturn') {
    return getSaturnEquatorialCoords(dateMs)
  }
  if (target.raHours !== null && target.decDeg !== null) {
    return { raHours: target.raHours, decDeg: target.decDeg }
  }
  return null
}

export function formatLst(lstHours: number): string {
  const h = Math.floor(lstHours)
  const m = Math.floor((lstHours - h) * 60)
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`
}

export interface IssTelemetry {
  latitude: number
  longitude: number
  altitudeKm: number
  velocityKmh: number
  visibility: string
  distanceFromStationKm: number
  timestamp: number
}

export interface AuroraKpData {
  kpIndex: number
  timeTag: string
  activity: string
}

export interface NasaImageResult {
  nasaId: string
  title: string
  imageUrl: string
  center: string
  dateCreated: string
  description: string
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function getIssSkyBearing(iss: IssTelemetry): { azimuthDeg: number; altitudeDeg: number; cardinal: string } {
  const dLon = ((iss.longitude - OBSERVATORY_LON) * Math.PI) / 180
  const lat1 = (OBSERVATORY_LAT * Math.PI) / 180
  const lat2 = (iss.latitude * Math.PI) / 180
  const y = Math.sin(dLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)
  const azimuthDeg = (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360
  // Approximate apparent horizon elevation for an orbital shell at 420km
  const arcRad = iss.distanceFromStationKm / 6371
  const altitudeDeg = Math.max(
    1.5,
    Math.min(82, ((Math.atan2(iss.altitudeKm - 6371 * (1 - Math.cos(arcRad)), 6371 * Math.sin(arcRad))) * 180) / Math.PI),
  )
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return { azimuthDeg, altitudeDeg, cardinal: dirs[Math.round(azimuthDeg / 45) % 8] }
}

export async function fetchLiveIssTelemetry(signal?: AbortSignal): Promise<IssTelemetry> {
  const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544', { signal })
  if (!res.ok) throw new Error(`ISS API ${res.status}`)
  const data = await res.json()
  return {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    altitudeKm: Number(data.altitude),
    velocityKmh: Number(data.velocity),
    visibility: String(data.visibility ?? 'orbiting'),
    distanceFromStationKm: haversineKm(OBSERVATORY_LAT, OBSERVATORY_LON, Number(data.latitude), Number(data.longitude)),
    timestamp: Number(data.timestamp ?? Date.now() / 1000),
  }
}

export async function fetchLiveAuroraKp(signal?: AbortSignal): Promise<AuroraKpData> {
  const res = await fetch('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', { signal })
  if (!res.ok) throw new Error(`NOAA SWPC ${res.status}`)
  const list = (await res.json()) as Array<{ kp_index?: number; estimated_kp?: number; time_tag?: string }>
  const latest = list[list.length - 1]
  const kp = Number(latest?.estimated_kp ?? latest?.kp_index ?? 0)
  const activity =
    kp >= 5 ? 'Geomagnetic Storm' : kp >= 3.5 ? 'Strong Aurora Oval' : kp >= 2 ? 'Active Polar Glow' : 'Quiet Polar Arc'
  return {
    kpIndex: kp,
    timeTag: String(latest?.time_tag ?? ''),
    activity,
  }
}

const nasaCache = new Map<string, NasaImageResult[]>()

export async function fetchNasaSpaceImagery(query: string, signal?: AbortSignal): Promise<NasaImageResult[]> {
  const cached = nasaCache.get(query)
  if (cached) return cached

  const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`NASA API ${res.status}`)
  const payload = await res.json()
  const items = (payload?.collection?.items ?? []) as Array<{
    data?: Array<{
      nasa_id?: string
      title?: string
      center?: string
      date_created?: string
      description?: string
    }>
    links?: Array<{ href?: string; rel?: string; render?: string }>
  }>

  const results: NasaImageResult[] = []
  for (const item of items) {
    const meta = item.data?.[0]
    const imgLink = item.links?.find((l) => l.render === 'image' || l.rel === 'preview') ?? item.links?.[0]
    if (!meta || !imgLink?.href) continue
    const cleanDesc = String(meta.description ?? '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    results.push({
      nasaId: String(meta.nasa_id ?? 'NASA'),
      title: String(meta.title ?? query),
      imageUrl: imgLink.href,
      center: String(meta.center ?? 'NASA'),
      dateCreated: String(meta.date_created ?? '').slice(0, 10),
      description: cleanDesc.slice(0, 280) + (cleanDesc.length > 280 ? '…' : ''),
    })
    if (results.length >= 6) break
  }

  if (results.length > 0) {
    nasaCache.set(query, results)
  }
  return results
}

function describeWmoWeather(code: number): string {
  if (code === 0) return 'Clear Polar Sky'
  if (code <= 3) return 'High Alpine Cloud'
  if (code === 45 || code === 48) return 'Freezing Mist'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow Flurries'
  if (code >= 95) return 'Alpine Squall'
  return 'Crisp Mountain Air'
}

/** Live Open-Meteo telemetry for Aoraki / Mount Cook in the Southern Alps (no API key required). */
export async function fetchSouthernAlpsWeather(
  signal?: AbortSignal,
): Promise<{ tempC: number; windKmh: number; condition: string }> {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=-43.595&longitude=170.141&current=temperature_2m,wind_speed_10m,weather_code&timezone=Pacific%2FAuckland'
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`)
  const payload = await res.json()
  const cur = payload?.current
  const tempC = Number(cur?.temperature_2m)
  const windKmh = Number(cur?.wind_speed_10m)
  const code = Number(cur?.weather_code ?? 0)
  return {
    tempC: Number.isFinite(tempC) ? tempC : -3.5,
    windKmh: Number.isFinite(windKmh) ? windKmh : 18,
    condition: describeWmoWeather(code),
  }
}
