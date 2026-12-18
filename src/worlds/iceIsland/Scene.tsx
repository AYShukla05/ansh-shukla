import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Suspense, useCallback, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { useGraphicsStore } from '../../store/useGraphicsStore'
import { ice } from './palette'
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
        gl={{ antialias: !isMobile && !lowPerf, logarithmicDepthBuffer: true, preserveDrawingBuffer: true }}
        camera={{ position: [148, 15, -48], fov: 56, near: 0.5, far: 3200 }}
        onCreated={handleCreated}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={[ice.skyHorizon]} />
        <Suspense fallback={null}>
          <Experience isEco={lowPerf || isMobile} />
        </Suspense>
        {!lowPerf && (
          <EffectComposer>
            <Bloom
              luminanceThreshold={0.88}
              luminanceSmoothing={0.86}
              intensity={0.62}
              mipmapBlur={!isMobile}
            />
            <Vignette offset={0.3} darkness={0.4} eskil={false} />
          </EffectComposer>
        )}
      </Canvas>
    </KeyboardControls>
  )
}
