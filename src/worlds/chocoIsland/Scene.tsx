import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, HueSaturation } from '@react-three/postprocessing'
import { Suspense, useCallback, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { candy } from './materials/candyPalette'
import { useChocoStore } from './chocoStore'
import { useGraphicsStore } from '../../store/useGraphicsStore'

function isPhoneViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 640px), (max-width: 767px) and (hover: none) and (pointer: coarse)').matches
}

const isMobile = isPhoneViewport()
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
        camera={{ position: [0, 24, -34], fov: 55, near: 0.5, far: 3600 }}
        onCreated={handleCreated}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color
          attach="background"
          args={[
            (() => {
              const m = useChocoStore.getState().lightingMode
              if (m === 'golden') return candy.goldenSkyHorizon
              if (m === 'twilight') return candy.twilightSkyHorizon
              return candy.skyHorizon
            })(),
          ]}
        />
        <Suspense fallback={null}>
          <Experience lowPerf={lowPerf} isMobile={isMobile} />
        </Suspense>
        {!lowPerf && (
          <EffectComposer multisampling={0}>
            {/* push the candy hues so the world reads as a vivid dream, not a
                muted photo — the whole point is "kids get lost in it and love
                it". Kept modest so skin/cream tones don't turn radioactive. */}
            <HueSaturation saturation={0.24} />
            {/* threshold high enough that big lit white frosting masses (plunge
                froth, castle walls) don't bloom as a flat glare — only the truly
                hot bits (glowing windows, lanterns, cherries, sun-glow) do */}
            <Bloom luminanceThreshold={0.92} luminanceSmoothing={0.9} intensity={0.52} mipmapBlur={!isMobile} />
            {/* light edge darkening — enough to focus the eye, not enough to
                dim the storybook brightness */}
            <Vignette offset={0.32} darkness={0.38} eskil={false} />
          </EffectComposer>
        )}
      </Canvas>
    </KeyboardControls>
  )
}
