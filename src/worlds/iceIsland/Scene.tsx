import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Suspense } from 'react'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { ice } from './palette'

const isMobile = isTouchDevice()

export function Scene() {
  return (
    <KeyboardControls map={controlsMap}>
      <Canvas
        shadows={!isMobile}
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        gl={{ antialias: !isMobile, logarithmicDepthBuffer: true, preserveDrawingBuffer: true }}
        camera={{ position: [148, 15, -48], fov: 56, near: 0.5, far: 3200 }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={[ice.skyHorizon]} />
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
        <EffectComposer>
          <Bloom
            luminanceThreshold={0.88}
            luminanceSmoothing={0.86}
            intensity={0.62}
            mipmapBlur={!isMobile}
          />
          <Vignette offset={0.3} darkness={0.4} eskil={false} />
        </EffectComposer>
      </Canvas>
    </KeyboardControls>
  )
}
