const PLAQUE_POSITION: [number, number, number] = [2.6, 0, -2.8]

// Purely decorative now — this used to carry a floating text label (GATE
// 2025, CGPA), but that was the one piece of content on the whole site
// visible without driving to a building and pressing E, breaking that
// pattern, and it duplicated what's already correctly shown in Experience
// Tower's timeline. The monument itself stays as ambient set dressing
// near the plaza (a trophy/plaque silhouette), just with nothing to read.
export function AchievementsPlaque() {
  return (
    <group position={PLAQUE_POSITION} rotation={[0, -Math.PI / 4, 0]}>
      {/* Base plinth, grounding the monument the same way the plaza's own
          pedestal does */}
      <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.55, 0.65, 0.2, 12]} />
        <meshStandardMaterial color="#2a3560" flatShading />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <torusGeometry args={[0.58, 0.03, 8, 24]} />
        <meshStandardMaterial color="#8b7cf6" emissive="#8b7cf6" emissiveIntensity={1} />
      </mesh>

      {/* Pillar — the same navy the roofline used before read as near-
          black against the dark ground once the label no longer covered
          it. Brightened to the saturated tone every building body uses,
          so the monument actually reads as a solid shape instead of a
          shadow the label happens to float over. */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.5, 1.3, 0.3]} />
        <meshStandardMaterial color="#6d5fd1" flatShading />
      </mesh>

      {/* Emissive plaque face, embedded in the pillar rather than a
          separate angled lectern */}
      <mesh position={[0, 0.95, 0.16]}>
        <boxGeometry args={[0.38, 0.7, 0.02]} />
        <meshStandardMaterial color="#8b7cf6" emissive="#8b7cf6" emissiveIntensity={1.2} />
      </mesh>

      {/* Capstone, so the silhouette reads as "monument" even at a glance */}
      <mesh position={[0, 1.58, 0]} castShadow>
        <coneGeometry args={[0.32, 0.35, 4]} />
        <meshStandardMaterial color="#6d5fd1" flatShading />
      </mesh>

      {/* Small glowing spire tip, finishing the silhouette above the
          capstone. */}
      <mesh position={[0, 1.95, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.4, 6]} />
        <meshStandardMaterial color="#8b7cf6" emissive="#8b7cf6" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}
