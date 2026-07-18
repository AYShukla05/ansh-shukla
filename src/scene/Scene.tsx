import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField } from '@react-three/postprocessing'
import { Suspense } from 'react'
import { Experience } from './Experience'
import { controlsMap } from '../input/controls'

export function Scene() {
  return (
    <KeyboardControls map={controlsMap}>
      <Canvas
        shadows
        camera={{ position: [0, 6, 10], fov: 50 }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={['#060911']} />
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
        <EffectComposer>
          {/* A fixed camera-relative focus distance rather than tracking
              the car's actual world position — the chase camera always
              trails at roughly the same distance, so a static focus band
              around "car and whatever's immediately nearby" stays correct
              without needing to feed it a live target every frame. Kept
              very subtle (small bokehScale, wide focus range) so it reads
              as a lens with real depth rather than a blurry background. */}
          <DepthOfField
            worldFocusDistance={7}
            worldFocusRange={14}
            focalLength={0.02}
            bokehScale={2.2}
            height={480}
          />
          <Bloom
            luminanceThreshold={0.15}
            luminanceSmoothing={0.9}
            intensity={1.6}
            mipmapBlur
          />
        </EffectComposer>
      </Canvas>
    </KeyboardControls>
  )
}
