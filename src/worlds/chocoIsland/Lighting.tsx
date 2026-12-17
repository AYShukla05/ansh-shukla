import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Vector3, type AmbientLight, type DirectionalLight, type HemisphereLight } from 'three'
import { candy } from './materials/candyPalette'
import { useChocoStore, type LightingMode } from './chocoStore'
import { characterState } from './characterState'
import { cameraModeState } from './cameraMode'

interface LightPreset {
  hemiSky: Color
  hemiGround: Color
  hemiIntensity: number
  ambientIntensity: number
  keyColor: Color
  keyDir: Vector3
  keyIntensity: number
  fillColor: Color
  fillPos: Vector3
  fillIntensity: number
  rimColor: Color
  rimPos: Vector3
  rimIntensity: number
}

const PRESETS: Record<LightingMode, LightPreset> = {
  morning: {
    hemiSky: new Color(candy.hemiSky),
    hemiGround: new Color(candy.groundBounce),
    hemiIntensity: 0.62,
    ambientIntensity: 0.32,
    keyColor: new Color(candy.sunGold),
    keyDir: new Vector3(185, 205, -55).normalize(),
    keyIntensity: 2.25,
    fillColor: new Color(candy.fill),
    fillPos: new Vector3(-150, 96, -140),
    fillIntensity: 0.4,
    rimColor: new Color(candy.skyRim),
    rimPos: new Vector3(-70, 48, 205),
    rimIntensity: 0.5,
  },
  golden: {
    hemiSky: new Color(candy.goldenHemiSky),
    hemiGround: new Color(candy.goldenGroundBounce),
    hemiIntensity: 0.68,
    ambientIntensity: 0.34,
    keyColor: new Color(candy.goldenSun),
    keyDir: new Vector3(-160, 92, -145).normalize(),
    keyIntensity: 2.4,
    fillColor: new Color(candy.goldenFill),
    fillPos: new Vector3(150, 108, 120),
    fillIntensity: 0.48,
    rimColor: new Color(candy.goldenRim),
    rimPos: new Vector3(85, 58, 195),
    rimIntensity: 0.62,
  },
  twilight: {
    hemiSky: new Color(candy.twilightHemiSky),
    hemiGround: new Color(candy.twilightGroundBounce),
    hemiIntensity: 0.58,
    ambientIntensity: 0.28,
    keyColor: new Color(candy.twilightMoon),
    keyDir: new Vector3(165, 195, 110).normalize(),
    keyIntensity: 1.45,
    fillColor: new Color(candy.twilightFill),
    fillPos: new Vector3(-140, 110, -130),
    fillIntensity: 0.42,
    rimColor: new Color(candy.twilightRim),
    rimPos: new Vector3(-95, 65, -180),
    rimIntensity: 0.68,
  },
}

const KEY_DIST = 280
const WALK_SHADOW_EXTENT = 115
const AERIAL_SHADOW_EXTENT = 300

function weightsFor(mode: LightingMode): [number, number, number] {
  if (mode === 'golden') return [0, 1, 0]
  if (mode === 'twilight') return [0, 0, 1]
  return [1, 0, 0]
}

const _dir = new Vector3()
const _col = new Color()

/** Scene lighting with smooth 3-way blending (morning / golden / twilight),
 *  initialized from persisted state (no reload flash), and a texel-snapped
 *  player-following directional shadow frustum for crisp nearby shadows. */
export function Lighting({ lowPerf = false, isMobile = false }: { lowPerf?: boolean; isMobile?: boolean }) {
  const { scene } = useThree()
  const hemiRef = useRef<HemisphereLight>(null)
  const ambientRef = useRef<AmbientLight>(null)
  const keyRef = useRef<DirectionalLight>(null)
  const fillRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)

  const initialMode = useMemo(() => useChocoStore.getState().lightingMode, [])
  const initPreset = PRESETS[initialMode]
  const weightsRef = useRef<[number, number, number]>(weightsFor(initialMode))
  const extentRef = useRef(WALK_SHADOW_EXTENT)

  const shadowSize = isMobile ? 1024 : 2048
  const castShadows = !lowPerf && !isMobile

  useEffect(() => {
    const key = keyRef.current
    if (!key) return
    scene.add(key.target)
    return () => {
      scene.remove(key.target)
    }
  }, [scene])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = weightsFor(useChocoStore.getState().lightingMode)
    const w = weightsRef.current
    const alpha = 1 - Math.exp(-3.0 * dt)
    let changed = false
    for (let i = 0; i < 3; i++) {
      if (w[i] !== target[i]) {
        let next = w[i] + (target[i] - w[i]) * alpha
        if (Math.abs(target[i] - next) < 0.001) next = target[i]
        w[i] = next
        changed = true
      }
    }

    const [wm, wg, wt] = w
    const pm = PRESETS.morning
    const pg = PRESETS.golden
    const pt = PRESETS.twilight

    if (changed) {
      if (hemiRef.current) {
        _col.setRGB(
          pm.hemiSky.r * wm + pg.hemiSky.r * wg + pt.hemiSky.r * wt,
          pm.hemiSky.g * wm + pg.hemiSky.g * wg + pt.hemiSky.g * wt,
          pm.hemiSky.b * wm + pg.hemiSky.b * wg + pt.hemiSky.b * wt,
        )
        hemiRef.current.color.copy(_col)
        hemiRef.current.groundColor.setRGB(
          pm.hemiGround.r * wm + pg.hemiGround.r * wg + pt.hemiGround.r * wt,
          pm.hemiGround.g * wm + pg.hemiGround.g * wg + pt.hemiGround.g * wt,
          pm.hemiGround.b * wm + pg.hemiGround.b * wg + pt.hemiGround.b * wt,
        )
        hemiRef.current.intensity =
          pm.hemiIntensity * wm + pg.hemiIntensity * wg + pt.hemiIntensity * wt
      }
      if (ambientRef.current) {
        ambientRef.current.color.setRGB(
          pm.hemiSky.r * wm + pg.hemiSky.r * wg + pt.hemiSky.r * wt,
          pm.hemiSky.g * wm + pg.hemiSky.g * wg + pt.hemiSky.g * wt,
          pm.hemiSky.b * wm + pg.hemiSky.b * wg + pt.hemiSky.b * wt,
        )
        ambientRef.current.intensity =
          pm.ambientIntensity * wm + pg.ambientIntensity * wg + pt.ambientIntensity * wt
      }
      if (keyRef.current) {
        keyRef.current.color.setRGB(
          pm.keyColor.r * wm + pg.keyColor.r * wg + pt.keyColor.r * wt,
          pm.keyColor.g * wm + pg.keyColor.g * wg + pt.keyColor.g * wt,
          pm.keyColor.b * wm + pg.keyColor.b * wg + pt.keyColor.b * wt,
        )
        keyRef.current.intensity =
          pm.keyIntensity * wm + pg.keyIntensity * wg + pt.keyIntensity * wt
      }
      if (fillRef.current) {
        fillRef.current.color.setRGB(
          pm.fillColor.r * wm + pg.fillColor.r * wg + pt.fillColor.r * wt,
          pm.fillColor.g * wm + pg.fillColor.g * wg + pt.fillColor.g * wt,
          pm.fillColor.b * wm + pg.fillColor.b * wg + pt.fillColor.b * wt,
        )
        fillRef.current.position.set(
          pm.fillPos.x * wm + pg.fillPos.x * wg + pt.fillPos.x * wt,
          pm.fillPos.y * wm + pg.fillPos.y * wg + pt.fillPos.y * wt,
          pm.fillPos.z * wm + pg.fillPos.z * wg + pt.fillPos.z * wt,
        )
        fillRef.current.intensity =
          pm.fillIntensity * wm + pg.fillIntensity * wg + pt.fillIntensity * wt
      }
      if (rimRef.current) {
        rimRef.current.color.setRGB(
          pm.rimColor.r * wm + pg.rimColor.r * wg + pt.rimColor.r * wt,
          pm.rimColor.g * wm + pg.rimColor.g * wg + pt.rimColor.g * wt,
          pm.rimColor.b * wm + pg.rimColor.b * wg + pt.rimColor.b * wt,
        )
        rimRef.current.position.set(
          pm.rimPos.x * wm + pg.rimPos.x * wg + pt.rimPos.x * wt,
          pm.rimPos.y * wm + pg.rimPos.y * wg + pt.rimPos.y * wt,
          pm.rimPos.z * wm + pg.rimPos.z * wg + pt.rimPos.z * wt,
        )
        rimRef.current.intensity =
          pm.rimIntensity * wm + pg.rimIntensity * wg + pt.rimIntensity * wt
      }
    }

    // Keep the directional shadow box tightly centered around the player
    // (snapped to shadow texels to prevent swimming) and expand in top-down view.
    const key = keyRef.current
    if (key) {
      const isAerial = cameraModeState.mode === 'topdown'
      const targetExtent = isAerial ? AERIAL_SHADOW_EXTENT : WALK_SHADOW_EXTENT
      if (Math.abs(extentRef.current - targetExtent) > 0.5) {
        extentRef.current += (targetExtent - extentRef.current) * (1 - Math.exp(-3.5 * dt))
        if (Math.abs(extentRef.current - targetExtent) <= 0.5) extentRef.current = targetExtent
        const ext = extentRef.current
        key.shadow.camera.left = -ext
        key.shadow.camera.right = ext
        key.shadow.camera.top = ext
        key.shadow.camera.bottom = -ext
        key.shadow.camera.updateProjectionMatrix()
      }

      _dir
        .set(
          pm.keyDir.x * wm + pg.keyDir.x * wg + pt.keyDir.x * wt,
          pm.keyDir.y * wm + pg.keyDir.y * wg + pt.keyDir.y * wt,
          pm.keyDir.z * wm + pg.keyDir.z * wg + pt.keyDir.z * wt,
        )
        .normalize()

      const px = isAerial ? 0 : characterState.position.x
      const py = isAerial ? 20 : characterState.position.y
      const pz = isAerial ? 0 : characterState.position.z
      const texel = (extentRef.current * 2) / shadowSize
      const sx = castShadows ? Math.round(px / texel) * texel : px
      const sy = castShadows ? Math.round(py / texel) * texel : py
      const sz = castShadows ? Math.round(pz / texel) * texel : pz

      key.target.position.set(sx, sy, sz)
      key.position.set(sx + _dir.x * KEY_DIST, sy + _dir.y * KEY_DIST, sz + _dir.z * KEY_DIST)
      key.target.updateMatrixWorld()
    }
  })

  return (
    <>
      <hemisphereLight
        ref={hemiRef}
        args={[initPreset.hemiSky, initPreset.hemiGround, initPreset.hemiIntensity]}
      />
      <ambientLight ref={ambientRef} intensity={initPreset.ambientIntensity} color={initPreset.hemiSky} />
      <directionalLight
        ref={keyRef}
        position={[
          initPreset.keyDir.x * KEY_DIST,
          initPreset.keyDir.y * KEY_DIST,
          initPreset.keyDir.z * KEY_DIST,
        ]}
        intensity={initPreset.keyIntensity}
        color={initPreset.keyColor}
        castShadow={castShadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-WALK_SHADOW_EXTENT}
        shadow-camera-right={WALK_SHADOW_EXTENT}
        shadow-camera-top={WALK_SHADOW_EXTENT}
        shadow-camera-bottom={-WALK_SHADOW_EXTENT}
        shadow-camera-near={10}
        shadow-camera-far={720}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />
      <directionalLight
        ref={fillRef}
        position={[initPreset.fillPos.x, initPreset.fillPos.y, initPreset.fillPos.z]}
        intensity={initPreset.fillIntensity}
        color={initPreset.fillColor}
      />
      <directionalLight
        ref={rimRef}
        position={[initPreset.rimPos.x, initPreset.rimPos.y, initPreset.rimPos.z]}
        intensity={initPreset.rimIntensity}
        color={initPreset.rimColor}
      />
    </>
  )
}
