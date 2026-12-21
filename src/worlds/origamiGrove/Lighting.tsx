import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MOOD_PALETTES } from './palette'
import { useOrigamiStore } from './origamiStore'

const tmpSun = new Color()
const tmpSky = new Color()
const tmpGround = new Color()
const tmpRim = new Color()
const tmpFog = new Color()

export function Lighting({ isEco }: { isEco: boolean }) {
  const { gl, scene } = useThree()
  const sunRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  const hemiRef = useRef<HemisphereLight>(null)
  const fogRef = useRef<Fog>(null)

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const envScene = new RoomEnvironment()
    const target = pmrem.fromScene(envScene, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = MOOD_PALETTES[useOrigamiStore.getState().mood].envIntensity
    return () => {
      scene.environment = null
      target.dispose()
      envScene.traverse((obj) => {
        if ('geometry' in obj && obj.geometry && typeof (obj.geometry as { dispose: () => void }).dispose === 'function') {
          (obj.geometry as { dispose: () => void }).dispose()
        }
      })
      pmrem.dispose()
    }
  }, [gl, scene])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const mood = useOrigamiStore.getState().mood
    const p = MOOD_PALETTES[mood]

    tmpSun.set(p.sunColor)
    tmpSky.set(p.hemiSky)
    tmpGround.set(p.hemiGround)
    tmpRim.set(p.rimColor)
    tmpFog.set(p.fogColor)

    if (sunRef.current) {
      sunRef.current.color.lerp(tmpSun, 1 - Math.exp(-7 * dt))
      sunRef.current.intensity = MathUtils.damp(sunRef.current.intensity, p.sunIntensity, 7, dt)
      sunRef.current.position.x = MathUtils.damp(sunRef.current.position.x, p.sunPosition[0], 5.5, dt)
      sunRef.current.position.y = MathUtils.damp(sunRef.current.position.y, p.sunPosition[1], 5.5, dt)
      sunRef.current.position.z = MathUtils.damp(sunRef.current.position.z, p.sunPosition[2], 5.5, dt)
    }
    if (hemiRef.current) {
      hemiRef.current.color.lerp(tmpSky, 1 - Math.exp(-7 * dt))
      hemiRef.current.groundColor.lerp(tmpGround, 1 - Math.exp(-7 * dt))
      hemiRef.current.intensity = MathUtils.damp(hemiRef.current.intensity, p.hemiIntensity, 7, dt)
    }
    if (rimRef.current) {
      rimRef.current.color.lerp(tmpRim, 1 - Math.exp(-7 * dt))
      rimRef.current.intensity = MathUtils.damp(rimRef.current.intensity, p.rimIntensity, 7, dt)
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(tmpFog, 1 - Math.exp(-7 * dt))
      fogRef.current.near = MathUtils.damp(fogRef.current.near, p.fogNear, 6, dt)
      fogRef.current.far = MathUtils.damp(fogRef.current.far, p.fogFar, 6, dt)
    }
    scene.environmentIntensity = MathUtils.damp(scene.environmentIntensity ?? 0.5, p.envIntensity, 6, dt)
  })

  const init = MOOD_PALETTES.morning

  return (
    <>
      <fog ref={fogRef} attach="fog" args={[init.fogColor, init.fogNear, init.fogFar]} />
      <hemisphereLight ref={hemiRef} args={[init.hemiSky, init.hemiGround, init.hemiIntensity]} />
      <directionalLight
        ref={sunRef}
        position={init.sunPosition}
        intensity={init.sunIntensity}
        color={init.sunColor}
        castShadow={!isEco}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-camera-near={15}
        shadow-camera-far={290}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      />
      <directionalLight
        ref={rimRef}
        position={[-75, 45, -80]}
        intensity={init.rimIntensity}
        color={init.rimColor}
      />
    </>
  )
}
