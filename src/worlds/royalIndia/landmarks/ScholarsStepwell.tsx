import { useMemo } from 'react'
import { getDistrict } from '../districtLayout'
import { royal } from '../palette'
import { getRoyalTextures } from '../proceduralTextures'

/**
 * Kailasa Temple, Ellora Caves (Education) — One of the greatest monolithic
 * rock-cut engineering feats in human history: a dramatic sculpted U-shaped
 * dark basalt cliffside enclosing a freestanding multi-tiered carved temple,
 * twin tall monolithic Dhvaja Stambha victory pillars, freestanding carved
 * courtyard elephants, and pillared cave cloisters cut straight into rock.
 */
export function ScholarsStepwell() {
  const district = getDistrict('education')
  const textures = useMemo(() => getRoyalTextures(), [])

  const basalt = '#5d524a'
  const basaltDark = '#3e3631'
  const basaltMid = '#4d433d'
  const basaltCarved = '#7b6b60'
  const basaltHighlight = '#8f7d70'

  // Deterministic organic boulder clusters wrapping the cliff exterior & brow
  const rearCliffCrags = useMemo(
    () => [
      { pos: [-11.5, 11.2, -10.8], scale: [1.4, 0.9, 1.1], r: 3.1, c: basaltDark },
      { pos: [-7.2, 13.0, -10.6], scale: [1.6, 0.78, 1.15], r: 3.4, c: basaltMid },
      { pos: [-2.2, 14.2, -10.8], scale: [1.8, 0.85, 1.2], r: 3.5, c: basaltDark },
      { pos: [3.4, 13.8, -10.5], scale: [1.65, 0.82, 1.15], r: 3.4, c: basaltMid },
      { pos: [8.4, 12.4, -10.6], scale: [1.5, 0.78, 1.1], r: 3.3, c: basaltDark },
      { pos: [11.6, 10.6, -10.4], scale: [1.3, 0.9, 1.05], r: 2.9, c: basaltMid },
      // Outer rear rock buttresses breaking up the flat back wall
      { pos: [-9.2, 5.2, -12.3], scale: [1.35, 2.0, 0.95], r: 2.8, c: basaltMid },
      { pos: [-3.4, 6.0, -12.6], scale: [1.55, 2.15, 1.05], r: 2.9, c: basaltDark },
      { pos: [2.8, 5.6, -12.5], scale: [1.6, 2.1, 1.0], r: 2.9, c: basaltMid },
      { pos: [8.6, 4.8, -12.2], scale: [1.4, 1.9, 0.95], r: 2.7, c: basaltDark },
    ],
    []
  )

  const sideCliffCrags = useMemo(
    () => [
      // Outer cheek boulders breaking up side boxes
      { y: 2.6, z: -7.5, sx: 0.95, sy: 1.5, sz: 1.45, r: 2.6, c: basaltDark },
      { y: 4.4, z: -3.2, sx: 1.0, sy: 1.85, sz: 1.55, r: 2.7, c: basaltMid },
      { y: 3.8, z: 1.6, sx: 0.95, sy: 1.6, sz: 1.5, r: 2.6, c: basaltDark },
      { y: 3.2, z: 6.2, sx: 0.9, sy: 1.4, sz: 1.3, r: 2.4, c: basaltMid },
      // Upper jagged cliff brow ridges
      { y: 10.8, z: -6.8, sx: 1.2, sy: 0.65, sz: 1.45, r: 3.0, c: basaltDark },
      { y: 10.2, z: -1.8, sx: 1.15, sy: 0.6, sz: 1.5, r: 2.8, c: basaltMid },
      { y: 9.6, z: 3.6, sx: 1.1, sy: 0.58, sz: 1.35, r: 2.6, c: basaltDark },
      { y: 8.6, z: 7.4, sx: 1.05, sy: 0.62, sz: 1.15, r: 2.2, c: basaltMid },
    ],
    []
  )

  return (
    <group
      position={[district.position[0], 0, district.position[1]]}
      rotation={[0, district.facingYaw, 0]}
      name="landmark-education"
    >
      {/* Sunken carved basalt rock floor courtyard */}
      <mesh receiveShadow position={[0, 0.16, 0.2]}>
        <boxGeometry args={[22.0, 0.32, 21.6]} />
        <meshStandardMaterial color={basaltDark} roughness={0.93} />
      </mesh>
      {/* Slightly raised stone approach walkway inside the canyon */}
      <mesh receiveShadow position={[0, 0.34, 6.2]}>
        <boxGeometry args={[6.4, 0.08, 7.6]} />
        <meshStandardMaterial color={basaltCarved} roughness={0.88} />
      </mesh>

      {/* U-SHAPED MONOLITHIC ELLORA BASALT CLIFF AMPHITHEATER */}
      {/* Core recessed rock backing */}
      <mesh castShadow receiveShadow position={[0, 5.8, -10.0]}>
        <boxGeometry args={[22.4, 11.6, 3.8]} />
        <meshStandardMaterial color={basaltMid} roughness={0.96} flatShading />
      </mesh>
      {/* Horizontal carved volcanic strata ledges on inner rear cliff */}
      {[3.8, 7.2, 10.4].map((ly, i) => (
        <mesh key={`rear-strata-${i}`} castShadow receiveShadow position={[0, ly, -8.1 + i * 0.15]}>
          <boxGeometry args={[21.8, 0.75, 0.95]} />
          <meshStandardMaterial color={i % 2 === 0 ? basaltDark : basaltCarved} roughness={0.94} flatShading />
        </mesh>
      ))}
      {/* Rear rock crags & brow */}
      {rearCliffCrags.map((crag, i) => (
        <mesh
          key={`rear-crag-${i}`}
          castShadow
          receiveShadow
          position={crag.pos as [number, number, number]}
          scale={crag.scale as [number, number, number]}
          rotation={[0.18 * (i % 3), 0.55 * i, 0.12 * ((i % 2) ? 1 : -1)]}
        >
          <dodecahedronGeometry args={[crag.r, 0]} />
          <meshStandardMaterial color={crag.c} roughness={0.96} flatShading />
        </mesh>
      ))}

      {/* Side cliff walls wrapped in volcanic strata & carved cave cloisters */}
      {[-10.2, 10.2].map((cx) => {
        const inward = cx > 0 ? -1 : 1
        const outward = cx > 0 ? 1 : -1
        return (
          <group key={cx} position={[cx, 0, -0.4]}>
            {/* Stepped solid rock core (slightly shorter toward the front mouth like a real excavated canyon) */}
            <mesh castShadow receiveShadow position={[0, 4.9, -2.0]}>
              <boxGeometry args={[3.4, 9.8, 15.6]} />
              <meshStandardMaterial color={basalt} roughness={0.96} flatShading />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 3.8, 6.2]}>
              <boxGeometry args={[3.2, 7.6, 5.2]} />
              <meshStandardMaterial color={basaltMid} roughness={0.96} flatShading />
            </mesh>

            {/* Horizontal exterior & interior volcanic strata ribs */}
            {[2.8, 5.6, 8.2].map((ly, i) => (
              <mesh key={`s-strata-${i}`} castShadow position={[outward * 0.45, ly, -0.8]}>
                <boxGeometry args={[3.85, 0.68, 17.6 - i * 1.4]} />
                <meshStandardMaterial color={i % 2 === 0 ? basaltDark : basaltMid} roughness={0.95} flatShading />
              </mesh>
            ))}

            {/* Organic basalt boulders breaking up every flat outer face & brow */}
            {sideCliffCrags.map((crag, i) => (
              <mesh
                key={`s-crag-${i}`}
                castShadow
                receiveShadow
                position={[
                  crag.y > 8 ? outward * 0.15 : outward * 1.85,
                  crag.y,
                  crag.z,
                ]}
                scale={[crag.sx, crag.sy, crag.sz]}
                rotation={[0.3 * i, 0.7 * i + (cx > 0 ? 0.5 : 0), 0.15 * outward]}
              >
                <dodecahedronGeometry args={[crag.r, 0]} />
                <meshStandardMaterial color={crag.c} roughness={0.96} flatShading />
              </mesh>
            ))}

            {/* Carved pillared cave cloister galleries cut into the inner rock walls */}
            {[-4.2, 0.4, 4.8].map((gz) => (
              <group key={gz} position={[inward * 1.72, 2.25, gz]}>
                {/* Deep dark cave chamber recess */}
                <mesh position={[outward * 0.12, 0, 0]}>
                  <boxGeometry args={[0.32, 3.6, 2.9]} />
                  <meshStandardMaterial color="#1f1916" roughness={0.98} />
                </mesh>
                {/* Carved overhanging rock lintel */}
                <mesh position={[inward * 0.18, 1.95, 0]}>
                  <boxGeometry args={[0.58, 0.52, 3.4]} />
                  <meshStandardMaterial color={basaltCarved} roughness={0.88} />
                </mesh>
                {/* Twin flanking cave columns */}
                {[-1.35, 1.35].map((pz) => (
                  <mesh key={pz} position={[inward * 0.16, 0, pz]}>
                    <boxGeometry args={[0.48, 3.6, 0.42]} />
                    <meshStandardMaterial color={basaltCarved} roughness={0.86} />
                  </mesh>
                ))}
                {/* Warm flickering-tint brass cave diya glow recessed inside each cloister */}
                <mesh position={[outward * 0.02, -0.7, 0]}>
                  <sphereGeometry args={[0.24, 8, 8]} />
                  <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.6} />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}

      {/* FREESTANDING MONOLITHIC ROCK-CUT KAILASA TEMPLE at center of the cliff pit */}
      <group position={[0, 0.32, -2.2]}>
        {/* Wide sculpted lower plinth with recessed carved elephant-frieze belt */}
        <mesh castShadow receiveShadow position={[0, 0.75, 0]}>
          <boxGeometry args={[10.2, 1.5, 10.2]} />
          <meshStandardMaterial color={basaltCarved} roughness={0.86} />
        </mesh>
        <mesh castShadow position={[0, 1.75, 0]}>
          <boxGeometry args={[9.4, 0.75, 9.4]} />
          <meshStandardMaterial color={basaltDark} roughness={0.92} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 2.55, 0]}>
          <boxGeometry args={[9.9, 0.85, 9.9]} />
          <meshStandardMaterial color={basaltHighlight} roughness={0.84} />
        </mesh>

        {/* Main sanctum mandapa hall with corner pilasters & carved cornice */}
        <mesh castShadow position={[0, 5.0, 0]}>
          <boxGeometry args={[8.2, 4.1, 8.2]} />
          <meshStandardMaterial color={basalt} roughness={0.88} />
        </mesh>
        {/* Vertical sculpted pilasters framing all 4 walls */}
        {[
          [-3.95, 3.95],
          [-1.8, 4.1],
          [1.8, 4.1],
          [3.95, 3.95],
          [-3.95, -3.95],
          [3.95, -3.95],
        ].map(([px, pz], idx) => (
          <mesh key={`pil-${idx}`} castShadow position={[px, 5.0, pz]}>
            <boxGeometry args={[0.58, 4.15, 0.58]} />
            <meshStandardMaterial color={basaltHighlight} roughness={0.84} />
          </mesh>
        ))}
        {/* Carved overhanging eave cornice crowning sanctum */}
        <mesh castShadow position={[0, 7.15, 0]}>
          <boxGeometry args={[9.0, 0.48, 9.0]} />
          <meshStandardMaterial color={basaltCarved} roughness={0.84} />
        </mesh>

        {/* Stepped monolithic Dravidian-Rashtrakuta Vimana tower with projecting cornice bands */}
        {[
          { y: 8.1, w: 7.4, h: 1.4 },
          { y: 9.5, w: 5.9, h: 1.35 },
          { y: 10.85, w: 4.5, h: 1.25 },
          { y: 12.1, w: 3.2, h: 1.15 },
        ].map((t, i) => (
          <group key={i} position={[0, t.y, 0]}>
            <mesh castShadow>
              <boxGeometry args={[t.w, t.h, t.w]} />
              <meshStandardMaterial color={i % 2 === 0 ? basaltCarved : basalt} roughness={0.87} />
            </mesh>
            {/* Carved projecting cornice band around each tier */}
            <mesh castShadow position={[0, t.h * 0.42, 0]}>
              <boxGeometry args={[t.w + 0.55, 0.28, t.w + 0.55]} />
              <meshStandardMaterial color={basaltHighlight} roughness={0.82} />
            </mesh>
            {/* Decorative miniature shrine turrets (kutas) at tier corners */}
            {[
              [-1, -1],
              [1, -1],
              [-1, 1],
              [1, 1],
            ].map(([sx, sz], ci) => (
              <mesh key={ci} position={[sx * (t.w * 0.48), t.h * 0.62, sz * (t.w * 0.48)]}>
                <boxGeometry args={[0.55, 0.52, 0.55]} />
                <meshStandardMaterial color={basaltDark} roughness={0.88} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Carved octagonal rock cupola (shikhara) + bronze kalasha finial */}
        <mesh castShadow position={[0, 13.45, 0]}>
          <sphereGeometry args={[1.95, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.72]} />
          <meshStandardMaterial color={basaltCarved} roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 15.15, 0]}>
          <cylinderGeometry args={[0.24, 0.52, 0.6, 8]} />
          <meshStandardMaterial color={royal.gold} metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 15.75, 0]}>
          <coneGeometry args={[0.28, 0.9, 8]} />
          <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Pillared carved rock-cut sanctum doorway + warm recessed inner sanctuary */}
        <group position={[0, 4.45, 4.25]}>
          {/* Dark recessed inner sanctum chamber */}
          <mesh position={[0, 0, -0.05]}>
            <boxGeometry args={[2.8, 3.2, 0.3]} />
            <meshStandardMaterial color="#2a1206" roughness={0.95} />
          </mesh>
          {/* Warm inner oil-lamp radiance */}
          <mesh position={[0, -0.15, 0.04]}>
            <boxGeometry args={[1.9, 2.35, 0.14]} />
            <meshStandardMaterial color="#92400e" emissive="#f59e0b" emissiveIntensity={1.25} />
          </mesh>
          {/* Twin carved flanking doorway pillars */}
          {[-1.38, 1.38].map((dx) => (
            <mesh key={dx} castShadow position={[dx, 0, 0.32]}>
              <boxGeometry args={[0.48, 3.4, 0.58]} />
              <meshStandardMaterial color={basaltHighlight} roughness={0.82} />
            </mesh>
          ))}
          {/* Stepped torana arch lintel crowning the doorway */}
          <mesh castShadow position={[0, 1.85, 0.38]}>
            <boxGeometry args={[3.75, 0.56, 0.78]} />
            <meshStandardMaterial color={basaltHighlight} roughness={0.8} />
          </mesh>
          <mesh castShadow position={[0, 2.35, 0.44]}>
            <boxGeometry args={[2.5, 0.42, 0.65]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.82} />
          </mesh>
        </group>

        {/* Carved entry stone stairs stepping down from plinth front to courtyard */}
        {[
          { y: 1.9, z: 5.35, d: 0.9 },
          { y: 1.25, z: 5.95, d: 0.9 },
          { y: 0.6, z: 6.55, d: 0.9 },
        ].map((step, i) => (
          <mesh key={`st-${i}`} castShadow receiveShadow position={[0, step.y * 0.5, step.z]}>
            <boxGeometry args={[3.4, step.y, step.d]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.86} />
          </mesh>
        ))}
      </group>

      {/* SIGNATURE TWIN MONOLITHIC DHVAJA STAMBHA VICTORY PILLARS (Ellora icon!) */}
      {[-5.6, 5.6].map((px) => (
        <group key={px} position={[px, 0.32, 5.8]}>
          <mesh castShadow position={[0, 0.95, 0]}>
            <boxGeometry args={[2.05, 1.9, 2.05]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.85} />
          </mesh>
          <mesh castShadow position={[0, 2.05, 0]}>
            <boxGeometry args={[1.65, 0.42, 1.65]} />
            <meshStandardMaterial color={basaltHighlight} roughness={0.84} />
          </mesh>
          <mesh castShadow position={[0, 6.45, 0]}>
            <boxGeometry args={[1.18, 8.6, 1.18]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.84} />
          </mesh>
          {/* Carved horizontal relief collar bands */}
          {[4.5, 7.2, 9.6].map((by) => (
            <mesh key={by} position={[0, by, 0]}>
              <boxGeometry args={[1.45, 0.3, 1.45]} />
              <meshStandardMaterial color={basaltHighlight} roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 11.1, 0]}>
            <boxGeometry args={[1.75, 0.65, 1.75]} />
            <meshStandardMaterial color={royal.gold} metalness={0.78} roughness={0.3} />
          </mesh>
          <mesh position={[0, 12.0, 0]}>
            <coneGeometry args={[0.38, 1.15, 6]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Twin Freestanding Carved Basalt Courtyard Elephants (completely clear of plinth!) */}
      {[-3.4, 3.4].map((ex) => (
        <group key={`ele-${ex}`} position={[ex, 0.32, 6.2]}>
          {/* Low carved stone pedestal */}
          <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
            <boxGeometry args={[1.9, 0.5, 2.8]} />
            <meshStandardMaterial color={basaltDark} roughness={0.9} />
          </mesh>
          {/* 4 sculpted stone legs */}
          {[
            [-0.48, 0.68],
            [0.48, 0.68],
            [-0.48, -0.68],
            [0.48, -0.68],
          ].map(([lx, lz], li) => (
            <mesh key={li} castShadow position={[lx, 0.92, lz]}>
              <cylinderGeometry args={[0.24, 0.28, 0.92, 8]} />
              <meshStandardMaterial color={basaltCarved} roughness={0.88} />
            </mesh>
          ))}
          {/* Body */}
          <mesh castShadow position={[0, 1.75, 0]} scale={[0.92, 0.88, 1.32]}>
            <sphereGeometry args={[0.88, 12, 10]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.88} />
          </mesh>
          {/* Head & Ears */}
          <mesh castShadow position={[0, 2.15, 1.02]}>
            <sphereGeometry args={[0.56, 10, 8]} />
            <meshStandardMaterial color={basaltHighlight} roughness={0.86} />
          </mesh>
          {[-0.58, 0.58].map((earX) => (
            <mesh key={earX} castShadow position={[earX, 2.18, 0.88]} scale={[0.32, 0.85, 0.72]}>
              <sphereGeometry args={[0.48, 8, 8]} />
              <meshStandardMaterial color={basaltCarved} roughness={0.88} />
            </mesh>
          ))}
          {/* Curved Trunk */}
          <mesh castShadow position={[0, 1.62, 1.48]} rotation={[0.42, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.24, 1.15, 8]} />
            <meshStandardMaterial color={basaltCarved} roughness={0.88} />
          </mesh>
          {/* Short pale stone tusks */}
          {[-0.22, 0.22].map((tx) => (
            <mesh key={tx} position={[tx, 1.85, 1.52]} rotation={[1.15, 0, tx * 0.25]}>
              <coneGeometry args={[0.06, 0.55, 6]} />
              <meshStandardMaterial color="#d9cfbe" roughness={0.72} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Glowing golden carved sandstone entry plaque at mouth of cliff */}
      <mesh position={[0, 0.5, 9.8]}>
        <boxGeometry args={[7.2, 0.65, 1.2]} />
        <meshStandardMaterial map={textures.sandstone} roughness={0.78} />
      </mesh>
    </group>
  )
}
