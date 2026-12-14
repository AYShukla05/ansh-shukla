import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField } from '@react-three/postprocessing'
import { Suspense, type JSX } from 'react'
import { Experience } from './Experience'
import { controlsMap } from '../../input/controls'
import { isTouchDevice } from '../../input/touchState'

// Phones report real devicePixelRatio (2.5-3 on most Android hardware), and
// the desktop pipeline below allocates a shadow map, an environment map, and
// several full-screen postprocessing render targets (Bloom's mip chain,
// DepthOfField's blur passes) at that resolution. Uncapped, that adds up to
// more GPU memory than a phone GPU can hold, and the WebGL context gets
// lost and restored in a loop — visible as the whole screen repeatedly
// flashing black. Shedding shadows/DepthOfField and capping dpr on touch
// devices keeps the pipeline inside what mobile GPUs can actually sustain.
const isMobile = isTouchDevice()

export function Scene() {
  return (
    <KeyboardControls map={controlsMap}>
      <Canvas
        shadows={!isMobile}
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        gl={{ antialias: !isMobile }}
        camera={{ position: [0, 6, 10], fov: 50 }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <color attach="background" args={['#060911']} />
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
        <EffectComposer>
          {[
            // A fixed camera-relative focus distance rather than tracking
            // the car's actual world position — the chase camera always
            // trails at roughly the same distance, so a static focus band
            // around "car and whatever's immediately nearby" stays correct
            // without needing to feed it a live target every frame. Kept
            // very subtle (small bokehScale, wide focus range) so it reads
            // as a lens with real depth rather than a blurry background.
            // Skipped on mobile — it's the single most expensive pass here
            // (its own depth-based blur render targets) and the least
            // missed visually at phone viewing distance/size.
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
      </Canvas>
    </KeyboardControls>
  )
}
