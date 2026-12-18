import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField } from '@react-three/postprocessing'
import { Suspense, useCallback, useState, type JSX } from 'react'
import type { WebGLRenderer } from 'three'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { useGraphicsStore } from '../../store/useGraphicsStore'

// Phones report real devicePixelRatio (2.5-3 on most Android hardware), and
// the desktop pipeline below allocates a shadow map, an environment map, and
// several full-screen postprocessing render targets (Bloom's mip chain,
// DepthOfField's blur passes) at that resolution. Uncapped, that adds up to
// more GPU memory than a phone GPU can hold, and the WebGL context gets
// lost and restored in a loop — visible as the whole screen repeatedly
// flashing black. Shedding shadows/DepthOfField and capping dpr on touch
// devices keeps the pipeline inside what mobile GPUs can actually sustain.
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
        gl={{ antialias: !isMobile && !lowPerf }}
        camera={{ position: [0, 6, 10], fov: 50 }}
        onCreated={handleCreated}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={['#060911']} />
        <Suspense fallback={null}>
          <Experience isEco={lowPerf || isMobile} />
        </Suspense>
        {!lowPerf && (
          <EffectComposer>
            {[
              !isMobile && (
                <DepthOfField
                  key="dof"
                  worldFocusDistance={7}
                  worldFocusRange={14}
                  focalLength={0.02}
                  bokehScale={2.2}
                  height={480}
                />
              ),
              <Bloom
                key="bloom"
                luminanceThreshold={0.15}
                luminanceSmoothing={0.9}
                intensity={1.6}
                mipmapBlur={!isMobile}
              />,
            ].filter((effect): effect is JSX.Element => Boolean(effect))}
          </EffectComposer>
        )}
      </Canvas>
    </KeyboardControls>
  )
}
