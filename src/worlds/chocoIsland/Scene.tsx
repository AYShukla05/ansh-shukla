import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, HueSaturation } from '@react-three/postprocessing'
import { Suspense } from 'react'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'
import { candy } from './materials/candyPalette'

const isMobile = isTouchDevice()

export function Scene() {
  return (
    <KeyboardControls map={controlsMap}>
      <Canvas
        shadows={!isMobile}
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        gl={{ antialias: !isMobile, logarithmicDepthBuffer: true }}
        camera={{ position: [0, 24, -34], fov: 55 }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={[candy.skyHorizon]} />
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
        <EffectComposer>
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
      </Canvas>
    </KeyboardControls>
  )
}
