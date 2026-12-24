import { useContext, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { HtmlPortalContext } from '../../ui/htmlPortalContext'
import { elephantState } from './elephantState'
import {
  getAmalakaGeometry,
  getKalashaFinialGeometry,
  getSamvaranaRoofGeometry,
  getShikharaGeometry,
} from './indianShapes'
import { royal } from './palette'
import { getRoyalTextures } from './proceduralTextures'
import { playBrassBellRing } from './royalAudio'
import { useRoyalStore } from './royalStore'
import { getHeritageVistaById, type ScenicVista } from './scenicVistas'
import { getTerrainHeight } from './terrainHeight'

const PRAYER_COLS = ['#1d4ed8', '#f8fafc', '#dc2626', '#15803d', '#f59e0b']

/** The Great Sanchi Stupa (3rd c. BCE, Madhya Pradesh) — iconic hemispherical Anda dome */
function GreatSanchiStupa({ x, z }: { x: number; z: number }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  return (
    <group position={[x, 0, z]} rotation={[0, -0.35, 0]} name="sanchi-great-stupa">
      <mesh castShadow receiveShadow position={[0, 1.35, 0]}>
        <cylinderGeometry args={[9.2, 9.6, 2.7, 36]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.14}
          color="#f0cfb0"
          roughness={0.78}
        />
      </mesh>
      <mesh position={[0, 2.85, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[9.0, 0.28, 8, 36]} />
        <meshStandardMaterial color="#d8ab7e" roughness={0.74} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 2.65, 0]}>
        <sphereGeometry args={[7.4, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.1}
          color="#edd2b6"
          roughness={0.82}
        />
      </mesh>
      <mesh castShadow position={[0, 10.1, 0]}>
        <boxGeometry args={[2.9, 1.15, 2.9]} />
        <meshStandardMaterial color="#c9935f" roughness={0.74} />
      </mesh>
      <mesh position={[0, 12.1, 0]}>
        <cylinderGeometry args={[0.14, 0.18, 3.2, 10]} />
        <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.22} />
      </mesh>
      {[11.4, 12.2, 13.0].map((cy, i) => (
        <mesh key={i} position={[0, cy, 0]}>
          <cylinderGeometry args={[1.35 - i * 0.32, 1.45 - i * 0.32, 0.22, 18]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
        </mesh>
      ))}
      <group position={[0, 0, 10.4]}>
        {[-2.2, 2.2].map((px) => (
          <mesh key={px} castShadow position={[px, 2.4, 0]}>
            <boxGeometry args={[0.65, 4.8, 0.65]} />
            <meshStandardMaterial color="#e0b284" roughness={0.72} />
          </mesh>
        ))}
        {[4.2, 5.0, 5.8].map((by, bi) => (
          <mesh key={bi} castShadow position={[0, by, 0]}>
            <boxGeometry args={[6.2 + bi * 0.5, 0.42, 0.58]} />
            <meshStandardMaterial color="#f0c89e" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/**
 * Bishnupur Terracotta Temple (Bankura, West Bengal) — iconic curved bangla-chala roof,
 * triple recessed portico arches, Pancharatna corner turrets & warm fired-clay reliefs!
 */
function BishnupurTerracottaTemple({ x, z }: { x: number; z: number }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const mood = useRoyalStore((s) => s.weatherMood)
  return (
    <group position={[x, 0, z]} rotation={[0, -Math.PI * 0.55, 0]} name="bishnupur-terracotta-temple">
      {/* Stepped laterite & terracotta plinth */}
      <mesh castShadow receiveShadow position={[0, 0.65, 0]}>
        <boxGeometry args={[13.6, 1.3, 11.4]} />
        <meshStandardMaterial color="#9e4328" roughness={0.86} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 1.45, 0]}>
        <boxGeometry args={[11.8, 0.55, 9.8]} />
        <meshStandardMaterial color="#b45032" roughness={0.82} />
      </mesh>

      {/* Main carved fired-clay sanctum chamber */}
      <mesh castShadow receiveShadow position={[0, 4.2, 0]}>
        <boxGeometry args={[9.8, 5.0, 8.2]} />
        <meshStandardMaterial
          map={textures.sandstone}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.18}
          color="#c85a36"
          roughness={0.76}
        />
      </mesh>

      {/* Triple arched Bengali terracotta veranda openings glowing softly inside */}
      {[-2.8, 0, 2.8].map((ax, i) => (
        <group key={i} position={[ax, 3.6, 4.14]}>
          <mesh>
            <boxGeometry args={[1.9, 3.2, 0.16]} />
            <meshStandardMaterial
              color={mood === 'diwali' ? '#fef08a' : '#2d140e'}
              emissive={mood === 'diwali' ? '#f59e0b' : '#b45309'}
              emissiveIntensity={mood === 'diwali' ? 1.85 : 0.45}
            />
          </mesh>
          <mesh position={[0, 1.65, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.98, 0.98, 0.2, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#7f2b18" roughness={0.78} />
          </mesh>
          {/* Marigold & mango-leaf toran across each Bengali arched doorway */}
          {[-0.65, -0.32, 0, 0.32, 0.65].map((mx, mi) => (
            <mesh key={mi} position={[mx, 1.48 - Math.cos((mx / 0.65) * 1.4) * 0.14, 0.22]}>
              <sphereGeometry args={[0.13, 7, 6]} />
              <meshStandardMaterial color={mi % 3 === 1 ? '#15803d' : '#f59e0b'} roughness={0.68} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Twin brass deepam lamps flanking Bishnupur's central arch */}
      {[-1.55, 1.55].map((lx) => (
        <group key={lx} position={[lx, 1.72, 4.48]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.06, 0.18, 0.84, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        </group>
      ))}

      {/* Ornamental lotus terracotta relief frieze band */}
      <mesh position={[0, 6.45, 0]}>
        <boxGeometry args={[10.4, 0.48, 8.8]} />
        <meshStandardMaterial color="#91341d" roughness={0.78} />
      </mesh>

      {/* Curved Bangla-chala drooping eaves roof (signature Bengali silhouette!) */}
      <group position={[0, 6.85, 0]}>
        <mesh castShadow position={[0, 0.45, 0]} scale={[1.18, 0.24, 1.0]}>
          <sphereGeometry args={[5.4, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#b94827" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[11.2, 0.42, 9.6]} />
          <meshStandardMaterial color="#8f321c" roughness={0.76} />
        </mesh>
      </group>

      {/* Pancharatna (five-jewelled) central & corner terracotta shikhara towers */}
      {[
        { tx: 0, tz: 0, s: 1.0, h: 3.8 },
        { tx: -3.5, tz: 2.7, s: 0.58, h: 2.3 },
        { tx: 3.5, tz: 2.7, s: 0.58, h: 2.3 },
        { tx: -3.5, tz: -2.7, s: 0.58, h: 2.3 },
        { tx: 3.5, tz: -2.7, s: 0.58, h: 2.3 },
      ].map((tw, i) => (
        <group key={i} position={[tw.tx, 7.65, tw.tz]} scale={[tw.s, 1, tw.s]}>
          <mesh castShadow position={[0, tw.h * 0.5, 0]}>
            <cylinderGeometry args={[0.92, 1.85, tw.h, 8]} />
            <meshStandardMaterial color="#cf603a" roughness={0.72} />
          </mesh>
          <mesh position={[0, tw.h + 0.3, 0]}>
            <torusGeometry args={[0.85, 0.2, 8, 16]} />
            <meshStandardMaterial color="#9e3d21" roughness={0.7} />
          </mesh>
          <mesh position={[0, tw.h + 0.9, 0]}>
            <coneGeometry args={[0.32, 0.95, 10]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Kedarnath / Badrinath-inspired Himalayan Granite Mountain Temple crowning the North Axis */
function HimalayanStoneTemple({ x, z }: { x: number; z: number }) {
  const textures = useMemo(() => getRoyalTextures(), [])
  const shikharaGeo = useMemo(() => getShikharaGeometry(), [])
  const amalakaGeo = useMemo(() => getAmalakaGeometry(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])
  const bellRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (bellRef.current) {
      bellRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.4) * 0.08
    }
  })

  return (
    <group position={[x, 0, z]} rotation={[0, 0, 0]} name="kedarnath-himalayan-temple">
      <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
        <boxGeometry args={[12.8, 2.2, 15.6]} />
        <meshStandardMaterial
          map={textures.slateAshlar}
          bumpMap={textures.slateAshlarBump}
          bumpScale={0.22}
          color="#8292a3"
          roughness={0.86}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 4.2, -1.6]}>
        <boxGeometry args={[8.6, 4.4, 9.4]} />
        <meshStandardMaterial
          map={textures.slateAshlar}
          bumpMap={textures.slateAshlarBump}
          bumpScale={0.2}
          color="#96a5b5"
          roughness={0.84}
        />
      </mesh>
      <mesh castShadow position={[0, 5.8, 4.2]}>
        <boxGeometry args={[7.4, 2.8, 5.2]} />
        <meshStandardMaterial
          map={textures.slateAshlar}
          bumpMap={textures.slateAshlarBump}
          bumpScale={0.18}
          color="#8898a8"
          roughness={0.84}
        />
      </mesh>
      <mesh castShadow position={[0, 7.6, 4.2]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[5.5, 2.4, 4]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.72} />
      </mesh>
      {[-1.32, 1.32].map((dx) => (
        <mesh key={dx} castShadow position={[dx, 3.85, 6.82]}>
          <boxGeometry args={[0.42, 3.1, 0.34]} />
          <meshStandardMaterial color="#5c3620" roughness={0.82} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 5.45, 6.84]}>
        <boxGeometry args={[3.35, 0.38, 0.42]} />
        <meshStandardMaterial color="#4a2b18" roughness={0.8} />
      </mesh>
      {[-1.15, -0.76, -0.38, 0, 0.38, 0.76, 1.15].map((mx, i) => (
        <mesh key={i} position={[mx, 5.14 - Math.abs(i - 3) * 0.04, 7.06]}>
          <sphereGeometry args={[0.16, 7, 6]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#f59e0b' : '#ea580c'} roughness={0.68} />
        </mesh>
      ))}
      <group ref={bellRef} position={[0, 6.22, 7.3]}>
        <mesh position={[0, -0.35, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.7, 6]} />
          <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.82, 0]}>
          <cylinderGeometry args={[0.18, 0.38, 0.52, 12]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
        </mesh>
      </group>
      <mesh position={[0, 3.8, 6.86]}>
        <boxGeometry args={[2.1, 2.8, 0.16]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.35} />
      </mesh>
      {/* Twin brass deepam oil lamps flanking Kedarnath sanctum entrance */}
      {[-1.9, 1.9].map((lx) => (
        <group key={lx} position={[lx, 2.22, 7.12]}>
          <mesh position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.07, 0.2, 0.96, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.04, 0]}>
            <sphereGeometry args={[0.13, 8, 8]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        </group>
      ))}
      <mesh geometry={shikharaGeo} castShadow position={[0, 6.4, -1.6]} scale={[0.98, 0.8, 0.98]}>
        <meshStandardMaterial
          map={textures.slateAshlar}
          bumpMap={textures.slateAshlarBump}
          bumpScale={0.16}
          color="#a3b2c2"
          roughness={0.78}
        />
      </mesh>
      <mesh geometry={amalakaGeo} position={[0, 17.5, -1.6]} scale={[0.78, 0.72, 0.78]}>
        <meshStandardMaterial color="#e2e8f0" roughness={0.62} />
      </mesh>
      <mesh geometry={kalashaGeo} position={[0, 18.4, -1.6]} scale={[1.05, 1.15, 1.05]}>
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>
      <mesh position={[1.1, 19.3, -1.6]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.48, 2.3, 3]} />
        <meshStandardMaterial color={royal.saffronSilk} roughness={0.62} />
      </mesh>
    </group>
  )
}

/** Tawang-inspired Eastern Himalayan Monastery Gompa proudly crowning Arunachal Pradesh */
function ArunachalTawangGompa({ x, z }: { x: number; z: number }) {
  const wheelRefs = useRef<(Group | null)[]>([])
  const flagRefs = useRef<(Mesh | null)[]>([])
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    wheelRefs.current.forEach((w, i) => {
      if (w) w.rotation.y = t * (0.95 + i * 0.14)
    })
    flagRefs.current.forEach((f, i) => {
      if (!f) return
      f.rotation.x = Math.sin(t * 2.6 + i * 0.7) * 0.18
      f.rotation.z = Math.cos(t * 2.1 + i * 0.9) * 0.08
    })
  })

  return (
    <group position={[x, groundY, z]} rotation={[0, -0.35, 0]} name="arunachal-tawang-gompa">
      {/* Retaining stone plinth anchored deeply into mountain slope */}
      <mesh castShadow receiveShadow position={[0, -5.5, 0.8]}>
        <boxGeometry args={[18.8, 12.0, 14.8]} />
        <meshStandardMaterial color="#475161" roughness={0.94} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.45, 1.2]}>
        <boxGeometry args={[17.8, 0.9, 13.8]} />
        <meshStandardMaterial color="#64748b" roughness={0.92} />
      </mesh>
      {/* Stone lower sanctuary wall with maroon belt molding */}
      <mesh castShadow receiveShadow position={[0, 1.8, 0]}>
        <boxGeometry args={[14.5, 2.6, 10.5]} />
        <meshStandardMaterial color="#545e6e" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.05, 0]}>
        <boxGeometry args={[14.8, 0.28, 10.8]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.78} />
      </mesh>
      {/* Cream-white monastery assembly hall */}
      <mesh castShadow position={[0, 5.2, 0]}>
        <boxGeometry args={[12.4, 4.6, 8.6]} />
        <meshStandardMaterial color="#f8f3ea" roughness={0.82} />
      </mesh>
      {/* Timber balcony deck & carved red veranda pillars across the front facade */}
      <mesh castShadow position={[0, 3.12, 4.75]}>
        <boxGeometry args={[12.8, 0.22, 1.4]} />
        <meshStandardMaterial color="#5c3620" roughness={0.84} />
      </mesh>
      {[-5.4, -2.7, 0, 2.7, 5.4].map((px) => (
        <group key={`tp-${px}`} position={[px, 5.2, 5.15]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.16, 0.19, 4.05, 8]} />
            <meshStandardMaterial color="#9f1239" roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.98, 0]}>
            <boxGeometry args={[0.72, 0.24, 0.56]} />
            <meshStandardMaterial color="#d97706" roughness={0.58} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 4.0, 5.2]}>
        <boxGeometry args={[11.2, 0.14, 0.14]} />
        <meshStandardMaterial color="#7c2d12" roughness={0.82} />
      </mesh>
      {/* Rich maroon frieze & gold decorative cornice brackets */}
      <mesh position={[0, 7.6, 0]}>
        <boxGeometry args={[13.2, 1.0, 9.4]} />
        <meshStandardMaterial color="#881337" roughness={0.76} />
      </mesh>
      {[-5.2, -3.4, -1.7, 0, 1.7, 3.4, 5.2].map((bx) => (
        <mesh key={`br-${bx}`} position={[bx, 7.3, 4.78]}>
          <boxGeometry args={[0.3, 0.34, 0.42]} />
          <meshStandardMaterial color={royal.gold} metalness={0.72} roughness={0.32} />
        </mesh>
      ))}
      {/* Golden tiered hip roof + corner dragon-horn upturned finials */}
      <mesh castShadow position={[0, 9.25, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[8.7, 2.9, 4]} />
        <meshStandardMaterial color={royal.gold} metalness={0.84} roughness={0.22} />
      </mesh>
      {[
        [-5.9, -4.3],
        [5.9, -4.3],
        [-5.9, 4.3],
        [5.9, 4.3],
      ].map(([cx, cz], ci) => (
        <mesh key={`fin-${ci}`} position={[cx, 8.35, cz]} rotation={[cz > 0 ? 0.35 : -0.35, 0, cx > 0 ? -0.35 : 0.35]}>
          <coneGeometry args={[0.24, 1.15, 6]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.16} />
        </mesh>
      ))}
      <mesh position={[0, 11.25, 0]}>
        <coneGeometry args={[0.48, 2.1, 8]} />
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>
      {/* Glowing carved sanctuary windows with timber frames, sills & painted shutters */}
      {[-3.4, 0, 3.4].map((wx) => (
        <group key={wx} position={[wx, 5.15, 4.36]}>
          <mesh>
            <boxGeometry args={[1.18, 1.62, 0.12]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.25} />
          </mesh>
          <mesh position={[-0.7, 0, 0.06]}>
            <boxGeometry args={[0.26, 1.66, 0.12]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.78} />
          </mesh>
          <mesh position={[0.7, 0, 0.06]}>
            <boxGeometry args={[0.26, 1.66, 0.12]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.88, 0.1]}>
            <boxGeometry args={[1.62, 0.18, 0.24]} />
            <meshStandardMaterial color="#4a2b18" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.98, 0.08]}>
            <boxGeometry args={[1.76, 0.28, 0.22]} />
            <meshStandardMaterial color="#881337" roughness={0.76} />
          </mesh>
          <mesh position={[0, 1.18, 0.14]}>
            <boxGeometry args={[1.94, 0.12, 0.2]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      ))}
      {/* Grand red-lacquer entrance doorway */}
      <mesh position={[0, 1.72, 5.3]}>
        <boxGeometry args={[2.1, 2.35, 0.18]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
      </mesh>
      <mesh position={[0, 2.98, 5.38]}>
        <boxGeometry args={[2.8, 0.26, 0.36]} />
        <meshStandardMaterial color={royal.gold} metalness={0.82} roughness={0.25} />
      </mesh>
      {/* Spinning gilded prayer wheels */}
      {[-2.4, 0, 2.4].map((px, i) => (
        <group key={px} position={[px, 1.65, 6.2]}>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 1.2, 6]} />
            <meshStandardMaterial color="#4a2b18" roughness={0.86} />
          </mesh>
          <group
            ref={(g) => {
              wheelRefs.current[i] = g
            }}
            position={[0, 0.22, 0]}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.88, 12]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.44, 0.44, 0.14, 12]} />
              <meshStandardMaterial color="#9f1239" roughness={0.62} />
            </mesh>
          </group>
        </group>
      ))}
      {/* Courtyard flag rope & gently fluttering Tibetan prayer flags */}
      {[-5.9, 5.9].map((px) => (
        <mesh key={`fp-${px}`} position={[px, 2.5, 6.2]}>
          <cylinderGeometry args={[0.07, 0.1, 4.2, 6]} />
          <meshStandardMaterial color="#4a2b18" roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, 4.3, 6.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 11.8, 5]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
      </mesh>
      {PRAYER_COLS.map((c, i) => (
        <mesh
          key={i}
          ref={(m) => {
            flagRefs.current[i] = m
          }}
          position={[-4.5 + i * 2.25, 3.82, 6.2]}
        >
          <boxGeometry args={[1.32, 0.94, 0.05]} />
          <meshStandardMaterial color={c} roughness={0.82} />
        </mesh>
      ))}
    </group>
  )
}

/** Graceful brass Deepstambh temple oil-lamp tower glowing softly at Sunset & Diwali Night */
function BrassDeepstambh({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  const flameRefs = useRef<(MeshStandardMaterial | null)[]>([])

  useFrame(({ clock }) => {
    const mood = useRoyalStore.getState().weatherMood
    const base = mood === 'diwali' ? 3.8 : mood === 'sunset' ? 2.6 : mood === 'monsoon' ? 1.8 : 0.72
    const flicker = Math.sin(clock.elapsedTime * 7.5 + x) * 0.28
    flameRefs.current.forEach((m, i) => {
      if (m) m.emissiveIntensity = Math.max(0.4, base + (i % 2 === 0 ? flicker : -flicker * 0.6))
    })
  })

  return (
    <group position={[x, 0, z]} scale={[scale, scale, scale]} name="brass-deepstambh">
      <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.92, 1.18, 0.9, 10]} />
        <meshStandardMaterial color="#7a4c28" roughness={0.76} />
      </mesh>
      <mesh castShadow position={[0, 2.7, 0]}>
        <cylinderGeometry args={[0.24, 0.56, 3.8, 14]} />
        <meshStandardMaterial color={royal.gold} metalness={0.88} roughness={0.24} />
      </mesh>
      {[1.6, 2.65, 3.7].map((ty, ti) => {
        const r = 1.0 - ti * 0.22
        return (
          <group key={ti} position={[0, ty, 0]}>
            <mesh>
              <torusGeometry args={[r, 0.08, 8, 18]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.18} />
            </mesh>
            {[0, 1.57, 3.14, 4.71].map((ang, ai) => (
              <mesh key={ai} position={[Math.cos(ang) * r, 0.14, Math.sin(ang) * r]}>
                <octahedronGeometry args={[0.13, 0]} />
                <meshStandardMaterial
                  ref={(m) => {
                    flameRefs.current[ti * 4 + ai] = m
                  }}
                  color="#fef08a"
                  emissive="#f59e0b"
                  emissiveIntensity={0.85}
                />
              </mesh>
            ))}
          </group>
        )
      })}
      <mesh position={[0, 4.78, 0]}>
        <octahedronGeometry args={[0.26, 1]} />
        <meshStandardMaterial
          ref={(m) => {
            flameRefs.current[12] = m
          }}
          color="#fef08a"
          emissive="#fb923c"
          emissiveIntensity={1.1}
        />
      </mesh>
    </group>
  )
}

/** Proud dancing Indian Peacock fanning its iridescent emerald-teal-gold plumage */
function DancingPeacock({ x, z, rot = -0.6 }: { x: number; z: number; rot?: number }) {
  const fanRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)
  const featherAngles = useMemo(() => [-1.08, -0.82, -0.55, -0.28, 0, 0.28, 0.55, 0.82, 1.08], [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (fanRef.current) {
      fanRef.current.rotation.z = Math.sin(t * 2.4) * 0.08
      const s = 0.96 + Math.sin(t * 1.35) * 0.08
      fanRef.current.scale.set(s, s, 1)
    }
    if (bodyRef.current) {
      bodyRef.current.rotation.y = Math.sin(t * 0.85) * 0.35
      bodyRef.current.position.y = 0.14 + Math.abs(Math.sin(t * 2.2)) * 0.06
    }
  })

  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]} scale={[1.38, 1.38, 1.38]} name="dancing-peacock">
      <group ref={bodyRef}>
        {[-0.16, 0.16].map((lx) => (
          <mesh key={lx} position={[lx, 0.35, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.72, 6]} />
            <meshStandardMaterial color="#b48a46" roughness={0.65} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 0.82, 0]} scale={[0.72, 0.62, 1.24]}>
          <sphereGeometry args={[0.42, 16, 12]} />
          <meshStandardMaterial color="#0d4f8b" metalness={0.52} roughness={0.28} />
        </mesh>
        <mesh castShadow position={[0, 1.26, 0.36]} rotation={[-0.18, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.16, 0.85, 10]} />
          <meshStandardMaterial color="#0369a1" metalness={0.58} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.72, 0.44]}>
          <sphereGeometry args={[0.15, 12, 10]} />
          <meshStandardMaterial color="#0284c7" metalness={0.6} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.7, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.045, 0.18, 8]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.42} />
        </mesh>
        <mesh position={[0, 1.9, 0.42]} rotation={[-0.25, 0, 0]}>
          <coneGeometry args={[0.09, 0.18, 6]} />
          <meshStandardMaterial color="#0f766e" metalness={0.5} roughness={0.28} />
        </mesh>
        <group ref={fanRef} position={[0, 0.96, -0.34]}>
          {featherAngles.map((ang, i) => (
            <group key={i} rotation={[0, 0, ang]}>
              <mesh position={[0, 0.98, 0]}>
                <boxGeometry args={[0.24, 1.95, 0.04]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#059669' : '#0f766e'}
                  metalness={0.48}
                  roughness={0.28}
                />
              </mesh>
              <mesh position={[0, 1.78, 0.03]}>
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#10b981"
                  emissiveIntensity={0.42}
                  metalness={0.62}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 1.78, 0.08]}>
                <sphereGeometry args={[0.07, 7, 7]} />
                <meshStandardMaterial color="#1d4ed8" metalness={0.65} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

/** Vivekananda Rock Memorial standing proudly in the Indian Ocean off Kanyakumari! */
function VivekanandaRockMemorial({ x, z }: { x: number; z: number }) {
  const roofGeo = useMemo(() => getSamvaranaRoofGeometry(), [])
  const kalashaGeo = useMemo(() => getKalashaFinialGeometry(), [])
  return (
    <group position={[x, -0.5, z]} name="kanyakumari-vivekananda-rock">
      <mesh castShadow receiveShadow position={[0, 1.1, 0]} scale={[1.35, 0.55, 1.1]}>
        <dodecahedronGeometry args={[6.4, 2]} />
        <meshStandardMaterial color="#4b4744" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.22, 0]}>
        <ringGeometry args={[7.4, 9.8, 28]} />
        <meshBasicMaterial color="#e0f7fa" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      <mesh castShadow position={[0, 3.1, 0]}>
        <boxGeometry args={[7.8, 1.2, 6.2]} />
        <meshStandardMaterial color="#b56c54" roughness={0.78} />
      </mesh>
      <mesh castShadow position={[0, 5.2, 0]}>
        <boxGeometry args={[5.8, 3.1, 4.6]} />
        <meshStandardMaterial color="#cf8062" roughness={0.74} />
      </mesh>
      <mesh position={[0, 4.9, -2.36]}>
        <boxGeometry args={[1.4, 2.1, 0.14]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
      </mesh>
      <mesh
        geometry={roofGeo}
        castShadow
        position={[0, 6.75, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[2.65, 2.6, 2.65]}
      >
        <meshStandardMaterial color="#7a3e2c" roughness={0.62} />
      </mesh>
      <mesh geometry={kalashaGeo} position={[0, 10.25, 0]} scale={[0.72, 0.85, 0.72]}>
        <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
      </mesh>
    </group>
  )
}

/** Organic sculpted snow-dwelling Himalayan Yak grounded cleanly onto terrain */
function HimalayanYak({ x, z, rot = 0 }: { x: number; z: number; rot?: number }) {
  const ref = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ref.current) ref.current.rotation.y = rot + Math.sin(t * 0.35 + x) * 0.14
    if (headRef.current) headRef.current.rotation.x = Math.sin(t * 0.9 + x) * 0.16
    if (tailRef.current) tailRef.current.rotation.z = Math.sin(t * 2.2 + x) * 0.24
  })
  return (
    <group ref={ref} position={[x, groundY, z]} rotation={[0, rot, 0]}>
      {[
        [-0.48, 0.72],
        [0.48, 0.72],
        [-0.48, -0.72],
        [0.48, -0.72],
      ].map(([lx, lz], i) => (
        <mesh key={i} castShadow position={[lx, 0.45, lz]}>
          <cylinderGeometry args={[0.17, 0.13, 0.92, 10]} />
          <meshStandardMaterial color="#1f1f23" roughness={0.94} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 1.38, 0]} scale={[0.94, 0.96, 1.52]}>
        <sphereGeometry args={[0.95, 18, 14]} />
        <meshStandardMaterial color="#27272a" roughness={0.94} />
      </mesh>
      <mesh castShadow position={[0, 1.9, 0.42]} scale={[0.8, 0.66, 0.88]}>
        <sphereGeometry args={[0.72, 14, 12]} />
        <meshStandardMaterial color="#1f1f23" roughness={0.96} />
      </mesh>
      {/* Rounded shaggy skirt (replaces sharp box!) */}
      <mesh position={[0, 0.95, 0.04]} scale={[1.05, 0.44, 1.48]}>
        <sphereGeometry args={[0.82, 14, 10]} />
        <meshStandardMaterial color="#18181b" roughness={0.96} />
      </mesh>
      <group ref={headRef} position={[0, 1.65, 1.18]}>
        <mesh castShadow>
          <sphereGeometry args={[0.52, 14, 12]} />
          <meshStandardMaterial color="#27272a" roughness={0.94} />
        </mesh>
        <mesh position={[0, -0.14, 0.44]}>
          <sphereGeometry args={[0.26, 10, 8]} />
          <meshStandardMaterial color="#3f3f46" roughness={0.9} />
        </mesh>
        {[-0.48, 0.48].map((hx) => (
          <mesh key={hx} position={[hx, 0.36, 0.04]} rotation={[0.2, 0, hx > 0 ? -0.92 : 0.92]}>
            <coneGeometry args={[0.09, 0.84, 10]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.62} />
          </mesh>
        ))}
      </group>
      <group ref={tailRef} position={[0, 1.25, -1.35]}>
        <mesh position={[0, -0.35, -0.1]} rotation={[0.2, 0, 0]}>
          <coneGeometry args={[0.16, 0.85, 8]} />
          <meshStandardMaterial color="#18181b" roughness={0.95} />
        </mesh>
      </group>
    </group>
  )
}

/** Smoother sculpted prowling Royal Bengal Tiger grounded onto terrain height */
function BengalTiger({ x, z, phase = 0 }: { x: number; z: number; phase?: number }) {
  const ref = useRef<Group>(null)
  const tailRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const legRefs = useRef<(Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.45 + phase
    const walk = clock.elapsedTime * 4.2 + phase
    if (ref.current) {
      const tx = x + Math.sin(t) * 4.4
      const tz = z + Math.cos(t) * 2.8
      const gy = Math.max(0, getTerrainHeight(tx, tz))
      ref.current.position.set(tx, gy + Math.abs(Math.sin(walk)) * 0.08, tz)
      ref.current.rotation.y = Math.atan2(Math.cos(t) * 4.4, -Math.sin(t) * 2.8)
    }
    legRefs.current.forEach((leg, i) => {
      if (!leg) return
      const dir = i === 0 || i === 3 ? 1 : -1
      leg.rotation.x = Math.sin(walk) * 0.34 * dir
    })
    if (headRef.current) headRef.current.position.y = 1.22 + Math.sin(walk * 0.5) * 0.05
    if (tailRef.current) tailRef.current.rotation.y = Math.sin(clock.elapsedTime * 3.4 + phase) * 0.36
  })

  return (
    <group ref={ref} position={[x, 0, z]}>
      {[
        [-0.32, 0.56],
        [0.32, 0.56],
        [-0.32, -0.56],
        [0.32, -0.56],
      ].map(([lx, lz], i) => (
        <mesh
          key={i}
          ref={(m) => {
            legRefs.current[i] = m
          }}
          castShadow
          position={[lx, 0.48, lz]}
        >
          <cylinderGeometry args={[0.13, 0.14, 0.96, 10]} />
          <meshStandardMaterial color="#d97706" roughness={0.76} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 1.0, 0]} scale={[0.76, 0.72, 1.6]}>
        <sphereGeometry args={[0.64, 18, 14]} />
        <meshStandardMaterial color="#ea580c" roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.76, 0.05]} scale={[0.56, 0.32, 1.32]}>
        <sphereGeometry args={[0.58, 14, 10]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.8} />
      </mesh>
      {/* Curved wrap-around black dorsal stripes */}
      {[-0.42, -0.1, 0.24, 0.52].map((sz, i) => (
        <mesh key={i} position={[0, 1.08, sz]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.42, 0.048, 6, 14, Math.PI]} />
          <meshStandardMaterial color="#1c1917" roughness={0.9} />
        </mesh>
      ))}
      <group ref={headRef} position={[0, 1.22, 1.06]}>
        <mesh castShadow>
          <sphereGeometry args={[0.38, 16, 12]} />
          <meshStandardMaterial color="#ea580c" roughness={0.74} />
        </mesh>
        <mesh position={[0, -0.12, 0.28]}>
          <sphereGeometry args={[0.21, 12, 10]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.78} />
        </mesh>
        {[-0.28, 0.28].map((ex) => (
          <mesh key={ex} position={[ex, 0.3, -0.08]}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <meshStandardMaterial color="#1c1917" roughness={0.84} />
          </mesh>
        ))}
      </group>
      <group ref={tailRef} position={[0, 1.06, -0.98]}>
        <mesh position={[0, 0.14, -0.48]} rotation={[-0.32, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.08, 1.15, 10]} />
          <meshStandardMaterial color="#d97706" roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

/** Graceful leaping coastal spinner dolphins with splash rings */
function CoastalDolphinPod({ x, z, phase = 0 }: { x: number; z: number; phase?: number }) {
  const refs = useRef<(Group | null)[]>([])
  const ringRefs = useRef<(Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((d, i) => {
      if (!d) return
      const cyc = (t * 0.45 + phase + i * 0.35) % 1
      const leap = cyc < 0.5 ? Math.sin((cyc / 0.5) * Math.PI) * 4.2 - 1.0 : -1.8
      d.position.y = leap
      d.visible = cyc < 0.5
      d.rotation.x = Math.cos((cyc / 0.5) * Math.PI) * 0.88
      const ring = ringRefs.current[i]
      if (ring) {
        const splash = cyc >= 0.48 && cyc <= 0.82 ? (cyc - 0.48) / 0.34 : -1
        ring.visible = splash >= 0
        if (splash >= 0) {
          const s = 0.8 + splash * 3.0
          ring.scale.set(s, s, 1)
          const mat = ring.material as { opacity?: number }
          if (mat) mat.opacity = Math.max(0, 0.65 * (1 - splash))
        }
      }
    })
  })
  return (
    <group position={[x, 0, z]}>
      {[0, 1].map((i) => (
        <group key={i}>
          <group
            ref={(g) => {
              refs.current[i] = g
            }}
            position={[i * 3.8 - 1.9, -1.8, i * 2.2]}
          >
            <mesh scale={[0.45, 0.42, 1.82]}>
              <sphereGeometry args={[0.85, 16, 12]} />
              <meshStandardMaterial color="#64748b" roughness={0.24} metalness={0.28} />
            </mesh>
            <mesh position={[0, -0.05, 1.6]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.14, 0.65, 10]} />
              <meshStandardMaterial color="#78889b" roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.42, -0.15]} rotation={[-0.52, 0, 0]}>
              <coneGeometry args={[0.24, 0.72, 8]} />
              <meshStandardMaterial color="#475569" roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, -1.55]} scale={[1.8, 0.14, 0.68]}>
              <sphereGeometry args={[0.38, 10, 8]} />
              <meshStandardMaterial color="#475569" roughness={0.3} />
            </mesh>
          </group>
          <mesh
            ref={(m) => {
              ringRefs.current[i] = m
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[i * 3.8 - 1.9, -0.8, i * 2.2]}
            visible={false}
          >
            <ringGeometry args={[0.8, 1.25, 22]} />
            <meshBasicMaterial color="#e0f7fa" transparent opacity={0.55} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function DriftingIncenseWisps({ x, y, z }: { x: number; y: number; z: number }) {
  const groupRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    const t = clock.elapsedTime
    g.children.forEach((child, i) => {
      const cyc = (t * 0.24 + i * 0.2) % 1
      child.position.y = cyc * 6.5
      child.position.x = Math.sin(t * 0.9 + i * 1.7) * (0.4 + cyc * 1.2)
      const s = 0.55 + cyc * 1.45
      child.scale.set(s, s, s)
      const mat = (child as Mesh).material as { opacity?: number }
      if (mat) mat.opacity = (1 - cyc) * 0.26
    })
  })
  return (
    <group ref={groupRef} position={[x, y, z]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.62, 8, 6]} />
          <meshBasicMaterial color="#f8f2e8" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

function SoaringSkyFlock({
  centerX,
  centerY,
  centerZ,
  radius,
}: {
  centerX: number
  centerY: number
  centerZ: number
  radius: number
}) {
  const groupRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.24
    if (!groupRef.current) return
    groupRef.current.children.forEach((bird, i) => {
      const a = t + i * 0.52
      const bx = centerX + Math.cos(a) * (radius + (i % 3) * 4)
      const bz = centerZ + Math.sin(a) * (radius * 0.65)
      const by = centerY + Math.sin(t * 2 + i) * 1.8
      bird.position.set(bx, by, bz)
      bird.rotation.y = -a
      bird.rotation.z = Math.sin(clock.elapsedTime * 6 + i * 1.4) * 0.22
    })
  })
  return (
    <group ref={groupRef}>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i}>
          <mesh position={[-0.75, 0, 0]} rotation={[0, 0, 0.25]}>
            <boxGeometry args={[1.5, 0.08, 0.42]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0.75, 0, 0]} rotation={[0, 0, -0.25]}>
            <boxGeometry args={[1.5, 0.08, 0.42]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function HeritagePlaqueMarker({ x, z, vista }: { x: number; z: number; vista?: ScenicVista }) {
  const orbRef = useRef<Mesh>(null)
  const portalRef = useContext(HtmlPortalContext)
  const [hovered, setHovered] = useState(false)
  const [near, setNear] = useState(false)
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])

  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = 'pointer'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  useFrame(({ clock }) => {
    if (orbRef.current) {
      orbRef.current.position.y = 3.25 + Math.sin(clock.elapsedTime * 2.2 + x) * 0.22
      orbRef.current.rotation.y += hovered ? 0.055 : 0.025
    }
    const isClose = Math.hypot(elephantState.position.x - x, elephantState.position.z - z) < 24
    if (isClose !== near) setNear(isClose)
  })

  if (!vista) return null

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    playBrassBellRing()
    useRoyalStore.getState().setActiveVista(vista)
  }
  const showLabel = hovered || near

  return (
    <group
      position={[x, groundY, z]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.42, 0.65, 2.2, 10]} />
        <meshStandardMaterial color="#b97742" roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.32, 0]}>
        <cylinderGeometry args={[0.52, 0.56, 0.24, 10]} />
        <meshStandardMaterial color={royal.gold} metalness={0.86} roughness={0.22} />
      </mesh>
      <mesh ref={orbRef} position={[0, 3.25, 0]} scale={hovered ? 1.24 : 1}>
        <octahedronGeometry args={[0.46, 0]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive={vista.accentColor}
          emissiveIntensity={hovered ? 2.4 : 1.65}
          metalness={0.4}
          roughness={0.2}
        />
      </mesh>
      {showLabel && (
        <Html
          portal={portalRef?.current ? (portalRef as RefObject<HTMLElement>) : undefined}
          position={[0, 4.7, 0]}
          center
          distanceFactor={38}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="royal-plaque-label">
            <span className="royal-plaque-dot" style={{ background: vista.accentColor }} />
            <span>{vista.label}</span>
          </div>
        </Html>
      )}
    </group>
  )
}

/** Iconic Sacred Indian Banyan Tree with spreading limbs, hanging aerial roots & soft layered canopy */
function SacredBanyanTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY, z]} scale={[scale, scale, scale]}>
      {/* Broad fluted main trunk */}
      <mesh castShadow position={[0, 2.2, 0]}>
        <cylinderGeometry args={[0.72, 1.15, 4.4, 10]} />
        <meshStandardMaterial color="#594131" roughness={0.94} />
      </mesh>
      {/* Spreading crooked boughs */}
      {[0, 2.1, 4.2].map((ang, bi) => (
        <mesh
          key={bi}
          castShadow
          position={[Math.cos(ang) * 1.6, 3.6, Math.sin(ang) * 1.6]}
          rotation={[Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55]}
        >
          <cylinderGeometry args={[0.28, 0.48, 3.6, 8]} />
          <meshStandardMaterial color="#594131" roughness={0.94} />
        </mesh>
      ))}
      {/* Hanging aerial prop roots anchoring back into the soil */}
      {[
        [2.4, 1.2],
        [-2.2, 1.4],
        [0.4, -2.5],
        [-1.4, -2.1],
      ].map(([rx, rz], ri) => (
        <mesh key={ri} position={[rx, 2.1, rz]}>
          <cylinderGeometry args={[0.08, 0.12, 4.2, 6]} />
          <meshStandardMaterial color="#684c38" roughness={0.95} />
        </mesh>
      ))}
      {/* Soft rounded overlapping canopy lobes */}
      {[
        [0, 5.4, 0, 3.4, 1.55],
        [2.3, 4.8, 1.1, 2.4, 1.3],
        [-2.4, 4.7, 1.0, 2.5, 1.32],
        [0.2, 4.9, -2.3, 2.6, 1.28],
      ].map(([cx, cy, cz, cr, sy], ci) => (
        <mesh key={ci} castShadow position={[cx, cy, cz]} scale={[1.15, sy / cr + 0.35, 1.12]}>
          <sphereGeometry args={[cr, 14, 10]} />
          <meshStandardMaterial color={ci % 2 === 0 ? '#245e31' : '#2f723b'} roughness={0.86} />
        </mesh>
      ))}
    </group>
  )
}

/** Organic multi-tiered Central India Sal & Teak Forest Cluster grounded onto terrain */
function SalForestGrove({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={[scale, scale, scale]}>
      {[
        [0, 0, 1.1],
        [-5.2, 3.8, 0.92],
        [5.4, -2.6, 0.96],
        [-3.4, -4.8, 0.85],
        [4.2, 4.4, 0.88],
      ].map(([tx, tz, sc], i) => {
        const gy = Math.max(0, getTerrainHeight(x + tx * scale, z + tz * scale))
        return (
          <group key={i} position={[tx, gy / scale, tz]} scale={[sc, sc, sc]}>
            {/* Flared root-buttress trunk */}
            <mesh castShadow position={[0, 2.8, 0]}>
              <cylinderGeometry args={[0.26, 0.56, 5.6, 10]} />
              <meshStandardMaterial color="#4b3626" roughness={0.94} />
            </mesh>
            {/* Layered soft spherical leaf canopy (no angular flat dodecahedrons!) */}
            <mesh castShadow position={[0, 6.2, 0]} scale={[1.25, 0.84, 1.18]}>
              <sphereGeometry args={[2.85, 14, 10]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#1f522b' : '#2c6836'} roughness={0.86} />
            </mesh>
            <mesh castShadow position={[1.35, 7.5, -0.75]} scale={[0.92, 0.72, 0.9]}>
              <sphereGeometry args={[1.95, 12, 10]} />
              <meshStandardMaterial color="#3c7d3c" roughness={0.84} />
            </mesh>
            <mesh castShadow position={[-1.25, 7.1, 0.85]} scale={[0.88, 0.68, 0.88]}>
              <sphereGeometry args={[1.75, 12, 10]} />
              <meshStandardMaterial color="#2f6e34" roughness={0.86} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Feathered multi-tier Himalayan Deodar Pine cluster with natural angled boughs & soft frost-dusted crown tips */
function SnowyPineCluster({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  const groundY = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, groundY, z]} scale={[scale, scale, scale]}>
      {[
        [0, 0, 1.16, 0.02],
        [-4.0, 2.6, 0.92, -0.04],
        [3.8, -1.8, 0.98, 0.03],
      ].map(([px, pz, sc, tilt], i) => (
        <group key={i} position={[px, 0, pz]} scale={[sc, sc, sc]} rotation={[tilt, i * 1.1, -tilt * 0.8]}>
          <mesh castShadow position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.2, 0.42, 5.0, 9]} />
            <meshStandardMaterial color="#453024" roughness={0.94} />
          </mesh>
          {[3.0, 4.4, 5.75, 7.0, 8.15, 9.15].map((py, ti) => {
            const r = 3.05 - ti * 0.42
            const h = 2.55 - ti * 0.16
            return (
              <group key={ti} position={[0, py, 0]} rotation={[0.04 * (ti % 2 ? 1 : -1), ti * 0.72, 0.03 * (ti % 3 - 1)]}>
                <mesh castShadow>
                  <coneGeometry args={[r, h, 11]} />
                  <meshStandardMaterial color={ti % 2 === 0 ? '#1b3f2d' : '#234e37'} roughness={0.9} />
                </mesh>
                {/* Delicate snow dusting strictly on the upper boughs so pines look organic, never striped */}
                {ti >= 2 && (
                  <mesh position={[0, h * 0.31, 0]}>
                    <coneGeometry args={[r * 0.48, h * 0.38, 10]} />
                    <meshStandardMaterial color="#dbe7f2" roughness={0.86} />
                  </mesh>
                )}
              </group>
            )
          })}
        </group>
      ))}
    </group>
  )
}

/** Sundarbans aerial stilt-root Mangrove delta grove on the Bay of Bengal edge */
function SundarbansMangroves({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      {[
        [-5, 0],
        [0, 4],
        [5, -2],
        [-2, -5],
      ].map(([mx, mz], i) => (
        <group key={i} position={[mx, 0, mz]}>
          {[-0.8, 0.8, 0].map((rx, ri) => (
            <mesh key={ri} position={[rx, 1.1, (ri - 1) * 0.7]} rotation={[0.3 * (ri - 1), 0, -0.35 * rx]}>
              <cylinderGeometry args={[0.12, 0.2, 2.6, 8]} />
              <meshStandardMaterial color="#59402e" roughness={0.95} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 4.2, 0]} scale={[1.4, 0.72, 1.3]}>
            <sphereGeometry args={[2.35, 14, 10]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#1b5e36' : '#266f42'} roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Organic Western/Eastern Ghats forested ridge bluff with rounded canopy trees */
function CoastalGhatBluff({ x, z, rot = 0, scale = 1 }: { x: number; z: number; rot?: number; scale?: number }) {
  const gy = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, gy - 0.5, z]} rotation={[0, rot, 0]} scale={[scale, scale, scale]}>
      <mesh castShadow receiveShadow position={[0, 2.0, 0]} scale={[1.35, 0.74, 1.85]}>
        <dodecahedronGeometry args={[3.9, 2]} />
        <meshStandardMaterial color="#555248" roughness={0.94} />
      </mesh>
      <mesh castShadow position={[0, 4.0, 0.1]} scale={[1.18, 0.34, 1.58]}>
        <sphereGeometry args={[3.4, 14, 10]} />
        <meshStandardMaterial color="#2c6334" roughness={0.9} />
      </mesh>
      {[
        [-0.8, 4.6, -1.6, 0.95],
        [1.1, 4.4, 1.3, 0.85],
        [0.0, 4.9, 0.1, 1.1],
      ].map(([tx, ty, tz, ts], i) => (
        <group key={i} position={[tx, ty, tz]} scale={[ts, ts, ts]}>
          <mesh castShadow position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.16, 0.24, 1.9, 8]} />
            <meshStandardMaterial color="#4b3626" roughness={0.94} />
          </mesh>
          <mesh castShadow position={[0, 2.3, 0]} scale={[1.15, 0.84, 1.08]}>
            <sphereGeometry args={[1.55, 12, 10]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#1f542a' : '#2d6d37'} roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Desert Khejri Acacia scrub tree with gently curving trunk & umbrella canopy */
function DesertAcacia({ x, z }: { x: number; z: number }) {
  const gy = useMemo(() => Math.max(0, getTerrainHeight(x, z)), [x, z])
  return (
    <group position={[x, gy, z]}>
      <mesh castShadow position={[0, 1.8, 0]} rotation={[0, 0, 0.08]}>
        <cylinderGeometry args={[0.16, 0.3, 3.6, 8]} />
        <meshStandardMaterial color="#6e5034" roughness={0.94} />
      </mesh>
      <mesh castShadow position={[0.18, 3.7, 0]} scale={[1.65, 0.36, 1.45]}>
        <sphereGeometry args={[2.0, 14, 10]} />
        <meshStandardMaterial color="#657c3a" roughness={0.9} />
      </mesh>
    </group>
  )
}

/** Comprehensive Indigenous Bharat Regional Geography, Ancient Wonders, Flora & Fauna */
export function IndigenousBharatShowcase() {
  return (
    <group name="indigenous-bharat-showcase">
      {/* 1. COLD HIMALAYAS: Kedarnath crowning the North Axis [0, -68] + Tawang Gompa in Arunachal */}
      <HimalayanStoneTemple x={0} z={-68} />
      <BrassDeepstambh x={-10.5} z={-58} scale={1.05} />
      <BrassDeepstambh x={10.5} z={-58} scale={1.05} />
      <ArunachalTawangGompa x={180} z={-82} />
      <SnowyPineCluster x={-46} z={-162} scale={1.15} />
      <SnowyPineCluster x={-18} z={-168} scale={1.08} />
      <SnowyPineCluster x={-32} z={-178} scale={1.2} />
      <SnowyPineCluster x={-6} z={-152} scale={0.96} />
      <SnowyPineCluster x={114} z={-76} scale={1.0} />
      <SnowyPineCluster x={152} z={-88} scale={1.05} />
      <SnowyPineCluster x={196} z={-82} scale={1.12} />
      <HimalayanYak x={-38} z={-148} rot={0.6} />
      <HimalayanYak x={8} z={-112} rot={-0.8} />

      {/* 2. CENTRAL INDIA: Great Sanchi Stupa [-2, -32] (MP) + Bengal East: Bishnupur Terracotta Temple [74, -14] */}
      <GreatSanchiStupa x={-2} z={-32} />
      <BrassDeepstambh x={-11.5} z={-22} scale={1.08} />
      <BrassDeepstambh x={6.5} z={-22} scale={1.08} />
      <DancingPeacock x={11} z={-27} rot={-0.65} />
      <BishnupurTerracottaTemple x={74} z={-14} />
      <BrassDeepstambh x={65} z={-7} scale={0.94} />
      <SacredBanyanTree x={-26} z={12} scale={1.08} />
      <SacredBanyanTree x={28} z={58} scale={0.96} />
      <SalForestGrove x={-50} z={14} scale={0.92} />
      <SalForestGrove x={78} z={-32} scale={1.08} />
      <SalForestGrove x={34} z={-74} scale={0.96} />
      <SalForestGrove x={-34} z={-74} scale={1.0} />
      <BengalTiger x={76} z={-24} phase={0} />

      {/* 3. DESERTS OF RAJASTHAN & WHITE RANN OF KUTCH */}
      <DesertAcacia x={-72} z={-48} />
      <DesertAcacia x={-64} z={-66} />
      <DesertAcacia x={-88} z={-34} />

      {/* 4. EASTERN SUNDARBANS MANGROVE DELTA */}
      <SundarbansMangroves x={114} z={-18} />
      <BengalTiger x={112} z={-20} phase={2.4} />

      {/* 5. THREE-SIDED COASTAL RANGES & INDIAN OCEAN */}
      <CoastalGhatBluff x={-42} z={66} rot={0.45} scale={0.92} />
      <CoastalGhatBluff x={-36} z={86} rot={0.58} scale={0.86} />
      <CoastalGhatBluff x={-48} z={46} rot={0.28} scale={0.88} />
      <CoastalGhatBluff x={68} z={18} rot={-0.42} scale={0.92} />
      <CoastalGhatBluff x={42} z={46} rot={-0.5} scale={0.84} />
      <CoastalGhatBluff x={12} z={118} rot={-0.65} scale={0.8} />

      <VivekanandaRockMemorial x={-7.3} z={166} />
      <CoastalDolphinPod x={-76} z={96} phase={0} />
      <CoastalDolphinPod x={76} z={96} phase={0.42} />

      {/* 6. Temple incense wisps & soaring sky flocks */}
      <DriftingIncenseWisps x={32} y={10.2} z={-28} />
      <DriftingIncenseWisps x={0} y={7.6} z={-59} />
      <DriftingIncenseWisps x={180} y={Math.max(0, getTerrainHeight(180, -82)) + 8.2} z={-76} />
      <SoaringSkyFlock centerX={0} centerY={42} centerZ={-95} radius={44} />
      <SoaringSkyFlock centerX={-10} centerY={28} centerZ={118} radius={32} />

      {/* 7. Clickable heritage story plaques pairing ancient Indian excellence with the portfolio */}
      <HeritagePlaqueMarker x={28} z={-24} vista={getHeritageVistaById('heritage-sanchi')} />
      <HeritagePlaqueMarker x={7} z={-56} vista={getHeritageVistaById('heritage-kedarnath')} />
      <HeritagePlaqueMarker x={50} z={-2} vista={getHeritageVistaById('heritage-bishnupur')} />
      <HeritagePlaqueMarker x={175} z={-69} vista={getHeritageVistaById('heritage-tawang')} />
      <HeritagePlaqueMarker x={-7.3} z={154} vista={getHeritageVistaById('heritage-vivekananda')} />
      <HeritagePlaqueMarker x={-75} z={-26} vista={getHeritageVistaById('heritage-rann')} />
      <HeritagePlaqueMarker x={-72} z={124} vista={getHeritageVistaById('heritage-lakshadweep')} />
      <HeritagePlaqueMarker x={156} z={114} vista={getHeritageVistaById('heritage-andaman')} />
    </group>
  )
}
