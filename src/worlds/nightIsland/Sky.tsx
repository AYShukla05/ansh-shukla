import { Stars } from '@react-three/drei'
import { ShootingStars } from './ShootingStars'

export function Sky() {
  return (
    <>
      {/* Scaled down with the ~0.63x world resize (island radius ~18→13) —
          left at the old-world values, fog barely engaged at all within the
          new, smaller play area, which is exactly what let a distant
          building visually clip through the plaza text again. */}
      <fog attach="fog" args={['#060911', 17, 29]} />
      <Stars radius={80} depth={50} count={3000} factor={2.5} saturation={0} fade speed={0.4} />
      <ShootingStars />
    </>
  )
}
