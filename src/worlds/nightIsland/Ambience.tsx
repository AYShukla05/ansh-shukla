import { Sparkles } from '@react-three/drei'

// Drifting light motes across the island, plus a softer, larger, dimmer
// layer standing in for mist near the island's edges.
export function Ambience() {
  return (
    <>
      <Sparkles
        count={60}
        scale={[30, 5, 30]}
        size={2}
        speed={0.3}
        opacity={0.6}
        color="#8b7cf6"
        position={[0, 3, 0]}
      />
      <Sparkles
        count={70}
        scale={[44, 3, 44]}
        size={3.5}
        speed={0.12}
        opacity={0.2}
        color="#3b82f6"
        position={[0, 1, 0]}
      />
    </>
  )
}
