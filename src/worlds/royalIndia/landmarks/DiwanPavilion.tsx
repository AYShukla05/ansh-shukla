import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type MeshStandardMaterial } from 'three'
import { getDistrict } from '../districtLayout'
import { getKalashaFinialGeometry } from '../indianShapes'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'
import { useRoyalStore } from '../royalStore'

/**
 * Brihadeeswarar Temple, Thanjavur (About) — Iconic UNESCO Chola masterpiece:
 * monumental warm golden-ochre granite 13-tier stepped hollow Dravidian Vimana
 * pyramid topped by its legendary octagonal bulbous Kumbam cupola + golden kalasha,
 * fronted by a pillared Nandi Mandapa sheltering a sculpted seated sacred Nandi bull.
 */
export function DiwanPavilion() {
  const district = getDistrict('about')
  const textures = useMemo(() => getRoyalTextures(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])
  const glowRefs = useRef<(MeshStandardMaterial | null)[]>([])

  useFrame(() => {
    const mood = useRoyalStore.getState().weatherMood
    const target = mood === 'diwali' ? 2.6 : mood === 'sunset' ? 1.55 : mood === 'monsoon' ? 1.15 : 0.48
    for (const m of glowRefs.current) {
      if (m) m.emissiveIntensity += (target - m.emissiveIntensity) * 0.08
    }
  })

  // Iconic steep 13-tier stepped Chola Srīvimāna pyramid silhouette
  const vimanaTiers = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10
    const w = 13.4 - t * 9.2
    return {
      y: 10.6 + i * 1.48,
      w,
      h: 1.4,
      col: i % 2 === 0 ? '#c98842' : '#b87236',
    }
  })

  return (
    <group position={[district.position[0], 0, district.position[1]]} rotation={[0, district.facingYaw, 0]} name="landmark-about">
      {/* Grand carved Thanjavur granite double adhishthana plinth */}
      <mesh castShadow receiveShadow position={[0, 1.0, -1.5]}>
        <boxGeometry args={[28, 2.0, 24]} />
        <meshStandardMaterial map={textures.sandstone} bumpMap={textures.sandstoneBump} bumpScale={0.16} color="#b4753d" roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 2.35, -1.5]}>
        <boxGeometry args={[24.5, 0.75, 20.5]} />
        <meshStandardMaterial map={textures.sandstone} bumpMap={textures.sandstoneBump} bumpScale={0.12} color="#d49c56" roughness={0.7} />
      </mesh>
      {/* Front wide axial arrival staircase */}
      {[0, 1, 2, 3].map((s) => (
        <mesh key={s} receiveShadow position={[0, 0.3 + s * 0.52, 12.2 - s * 1.1]}>
          <boxGeometry args={[9.4, 0.52, 1.35]} />
          <meshStandardMaterial color="#e0b06e" roughness={0.58} />
        </mesh>
      ))}

      {/* Lower two-story carved granite Garbhagriha sanctum base with horizontal cornices */}
      <mesh castShadow receiveShadow position={[0, 6.2, -3.2]}>
        <boxGeometry args={[15.8, 7.2, 14.8]} />
        <meshStandardMaterial map={textures.sandstone} bumpMap={textures.sandstoneBump} bumpScale={0.14} color="#c48341" roughness={0.72} />
      </mesh>
      <mesh position={[0, 5.2, -3.2]}>
        <boxGeometry args={[16.5, 0.45, 15.5]} />
        <meshStandardMaterial color="#8f5524" roughness={0.82} />
      </mesh>
      <mesh position={[0, 9.75, -3.2]}>
        <boxGeometry args={[16.8, 0.65, 15.8]} />
        <meshStandardMaterial color="#e2b370" roughness={0.65} />
      </mesh>

      {/* Recessed glowing sanctum doorway flanked by twin guardian pilasters */}
      <mesh position={[0, 5.1, 4.28]}>
        <boxGeometry args={[4.0, 4.9, 0.32]} />
        <meshStandardMaterial
          ref={(m) => {
            glowRefs.current[0] = m
          }}
          color="#7c2d12"
          emissive="#f59e0b"
          emissiveIntensity={0.48}
        />
      </mesh>
      {[-2.4, 2.4].map((px) => (
        <mesh key={px} castShadow position={[px, 5.2, 4.55]}>
          <cylinderGeometry args={[0.38, 0.46, 5.4, 8]} />
          <meshStandardMaterial color="#e6be82" roughness={0.58} />
        </mesh>
      ))}
      {/* Marigold & mango-leaf festoon toran draped across the sanctum doorway */}
      {[-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8].map((mx, mi) => (
        <mesh key={mi} position={[mx, 7.22 - Math.cos((mx / 1.8) * Math.PI * 0.5) * 0.34, 4.58]}>
          <sphereGeometry args={[0.2, 8, 6]} />
          <meshStandardMaterial color={mi % 3 === 1 ? '#15803d' : mi % 2 === 0 ? '#f59e0b' : '#ea580c'} roughness={0.68} />
        </mesh>
      ))}
      {/* Twin brass kuthu vilakku deepam oil lamps flanking the sacred doorway */}
      {[-3.2, 3.2].map((lx) => (
        <group key={lx} position={[lx, 2.75, 4.7]}>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.08, 0.24, 1.44, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.46, 0]}>
            <cylinderGeometry args={[0.28, 0.14, 0.14, 10]} />
            <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0, 1.66, 0]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        </group>
      ))}

      {/* Monumental Stepped Chola Vimana Pyramid (Brihadeeswarar signature!) */}
      {vimanaTiers.map((tier, i) => (
        <group key={i} position={[0, tier.y, -3.2]}>
          <mesh castShadow>
            <boxGeometry args={[tier.w, tier.h, tier.w]} />
            <meshStandardMaterial color={tier.col} roughness={0.68} />
          </mesh>
          {/* Decorative projecting miniature kuta shrine nubs on every corner */}
          {[
            [-tier.w / 2 + 0.3, -tier.w / 2 + 0.3],
            [tier.w / 2 - 0.3, -tier.w / 2 + 0.3],
            [-tier.w / 2 + 0.3, tier.w / 2 - 0.3],
            [tier.w / 2 - 0.3, tier.w / 2 - 0.3],
          ].map(([cx, cz], ci) => (
            <mesh key={ci} position={[cx, 0.3, cz]}>
              <boxGeometry args={[0.78, 0.85, 0.78]} />
              <meshStandardMaterial color="#e8be7d" roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Iconic Monolithic Octagonal Bulbous Kumbam Cupola crowning Brihadeeswarar */}
      <mesh castShadow position={[0, 27.6, -3.2]} scale={[1.05, 0.92, 1.05]}>
        <sphereGeometry args={[3.15, 8, 10, 0, Math.PI * 2, 0, Math.PI * 0.72]} />
        <meshStandardMaterial color="#d89d54" roughness={0.54} flatShading />
      </mesh>
      <mesh position={[0, 26.8, -3.2]}>
        <cylinderGeometry args={[2.55, 2.75, 0.9, 8]} />
        <meshStandardMaterial color="#a66832" roughness={0.7} />
      </mesh>
      {/* Gleaming Golden Kalasha & fluttering Chola saffron temple flag */}
      <mesh geometry={kalashaGeo} position={[0, 29.8, -3.2]} scale={[1.65, 1.78, 1.65]}>
        <meshStandardMaterial color={royal.goldBright} metalness={0.95} roughness={0.12} envMapIntensity={1.4} />
      </mesh>
      <mesh position={[1.45, 31.8, -3.2]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.65, 3.0, 3]} />
        <meshStandardMaterial color={royal.saffronSilk} roughness={0.6} />
      </mesh>

      {/* Open Pillared Front Nandi Mandapa Pavilion with Sculpted Sacred Nandi Bull */}
      <group position={[0, 2.7, 7.6]}>
        {[
          [-3.8, -2.4],
          [3.8, -2.4],
          [-3.8, 2.4],
          [3.8, 2.4],
        ].map(([px, pz], pi) => (
          <mesh key={pi} castShadow position={[px, 2.4, pz]}>
            <cylinderGeometry args={[0.32, 0.4, 4.8, 8]} />
            <meshStandardMaterial color="#dfa963" roughness={0.64} />
          </mesh>
        ))}
        {/* Flat carved Chola mandapa roof slab with gold trim */}
        <mesh castShadow position={[0, 4.95, 0]}>
          <boxGeometry args={[9.4, 0.65, 6.6]} />
          <meshStandardMaterial map={textures.sandstone} roughness={0.75} />
        </mesh>
        <mesh position={[0, 5.4, 0]}>
          <boxGeometry args={[9.7, 0.2, 6.9]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.86} roughness={0.22} />
        </mesh>
        {/* Sculpted monolithic seated Sacred Nandi Bull facing North toward the sanctum */}
        <group position={[0, 0, 0]} rotation={[0, Math.PI, 0]}>
          <mesh castShadow position={[0, 0.35, 0]}>
            <boxGeometry args={[2.6, 0.7, 4.0]} />
            <meshStandardMaterial color="#6e5c52" roughness={0.82} />
          </mesh>
          <mesh castShadow position={[0, 1.35, -0.15]} scale={[0.92, 0.85, 1.45]}>
            <sphereGeometry args={[0.95, 12, 10]} />
            <meshStandardMaterial color="#4a403c" roughness={0.72} />
          </mesh>
          {/* Nandi hump & head */}
          <mesh castShadow position={[0, 2.05, 0.35]}>
            <sphereGeometry args={[0.48, 10, 8]} />
            <meshStandardMaterial color="#4a403c" roughness={0.72} />
          </mesh>
          <mesh position={[0, 1.85, 1.35]} scale={[0.68, 0.68, 1.2]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#3d3531" roughness={0.74} />
          </mesh>
          {/* Marigold garland draped around Nandi's neck */}
          <mesh position={[0, 1.65, 0.95]} rotation={[0.5, 0, 0]}>
            <torusGeometry args={[0.54, 0.1, 7, 14]} />
            <meshStandardMaterial color={royal.marigold} roughness={0.62} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
