import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { ACESFilmicToneMapping } from 'three'
import { Suspense, useCallback, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { useGraphicsStore } from '../../store/useGraphicsStore'
import { MOOD_PALETTES } from './palette'
import { detectSoftwareWebGL, isSoftwareWebGLContext } from '../../scene/webglUtils'

const isMobile = isTouchDevice()

export function Scene() {
  const [hwLowPerf, setHwLowPerf] = useState(() => detectSoftwareWebGL())
  const quality = useGraphicsStore((s) => s.quality)
  const lowPerf = quality === 'eco' || hwLowPerf

  const handleCreated = useCallback(({ gl }: { gl: WebGLRenderer }) => {
    if (isSoftwareWebGLContext(gl.getContext())) {
      gl.shadowMap.enabled = false
      gl.shadowMap.autoUpdate = false
      gl.setPixelRatio(1)
      setHwLowPerf(true)
      useGraphicsStore.getState().applyAutoLowPerf()
    }
  }, [])

  return (
    <KeyboardControls map={controlsMap}>
      <Canvas
        shadows={!isMobile && !lowPerf}
        dpr={lowPerf ? 1 : isMobile ? [1, 1.5] : [1, 2]}
        gl={{
          antialias: !isMobile && !lowPerf,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
          preserveDrawingBuffer: true,
        }}
        camera={{ position: [24, 22, 42], fov: 50, near: 0.5, far: 950 }}
        onCreated={handleCreated}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={[MOOD_PALETTES.morning.skyHorizon]} />
        <Suspense fallback={null}>
          <Experience isEco={lowPerf || isMobile} />
        </Suspense>
      </Canvas>
    </KeyboardControls>
  )
}
