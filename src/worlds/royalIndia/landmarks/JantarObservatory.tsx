import { useMemo } from 'react'
import { getDistrict } from '../districtLayout'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'

/**
 * Jantar Mantar, Jaipur — Samrat Yantra (Skills) — Iconic UNESCO astronomical
 * observatory built by Sawai Jai Singh II: unmistakable colossal terracotta-and-
 * white-marble triangular gnomon staircase ramp flanked by twin concave curved
 * marble arc quadrants with engraved hour graduations, plus a hemispherical
 * turquoise-inlaid Jai Prakash bowl dial beside it.
 */
export function JantarObservatory() {
  const district = getDistrict('skills')
  const textures = useMemo(() => getRoyalTextures(), [])

  return (
    <group
      position={[district.position[0], 0, district.position[1]]}
      rotation={[0, district.facingYaw, 0]}
      name="landmark-skills"
    >
      {/* Clean terracotta-ochre & Makrana marble astronomical court plinth */}
      <mesh castShadow receiveShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[23.5, 0.7, 20.5]} />
        <meshStandardMaterial color="#f2e6d0" roughness={0.58} />
      </mesh>
      <mesh receiveShadow position={[0, 0.73, 0]}>
        <boxGeometry args={[22.2, 0.1, 19.2]} />
        <meshStandardMaterial color="#d49e6a" roughness={0.68} />
      </mesh>

      {/* SIGNATURE SAMRAT YANTRA — Colossal inclined white-marble & Jaipur terracotta gnomon wall */}
      <group position={[0, 0.75, -1.5]}>
        {/* Vertical back support tower */}
        <mesh castShadow position={[0, 5.2, -5.8]}>
          <boxGeometry args={[2.6, 10.4, 2.8]} />
          <meshStandardMaterial color={royal.jaipurPink} roughness={0.68} />
        </mesh>
        {/* Tiny crowning marble astronomer's chhatri pavilion atop the Samrat Yantra */}
        <group position={[0, 10.4, -5.8]}>
          {[
            [-0.85, -0.85],
            [0.85, -0.85],
            [-0.85, 0.85],
            [0.85, 0.85],
          ].map(([px, pz], i) => (
            <mesh key={i} position={[px, 1.0, pz]}>
              <cylinderGeometry args={[0.12, 0.14, 2.0, 6]} />
              <meshStandardMaterial color="#faf3e6" roughness={0.44} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 2.35, 0]}>
            <sphereGeometry args={[1.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color="#faf3e6" roughness={0.34} />
          </mesh>
          <mesh position={[0, 3.85, 0]}>
            <coneGeometry args={[0.12, 0.65, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.14} />
          </mesh>
        </group>

        {/* Sweeping triangular hypotenuse ramp rising from front court (0,0,6.0) up to tower top (0,10.2,-4.6) */}
        <group position={[0, 5.1, 0.7]} rotation={[-0.804, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[2.35, 14.7, 1.65]} />
            <meshStandardMaterial color={royal.jaipurTerracotta} roughness={0.66} />
          </mesh>
          {/* Crisp white Makrana marble central stair rail edge riding along the upper face */}
          <mesh position={[0, 0, 0.88]}>
            <boxGeometry args={[2.55, 14.8, 0.28]} />
            <meshStandardMaterial map={textures.marble} roughness={0.38} />
          </mesh>
          {/* Signature stepped marble staircase ticks climbing the Samrat Yantra ramp */}
          {Array.from({ length: 14 }).map((_, si) => {
            const ly = -6.5 + (si / 13) * 13.0
            return (
              <mesh key={`step-${si}`} position={[0, ly, 1.05]}>
                <boxGeometry args={[2.25, 0.28, 0.26]} />
                <meshStandardMaterial color="#f9f3e8" roughness={0.36} />
              </mesh>
            )
          })}
        </group>

        {/* Twin Concave Curved White Marble Arc Quadrants flanking the gnomon */}
        {[-5.6, 5.6].map((ox, i) => (
          <group key={i} position={[ox, 5.2, -1.8]} rotation={[0, Math.PI / 2, Math.PI * 0.78]}>
            <mesh castShadow>
              <torusGeometry args={[6.4, 0.92, 12, 28, Math.PI * 0.72]} />
              <meshStandardMaterial map={textures.marble} roughness={0.4} />
            </mesh>
            {/* Dark slate meridian calibration stripe flush along inner rim */}
            <mesh>
              <torusGeometry args={[5.54, 0.08, 6, 28, Math.PI * 0.72]} />
              <meshStandardMaterial color="#1e3a6e" roughness={0.5} />
            </mesh>
            {/* Radial engraved hour-graduation inlays hugging inner concave rim */}
            {Array.from({ length: 9 }).map((_, ti) => {
              const ang = (ti / 8) * (Math.PI * 0.72)
              return (
                <mesh
                  key={`tick-${ti}`}
                  position={[Math.cos(ang) * 5.72, Math.sin(ang) * 5.72, 0]}
                  rotation={[0, 0, ang]}
                >
                  <boxGeometry args={[0.56, 0.09, 1.05]} />
                  <meshStandardMaterial color="#1e3a6e" roughness={0.55} />
                </mesh>
              )
            })}
          </group>
        ))}

        {/* Supporting red-sandstone buttresses anchoring both quadrant arcs cleanly */}
        {[-5.6, 5.6].map((ox) => (
          <mesh key={`but-${ox}`} castShadow position={[ox, 1.45, -5.8]}>
            <boxGeometry args={[1.95, 2.9, 4.2]} />
            <meshStandardMaterial color={royal.jaipurPink} roughness={0.72} />
          </mesh>
        ))}
      </group>

      {/* Secondary Jai Prakash Yantra — sunken turquoise marble celestial bowl dial in foreground */}
      <group position={[-6.8, 0.8, 5.8]}>
        <mesh castShadow position={[0, 0.8, 0]}>
          <cylinderGeometry args={[3.1, 3.3, 1.6, 24, 1, true]} />
          <meshStandardMaterial color={royal.marbleWarm} roughness={0.46} side={2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.9, 0]}>
          <circleGeometry args={[2.9, 24]} />
          <meshStandardMaterial map={textures.tileInlay} roughness={0.32} metalness={0.22} />
        </mesh>
        {/* Crossed brass celestial sight-wires */}
        <mesh position={[0, 1.62, 0]}>
          <boxGeometry args={[6.0, 0.08, 0.08]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh position={[0, 1.62, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[6.0, 0.08, 0.08]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
        </mesh>
      </group>

      {/* Ram Yantra — cylindrical slit-window azimuth measurement tower */}
      <group position={[7.0, 0.75, 5.8]}>
        <mesh castShadow position={[0, 2.1, 0]}>
          <cylinderGeometry args={[2.5, 2.7, 4.2, 12, 1, true]} />
          <meshStandardMaterial color={royal.jaipurPink} roughness={0.7} side={2} />
        </mesh>
        <mesh position={[0, 2.3, 0]}>
          <cylinderGeometry args={[0.35, 0.42, 4.6, 10]} />
          <meshStandardMaterial color={royal.marble} roughness={0.42} />
        </mesh>
      </group>
    </group>
  )
}
