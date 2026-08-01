import { Html } from '@react-three/drei'
import { siteMeta } from '../../content/sections'

export function Plaza() {
  return (
    <group>
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.4, 2.6, 0.3, 24]} />
        <meshStandardMaterial color="#1a2340" flatShading />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <torusGeometry args={[2.5, 0.08, 8, 32]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.5, 1.2, 8]} />
        <meshStandardMaterial color="#22d3c8" flatShading />
      </mesh>

      <Html position={[0, 3.1, 0]} center>
        <div className="plaza-sign">
          <div className="plaza-name">{siteMeta.name}</div>
          <div className="plaza-tagline">{siteMeta.tagline}</div>
        </div>
      </Html>
    </group>
  )
}
