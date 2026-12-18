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

const isMobile = isTouchDevice()
const SOFTWARE_GPU_RE =
  /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|angle.*warp/i

function detectLowPerf(gl: WebGLRenderer): boolean {
  try {
    const ctx = gl.getContext()
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info')
    if (dbg) {
      const renderer = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      if (SOFTWARE_GPU_RE.test(renderer)) return true
    }
  } catch {
    // Ignore restricted debug-info reads
  }
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) {
    return true
  }
  return false
}

export function Scene() {
  const [hwLowPerf, setHwLowPerf] = useState(false)
  const quality = useGraphicsStore((s) => s.quality)
  const lowPerf = quality === 'eco' || hwLowPerf

  const handleCreated = useCallback(({ gl }: { gl: WebGLRenderer }) => {
    if (detectLowPerf(gl)) {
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
