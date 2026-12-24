import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, PMREMGenerator, type DirectionalLight, type Fog, type HemisphereLight } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MOOD_CONFIG } from './palette'
import { useSkyForgeStore } from './skyForgeStore'

const _kCol = new Color()
const _hSky = new Color()
const _hGnd = new Color()
const _rCol = new Color()
const _fogCol = new Color()

export function Lighting({ isEco }: { isEco: boolean }) {
  const { gl, scene } = useThree()
  const keyRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  const hemiRef = useRef<HemisphereLight>(null)
  const fogRef = useRef<Fog>(null)

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const envScene = new RoomEnvironment()
    const target = pmrem.fromScene(envScene, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = MOOD_CONFIG[useSkyForgeStore.getState().mood].envIntensity
    return () => {
      scene.environment = null
      target.dispose()
      envScene.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const cfg = MOOD_CONFIG[useSkyForgeStore.getState().mood]
    const k = 1 - Math.exp(-3.8 * dt)

    if (keyRef.current) {
      _kCol.set(cfg.keyColor)
      keyRef.current.color.lerp(_kCol, k)
      keyRef.current.intensity += (cfg.keyIntensity - keyRef.current.intensity) * k
      keyRef.current.position.set(cfg.sunDir[0] * 110, cfg.sunDir[1] * 110, cfg.sunDir[2] * 110)
    }
    if (hemiRef.current) {
      _hSky.set(cfg.hemiSky)
      _hGnd.set(cfg.hemiGround)
      hemiRef.current.color.lerp(_hSky, k)
      hemiRef.current.groundColor.lerp(_hGnd, k)
      hemiRef.current.intensity += (cfg.hemiIntensity - hemiRef.current.intensity) * k
    }
    if (rimRef.current) {
      _rCol.set(cfg.rimColor)
      rimRef.current.color.lerp(_rCol, k)
      rimRef.current.intensity += (cfg.rimIntensity - rimRef.current.intensity) * k
    }
    if (fogRef.current) {
      _fogCol.set(cfg.fog)
      fogRef.current.color.lerp(_fogCol, k)
      fogRef.current.near += (cfg.fogNear - fogRef.current.near) * k
      fogRef.current.far += (cfg.fogFar - fogRef.current.far) * k
    }
    scene.environmentIntensity += (cfg.envIntensity - scene.environmentIntensity) * k
    gl.toneMappingExposure += (cfg.exposure - gl.toneMappingExposure) * k
  })

  return (
    <>
      <fog ref={fogRef} attach="fog" args={[MOOD_CONFIG.day.fog, MOOD_CONFIG.day.fogNear, MOOD_CONFIG.day.fogFar]} />
      <hemisphereLight
        ref={hemiRef}
        args={[MOOD_CONFIG.day.hemiSky, MOOD_CONFIG.day.hemiGround, MOOD_CONFIG.day.hemiIntensity]}
      />
      <directionalLight
        ref={keyRef}
        position={[50, 62, -74]}
        intensity={MOOD_CONFIG.day.keyIntensity}
        color={MOOD_CONFIG.day.keyColor}
        castShadow={!isEco}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-72}
        shadow-camera-right={72}
        shadow-camera-top={72}
        shadow-camera-bottom={-72}
        shadow-camera-near={10}
        shadow-camera-far={240}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      />
      <directionalLight
        ref={rimRef}
        position={[-48, 28, 60]}
        intensity={MOOD_CONFIG.day.rimIntensity}
        color={MOOD_CONFIG.day.rimColor}
      />
    </>
  )
}
