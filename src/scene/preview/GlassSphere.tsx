import { useRef, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

interface GlassSphereProps {
  children: ReactNode
}

function RotatingContent({ children }: { children: ReactNode }) {
  const groupRef = useRef<Group>(null)
  const reducedMotion = usePrefersReducedMotion()

  useFrame((_, delta) => {
    if (reducedMotion || !groupRef.current) return
    groupRef.current.rotation.y += delta * 0.35
  })

  return <group ref={groupRef}>{children}</group>
}

// The glass shell itself. transmission (not opacity) is what makes the tiny
// scene inside actually read as "behind glass" with real refraction.
// Deliberately plain meshPhysicalMaterial, not drei's MeshTransmissionMaterial
// — stays cheap enough to mount one per world card. thickness is small on
// purpose: this is a thin hollow shell (like real glass), not a solid glass
// ball — a large thickness told the renderer to treat it as a deep solid
// block, which is what was producing the frosted/milky look rather than
// clear glass.
function Shell() {
  return (
    <mesh>
      <sphereGeometry args={[1.7, 48, 48]} />
      <meshPhysicalMaterial
        transmission={1}
        roughness={0}
        thickness={0.12}
        ior={1.55}
        color="#ffffff"
        attenuationColor="#ffffff"
        attenuationDistance={8}
        clearcoat={1}
        clearcoatRoughness={0.04}
      />
    </mesh>
  )
}

// Generic glass-sphere diorama shell: any world's mini-scene can be dropped
// in as children.
//
// Camera sits closer with a wider FOV than a typical "product shot" telephoto
// framing — a narrow FOV from far away compresses depth and reads flat; a
// closer, wider view exaggerates perspective (near objects bigger, far ones
// smaller) the way the reference snow-globe photos actually look, which is
// what actually sells "3D," not just correct shading. Tightened further to
// frame the shell with only a small margin (~7%, down from ~14%) — enough
// that clearcoat highlights near the rim don't get clipped, but without
// leaving visible dead space around the sphere inside its card.
//
// Raised above eye level and angled down (R3F's default camera always looks
// at the origin, so lifting the Y position is enough to tilt the view down)
// — an elevated, slightly bird's-eye vantage onto the rooftops reads as
// "looking into a diorama," where a flat eye-level view read as "looking at
// a wall of buildings." Distance from the origin kept close to the old
// eye-level framing (~4.5) so this doesn't re-open the clipping/dead-space
// balance already tuned above.
//
// Lighting is a bright, neutral "museum display case" setup, not a moody
// recreation of Night Island's own night-time lighting — the sphere's job is
// to clearly show the 3D objects inside it; whether the *world* is a night
// world is something the visitor learns once they actually enter it. The
// buildings' own accent colors (buildingLayout.ts) already carry the
// world's identity without the display case itself needing to be dark. The
// key light is intentionally strong — that's what actually makes the
// clearcoat layer produce a bright, obvious glint, which is what reads as
// "glass" rather than just "a lit sphere."
export function GlassSphere({ children }: GlassSphereProps) {
  return (
    <Canvas camera={{ position: [0, 2.1, 3.9], fov: 44 }} gl={{ alpha: true, antialias: true }} dpr={[1, 1.5]}>
      {/* Explicit dark background rather than relying on canvas alpha —
          with no scene background set at all, the transmission material's
          internal backdrop sampling was defaulting to white, which is what
          the sphere's "empty" upper dome (above the buildings) was reading
          as instead of matching the landing card behind it. */}
      <color attach="background" args={['#0a0b0f']} />
      <ambientLight intensity={0.9} color="#ffffff" />
      {/* Three lights around the shell (not clustered on one side) so the
          scene stays evenly readable through a full rotation, rather than
          going dim whenever the "far" side of the buildings faces camera. */}
      <pointLight position={[2.8, 2.6, 4]} intensity={13} color="#ffffff" distance={16} decay={2} />
      <pointLight position={[-2.6, 1.2, 2.8]} intensity={5} color="#eef2ff" distance={14} decay={2} />
      <pointLight position={[0, 2.4, -3.2]} intensity={4} color="#eef2ff" distance={14} decay={2} />
      <RotatingContent>{children}</RotatingContent>
      <Shell />
    </Canvas>
  )
}
