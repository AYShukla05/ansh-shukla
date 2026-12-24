import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { Suspense, useCallback, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { detectSoftwareWebGL, isSoftwareWebGLContext } from '../../scene/webglUtils'
import { useGraphicsStore } from '../../store/useGraphicsStore'
import { Experience } from './Experience'
import { MOOD_CONFIG } from './palette'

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
        gl={{ antialias: !isMobile && !lowPerf, preserveDrawingBuffer: true }}
        camera={{ position: [0, 22, 68], fov: 52, near: 0.5, far: 1200 }}
        onCreated={handleCreated}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={[MOOD_CONFIG.day.bg]} />
        <Suspense fallback={null}>
          <Experience isEco={lowPerf || isMobile} />
        </Suspense>
      </Canvas>
    </KeyboardControls>
  )
}
