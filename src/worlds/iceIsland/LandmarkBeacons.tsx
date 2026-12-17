import { useMemo, useRef, type CSSProperties } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three'
import { districts, type SectionId } from './districtLayout'
import { getTerrainHeight } from './terrainHeight'
import { useGameStore } from '../../store/useGameStore'
import { useIceShowcaseStore } from './iceShowcaseState'
import { IceDistanceLabel } from './IceDistanceLabel'

interface BeaconMeta {
  topic: string
  subtitle: string
  color: string
  labelHeight: number
}

export const LANDMARK_META: Record<SectionId, BeaconMeta> = {
  about: {
    topic: 'About',
    subtitle: 'Igloo Village',
    color: '#fbbf24',
    labelHeight: 11.2,
  },
  skills: {
    topic: 'Skills',
    subtitle: 'Observatory',
    color: '#38bdf8',
    labelHeight: 19.5,
  },
  project: {
    topic: 'Projects',
    subtitle: 'Glacier Gallery',
    color: '#34f5c5',
    labelHeight: 17.0,
  },
  experience: {
    topic: 'Experience',
    subtitle: 'Alpine Chalet',
    color: '#fb923c',
    labelHeight: 15.0,
  },
  education: {
    topic: 'Education',
    subtitle: 'Stone Circle',
    color: '#c084fc',
    labelHeight: 13.5,
  },
  contact: {
    topic: 'Contact',
    subtitle: 'Polar Radio',
    color: '#f87171',
    labelHeight: 16.5,
  },
}

const BEAM_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BEAM_FRAGMENT = `
  uniform float uTime;
  uniform float uActive;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    float verticalFade = smoothstep(0.0, 0.14, vUv.y) * pow(max(1.0 - vUv.y, 0.001), 2.1);
    float pulse = 0.74 + 0.26 * sin(vUv.y * 9.0 - uTime * 2.0);
    float radial = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
    float alpha = clamp(verticalFade * pulse * radial * mix(0.08, 0.24, uActive), 0.0, 0.65);
    gl_FragColor = vec4(max(uColor * (0.95 + uActive * 0.35), vec3(0.0)), alpha);
  }
`

function SkyPillar({
  position,
  color,
  isNear,
  isVisited,
}: {
  position: [number, number, number]
  color: string
  isNear: boolean
  isVisited: boolean
}) {
  const matRef = useRef<ShaderMaterial>(null)

  const beamMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uActive: { value: 0 },
          uColor: { value: new Color(color) },
        },
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    [color],
  )

  useFrame(({ clock }) => {
    if (!matRef.current) return
    matRef.current.uniforms.uTime.value = clock.elapsedTime
    matRef.current.uniforms.uActive.value = isNear ? 1.0 : isVisited ? 0.72 : 0.48
  })

  return (
    <group position={position}>
      {/* Delicate sky-beacon shimmer above each monument */}
      <mesh position={[0, 22, 0]} renderOrder={5}>
        <cylinderGeometry args={[0.25, 1.05, 44, 14, 1, true]} />
        <primitive object={beamMat} ref={matRef} attach="material" />
      </mesh>
      {/* Ground ring inside the monument entrance */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]} renderOrder={4}>
        <ringGeometry args={[isNear ? 3.2 : 2.5, isNear ? 3.65 : 2.8, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={isNear ? 0.68 : isVisited ? 0.48 : 0.32}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Secondary warm golden-aurora completion halo when landmark is visited */}
      {isVisited && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.26, 0]} renderOrder={4}>
          <ringGeometry args={[3.9, 4.25, 36]} />
          <meshBasicMaterial
            color="#fcd34d"
            transparent
            opacity={isNear ? 0.52 : 0.36}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}

export function LandmarkBeacons() {
  const visited = useGameStore((s) => s.visitedSectionIds)
  const nearId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const hudHidden = useIceShowcaseStore((s) => s.hudHidden)

  return (
    <group>
      {districts.map((d) => {
        const meta = LANDMARK_META[d.id]
        const ty = getTerrainHeight(d.position[0], d.position[1])
        const isVisited = visited.includes(d.id)
        const isNear = nearId === d.id

        return (
          <group key={d.id}>
            <SkyPillar
              position={[d.position[0], ty, d.position[1]]}
              color={meta.color}
              isNear={isNear}
              isVisited={isVisited}
            />
            {!openSectionId && !hudHidden && (
              <IceDistanceLabel
                position={[d.position[0], ty + meta.labelHeight, d.position[1]]}
                distanceFactor={36}
                fadeStart={62}
                fadeEnd={112}
                className={`ice-beacon-label${isNear ? ' ice-beacon-label--near' : ''}${isVisited ? ' ice-beacon-label--visited' : ''}`}
                style={{ '--beacon-accent': meta.color } as CSSProperties}
              >
                <span className="ice-beacon-topic">
                  <span className="ice-beacon-dot" />
                  <span>{meta.topic}</span>
                  <span className="ice-beacon-divider">·</span>
                  <span className="ice-beacon-sub">{meta.subtitle}</span>
                  {isVisited && <span className="ice-beacon-check">✓</span>}
                </span>
              </IceDistanceLabel>
            )}
          </group>
        )
      })}
    </group>
  )
}
