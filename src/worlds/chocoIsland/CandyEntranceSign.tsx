import { useMemo } from 'react'
import { candy, candyShellMaterialProps, cookieMaterialProps } from './materials/candyPalette'
import { CandyStripePost } from './materials/detailKit'
import { createSignTexture } from './materials/proceduralTextures'

export interface CandyEntranceSignProps {
  label: string
  position?: [number, number, number]
  rotationY?: number
  postColor?: string
}

/** Crisp two-sided carved candy signboard on peppermint-striped posts with
 *  glossy gumdrop toppers, mounted beside landmark approaches. */
export function CandyEntranceSign({
  label,
  position = [0, 0, 0],
  rotationY = 0,
  postColor = candy.candyRed,
}: CandyEntranceSignProps) {
  const texture = useMemo(
    () =>
      createSignTexture(label, {
        bg: candy.cream,
        fg: candy.chocolateDeep,
        width: 576,
        height: 176,
      }),
    [label],
  )

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <CandyStripePost height={4.4} radius={0.2} position={[-2.6, 0, 0]} colorB={postColor} ball ballColor={postColor} />
      <CandyStripePost height={4.4} radius={0.2} position={[2.6, 0, 0]} colorB={postColor} ball ballColor={postColor} />

      {/* Baked biscuit backing frame */}
      <mesh position={[0, 3.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 2.0, 0.28]} />
        <meshStandardMaterial {...cookieMaterialProps(candy.gingerbread)} />
      </mesh>

      {/* Front sign face */}
      <mesh position={[0, 3.25, 0.16]}>
        <planeGeometry args={[5.3, 1.62]} />
        <meshStandardMaterial map={texture} roughness={0.42} />
      </mesh>

      {/* Back sign face */}
      <mesh position={[0, 3.25, -0.16]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[5.3, 1.62]} />
        <meshStandardMaterial map={texture} roughness={0.42} />
      </mesh>

      {/* Top mint/strawberry candy button accent */}
      <mesh position={[0, 4.35, 0]} castShadow>
        <sphereGeometry args={[0.32, 12, 10]} />
        <meshStandardMaterial {...candyShellMaterialProps(candy.goldBright)} />
      </mesh>
    </group>
  )
}
