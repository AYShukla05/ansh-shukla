import { Canvas } from '@react-three/fiber'
import { OrbitControls, ContactShadows } from '@react-three/drei'
import { ChocoSprite } from './characters/ChocoSprite'
import { MarshmallowBlob, ChipCreature, PuffAnimal, BerrySprout } from './characters/variants'
import { candy } from './materials/candyPalette'

// Dev-only concept compare (?charpick on the Choco Island URL): the live
// Choco Sprite next to four sibling creature designs in the same soft
// Kirby/mochi vein. Not wired into nav.

const ROW: { label: string; node: React.ReactNode }[] = [
  { label: 'Choco Sprite', node: <ChocoSprite /> },
  { label: 'Marshmallow Blob', node: <MarshmallowBlob /> },
  { label: 'Chip Creature', node: <ChipCreature /> },
  { label: 'Puff Animal', node: <PuffAnimal /> },
  { label: 'Berry Sprout', node: <BerrySprout /> },
]

export function CandidatePickerScene() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'linear-gradient(158deg, #bfe0ff, #ffd0e8 60%, #ffe6c9)',
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: [0, 2.4, 13], fov: 42 }}
        style={{ position: 'fixed', inset: 0 }}
      >
        <hemisphereLight args={['#fff6fa', '#ffeed2', 1.45]} />
        <directionalLight
          position={[4, 9, 6]}
          intensity={1.55}
          color="#fff6e8"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
          shadow-bias={-0.0012}
        />
        <directionalLight position={[-6, 4, -3]} intensity={0.5} color="#e8f0ff" />
        <directionalLight position={[-2, 5, -7]} intensity={0.4} color="#ffdcbc" />

        {ROW.map((c, i) => (
          <group key={c.label} position={[(i - (ROW.length - 1) / 2) * 2.9, 0, 0]}>
            <mesh position={[0, -0.05, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[1.05, 0.85, 0.28, 24, 1]} />
              <meshStandardMaterial color={candy.candyPink} roughness={0.55} flatShading />
            </mesh>
            <group position={[0, 0.09, 0]}>{c.node}</group>
          </group>
        ))}

        <ContactShadows position={[0, 0.08, 0]} scale={18} blur={2.4} opacity={0.3} far={5} />
        <OrbitControls target={[0, 1, 0]} enablePan={false} minDistance={5} maxDistance={24} />
      </Canvas>

      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 0,
          right: 0,
          textAlign: 'center',
          font: '600 13px Nunito, system-ui, sans-serif',
          color: '#5b4636',
          textShadow: '0 1px 3px rgba(255,255,255,0.65)',
          pointerEvents: 'none',
        }}
      >
        Creature concepts — Choco&nbsp;Sprite · Marshmallow&nbsp;Blob · Chip&nbsp;Creature · Puff&nbsp;Animal · Berry&nbsp;Sprout &nbsp;·&nbsp; drag to orbit
      </div>
    </div>
  )
}
