import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  AdditiveBlending,
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Group,
} from 'three'
import { companionLiveRef, useCompanionStore } from '../store/useCompanionStore'
import { AVATAR_SHOW_GLASSES } from '../ui/companion/PipAvatar'

export interface PipTargetSample {
  position: Vector3
  yaw: number
  heightOffset?: number
  sideOffset?: number
  backOffset?: number
}

interface PipCompanion3DProps {
  getTarget: () => PipTargetSample
  theme: 'choco' | 'ice'
  lowPerf?: boolean
}

const PALETTES = {
  choco: {
    outfit: '#fff3df',
    outfitEmissive: '#3a2210',
    trim: '#d89638',
    scarf: '#b43168',
    brass: '#eab052',
    brassEmissive: '#5f3109',
    halo: '#ffb84d',
    hat: '#fff6e8',
    hatBand: '#d5a874',
    accent: '#c8235d',
  },
  ice: {
    outfit: '#173452',
    outfitEmissive: '#0a1f36',
    trim: '#ebf4fa',
    scarf: '#6d4aff',
    brass: '#b8dcff',
    brassEmissive: '#1e4068',
    halo: '#34f5c5',
    hat: '#1a7d8c',
    hatBand: '#289eb0',
    accent: '#f1f8fc',
  },
} as const

const _desiredPos = new Vector3()
const _toCam = new Vector3()
const _prevPos = new Vector3()

function wrapAngleDiff(target: number, current: number): number {
  let diff = target - current
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

/**
 * Stylized low-poly 3D Ansh.ai chibi sidekick standing on a brushed-brass hover-disc
 * beside the player in both playable worlds. Wears a pastry beret & cocoa mug on
 * Bonbon Isle and a frost-teal knit beanie, parka, scarf & glowing lantern on Aurora Isle.
 * Reads `companionLiveRef` inside `useFrame` with zero per-frame allocations.
 */
export function PipCompanion3D({ getTarget, theme, lowPerf = false }: PipCompanion3DProps) {
  const rootRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const rightArmRef = useRef<Group>(null)
  const scarfTailRef = useRef<Group>(null)
  const eyesGroupRef = useRef<Group>(null)
  const discRingRef = useRef<Group>(null)

  const initializedRef = useRef(false)
  const hoveredRef = useRef(false)
  const currentPosRef = useRef(new Vector3())
  const currentYawRef = useRef(0)
  const currentScaleRef = useRef(0.95)
  const blinkNextRef = useRef(3.2)
  const ringAngleRef = useRef(0)

  const assets = useMemo(() => {
    const p = PALETTES[theme]
    const segs = lowPerf ? 12 : 18

    const geo = {
      hit: new SphereGeometry(1.45, 8, 8),
      disc: new CylinderGeometry(0.56, 0.48, 0.14, segs + 4),
      discRim: new TorusGeometry(0.56, 0.045, 8, segs + 6),
      halo: new RingGeometry(0.28, 0.68, 20),
      torso: new CapsuleGeometry(0.29, 0.34, 4, segs),
      collar: new TorusGeometry(0.24, 0.085, 8, segs),
      scarfTail: new BoxGeometry(0.11, 0.34, 0.055),
      arm: new CapsuleGeometry(0.082, 0.22, 4, 10),
      head: new SphereGeometry(0.38, segs, segs),
      hairCap: new SphereGeometry(0.398, segs, segs, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairTuft: new SphereGeometry(0.21, 10, 10),
      eye: new SphereGeometry(0.046, 8, 8),
      glint: new SphereGeometry(0.015, 6, 6),
      smile: new TorusGeometry(0.078, 0.016, 6, 12, Math.PI * 0.78),
      lens: new TorusGeometry(0.088, 0.014, 6, 12),
      bridge: new BoxGeometry(0.09, 0.018, 0.018),
      // Bonbon hat & cocoa mug
      beret: new SphereGeometry(0.39, segs, 10),
      hatBand: new TorusGeometry(0.34, 0.058, 8, segs),
      cherry: new SphereGeometry(0.078, 8, 8),
      mug: new CylinderGeometry(0.09, 0.078, 0.15, 10),
      cocoaTop: new CylinderGeometry(0.075, 0.075, 0.015, 10),
      // Aurora beanie & brass lantern
      beanieDome: new SphereGeometry(0.37, segs, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
      pom: new SphereGeometry(0.1, 8, 8),
      lanternBody: new CylinderGeometry(0.075, 0.075, 0.15, 8),
      lanternCap: new CylinderGeometry(0.095, 0.095, 0.032, 8),
      apronStripe: new BoxGeometry(0.32, 0.3, 0.06),
    }

    const mat = {
      hit: new MeshBasicMaterial(),
      brass: new MeshStandardMaterial({
        color: p.brass,
        emissive: p.brassEmissive,
        emissiveIntensity: 0.32,
        metalness: 0.82,
        roughness: 0.24,
      }),
      discGlow: new MeshStandardMaterial({
        color: p.halo,
        emissive: p.halo,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        toneMapped: false,
      }),
      halo: new MeshBasicMaterial({
        color: p.halo,
        transparent: true,
        opacity: 0.24,
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      skin: new MeshStandardMaterial({ color: '#c88b62', roughness: 0.62, metalness: 0.02 }),
      hair: new MeshStandardMaterial({ color: '#1d1f2a', roughness: 0.72, metalness: 0.06 }),
      eye: new MeshStandardMaterial({ color: '#151722', roughness: 0.25 }),
      white: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.25 }),
      smile: new MeshStandardMaterial({ color: '#59251d', roughness: 0.55 }),
      glasses: new MeshStandardMaterial({ color: '#181b26', metalness: 0.65, roughness: 0.28 }),
      outfit: new MeshStandardMaterial({
        color: p.outfit,
        emissive: p.outfitEmissive,
        emissiveIntensity: 0.18,
        roughness: 0.74,
      }),
      trim: new MeshStandardMaterial({ color: p.trim, roughness: theme === 'choco' ? 0.36 : 0.88, metalness: theme === 'choco' ? 0.45 : 0 }),
      scarf: new MeshStandardMaterial({ color: p.scarf, roughness: 0.78 }),
      hat: new MeshStandardMaterial({ color: p.hat, roughness: 0.78 }),
      hatBand: new MeshStandardMaterial({ color: p.hatBand, roughness: 0.72 }),
      accent: new MeshStandardMaterial({
        color: p.accent,
        roughness: theme === 'choco' ? 0.18 : 0.85,
        metalness: theme === 'choco' ? 0.08 : 0,
      }),
      cocoa: new MeshStandardMaterial({ color: '#4d2010', roughness: 0.22 }),
      lanternGlass: new MeshStandardMaterial({
        color: '#ffe082',
        emissive: '#ffcf54',
        emissiveIntensity: 1.9,
        roughness: 0.18,
        toneMapped: false,
      }),
      lanternBrass: new MeshStandardMaterial({ color: '#d8a23e', metalness: 0.78, roughness: 0.28 }),
    }

    return { geo, mat, haloColor: p.halo }
  }, [theme, lowPerf])

  useEffect(() => {
    return () => {
      Object.values(assets.geo).forEach((g) => g.dispose())
      Object.values(assets.mat).forEach((m) => m.dispose())
    }
  }, [assets])

  useEffect(() => {
    return () => {
      if (hoveredRef.current) {
        document.body.style.cursor = ''
        hoveredRef.current = false
      }
    }
  }, [])

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    hoveredRef.current = true
    document.body.style.cursor = 'pointer'
    const store = useCompanionStore.getState()
    if (store.mood === 'idle') store.setMood('curious')
    store.triggerWave(700)
  }

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    hoveredRef.current = false
    document.body.style.cursor = ''
    const store = useCompanionStore.getState()
    if (store.mood === 'curious') store.setMood('idle')
  }

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 8) return
    useCompanionStore.getState().toggleOpen()
  }

  useFrame((state, delta) => {
    const root = rootRef.current
    if (!root) return

    const dt = Math.min(delta, 0.05)
    const elapsed = state.clock.elapsedTime
    const now = performance.now()

    const sample = getTarget()
    const side = sample.sideOffset ?? -2.2
    const back = sample.backOffset ?? -0.75
    const height = sample.heightOffset ?? 3.1

    const sinY = Math.sin(sample.yaw)
    const cosY = Math.cos(sample.yaw)

    _desiredPos.set(
      sample.position.x + cosY * side + sinY * back,
      sample.position.y + height,
      sample.position.z - sinY * side + cosY * back,
    )

    const cur = currentPosRef.current
    _prevPos.copy(cur)
    if (!initializedRef.current || cur.distanceToSquared(_desiredPos) > 48 * 48) {
      cur.copy(_desiredPos)
      _prevPos.copy(_desiredPos)
      currentYawRef.current = sample.yaw
      initializedRef.current = true
    } else {
      const followAlpha = 1 - Math.exp(-5.4 * dt)
      cur.lerp(_desiredPos, followAlpha)
    }

    const speed = dt > 0.0001 ? cur.distanceTo(_prevPos) / dt : 0
    const clampedSpeed = Math.min(speed, 12)

    const live = companionLiveRef
    const isThinking = live.mood === 'thinking'
    const isHappy = live.mood === 'happy' || now < live.waveUntil
    const isActing = live.mood === 'acting'
    const isCurious = live.mood === 'curious' || hoveredRef.current
    const isListening = live.mood === 'listening'
    const isOpen = live.isOpen
    const isWaving = isOpen || isHappy || hoveredRef.current || now < live.waveUntil

    // Gentle hover bob + joyful hop
    const baseBob = Math.sin(elapsed * 2.6) * 0.2
    const happyHop = isHappy ? Math.abs(Math.sin(elapsed * 7.8)) * 0.34 : 0
    root.position.set(cur.x, cur.y + baseBob + happyHop, cur.z)

    // Angle 3/4 toward the camera so the stylized face stays readable while moving
    let targetYaw = sample.yaw
    _toCam.subVectors(state.camera.position, root.position)
    if (_toCam.x * _toCam.x + _toCam.z * _toCam.z > 0.01) {
      const camYaw = Math.atan2(_toCam.x, _toCam.z)
      if (isOpen || isCurious || isHappy || isActing || isListening) {
        targetYaw = camYaw
      } else {
        targetYaw = sample.yaw + wrapAngleDiff(camYaw, sample.yaw) * 0.72
      }
    }
    const yawAlpha = 1 - Math.exp(-6.2 * dt)
    currentYawRef.current += wrapAngleDiff(targetYaw, currentYawRef.current) * yawAlpha
    root.rotation.set(0, currentYawRef.current, 0)

    const targetScale = hoveredRef.current ? 1.12 : isOpen ? 1.04 : 0.94
    currentScaleRef.current = MathUtils.lerp(currentScaleRef.current, targetScale, 1 - Math.exp(-10 * dt))
    root.scale.setScalar(currentScaleRef.current)

    // Subtle expressive lean on torso/hover-disc
    if (bodyRef.current) {
      const moveLean = Math.min(0.14, clampedSpeed * 0.012)
      const targetPitch = (isActing ? 0.14 : isThinking ? -0.06 : Math.sin(elapsed * 1.4) * 0.03) + moveLean
      const targetRoll = isCurious ? -0.09 : Math.cos(elapsed * 1.7) * 0.04
      bodyRef.current.rotation.x = MathUtils.lerp(bodyRef.current.rotation.x, targetPitch, 1 - Math.exp(-8 * dt))
      bodyRef.current.rotation.z = MathUtils.lerp(bodyRef.current.rotation.z, targetRoll, 1 - Math.exp(-8 * dt))
    }

    // Expressive head tilt
    if (headRef.current) {
      const headPitch = isThinking ? -0.14 : isListening ? 0.06 : Math.sin(elapsed * 1.9) * 0.04
      const headRoll = isCurious ? -0.18 : isThinking ? 0.1 : 0
      headRef.current.rotation.x = MathUtils.lerp(headRef.current.rotation.x, headPitch, 1 - Math.exp(-9 * dt))
      headRef.current.rotation.z = MathUtils.lerp(headRef.current.rotation.z, headRoll, 1 - Math.exp(-9 * dt))
    }

    // Articulated right-arm friendly wave
    if (rightArmRef.current) {
      const targetArmZ = isWaving ? -2.35 + Math.sin(elapsed * 11.5) * 0.42 : -0.26 + Math.sin(elapsed * 2.2) * 0.05
      const targetArmX = isWaving ? 0.25 : 0.08
      rightArmRef.current.rotation.z = MathUtils.lerp(rightArmRef.current.rotation.z, targetArmZ, 1 - Math.exp(-12 * dt))
      rightArmRef.current.rotation.x = MathUtils.lerp(rightArmRef.current.rotation.x, targetArmX, 1 - Math.exp(-10 * dt))
    }

    // Velocity-linked fluttering scarf tail
    if (scarfTailRef.current) {
      const flutterAmp = 0.08 + clampedSpeed * 0.025
      scarfTailRef.current.rotation.z = 0.24 + Math.sin(elapsed * (3.6 + clampedSpeed * 0.5)) * flutterAmp
      scarfTailRef.current.rotation.x = 0.18 + Math.min(0.65, clampedSpeed * 0.055)
    }

    // Hover-disc subtle pulse & spin
    const spinBoost = now < live.spinBoostUntil ? 2.6 : 1
    ringAngleRef.current += dt * (isThinking ? 3.8 : 0.9) * spinBoost
    if (discRingRef.current) {
      discRingRef.current.rotation.y = ringAngleRef.current
    }
    assets.mat.discGlow.emissiveIntensity =
      isActing || isHappy ? 2.2 : isThinking ? 1.45 + Math.sin(elapsed * 8) * 0.55 : isListening ? 1.9 + Math.sin(elapsed * 6) * 0.4 : 1.3

    // Natural eye blink
    if (eyesGroupRef.current) {
      if (elapsed >= blinkNextRef.current) {
        blinkNextRef.current = elapsed + 2.8 + Math.random() * 3.1
      }
      const timeUntilBlink = blinkNextRef.current - elapsed
      const blinkSquash = timeUntilBlink < 0.11 ? 0.1 : isHappy ? 0.62 : 1
      eyesGroupRef.current.scale.y = MathUtils.lerp(eyesGroupRef.current.scale.y, blinkSquash, 1 - Math.exp(-24 * dt))
    }
  })

  return (
    <group
      ref={rootRef}
      name="pip-companion-3d"
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Generous invisible hit sphere for effortless clicking while moving */}
      <mesh visible={false} geometry={assets.geo.hit} material={assets.mat.hit} position={[0, 0.55, 0]} />

      <group ref={bodyRef}>
        {/* Brushed-brass hover-disc & glowing underside rim */}
        <mesh geometry={assets.geo.disc} material={assets.mat.brass} position={[0, -0.02, 0]} castShadow={!lowPerf} />
        <group ref={discRingRef} position={[0, -0.06, 0]}>
          <mesh geometry={assets.geo.discRim} material={assets.mat.discGlow} rotation={[Math.PI / 2, 0, 0]} />
        </group>
        <mesh
          geometry={assets.geo.halo}
          material={assets.mat.halo}
          position={[0, -0.14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Rounded stylized torso */}
        <mesh geometry={assets.geo.torso} material={assets.mat.outfit} position={[0, 0.36, 0]} castShadow={!lowPerf} />

        {theme === 'choco' ? (
          <mesh geometry={assets.geo.apronStripe} material={assets.mat.trim} position={[0, 0.32, 0.27]} />
        ) : (
          <mesh
            geometry={assets.geo.collar}
            material={assets.mat.trim}
            position={[0, 0.58, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.15, 1.15, 1.05]}
          />
        )}

        {/* Scarf collar & fluttering tail */}
        <mesh
          geometry={assets.geo.collar}
          material={assets.mat.scarf}
          position={[0, 0.61, 0.01]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <group ref={scarfTailRef} position={[-0.14, 0.57, 0.2]}>
          <mesh geometry={assets.geo.scarfTail} material={assets.mat.scarf} position={[0, -0.15, 0]} />
        </group>

        {/* Left resting arm carrying world prop */}
        <group position={[0.34, 0.48, 0.04]} rotation={[0.36, 0, 0.28]}>
          <mesh geometry={assets.geo.arm} material={assets.mat.outfit} position={[0, -0.12, 0]} />
          {theme === 'choco' ? (
            <group position={[0.04, -0.22, 0.14]}>
              <mesh geometry={assets.geo.mug} material={assets.mat.hat} />
              <mesh geometry={assets.geo.cocoaTop} material={assets.mat.cocoa} position={[0, 0.072, 0]} />
            </group>
          ) : (
            <group position={[0.04, -0.26, 0.14]}>
              <mesh geometry={assets.geo.lanternCap} material={assets.mat.lanternBrass} position={[0, 0.085, 0]} />
              <mesh geometry={assets.geo.lanternBody} material={assets.mat.lanternGlass} />
              <mesh geometry={assets.geo.lanternCap} material={assets.mat.lanternBrass} position={[0, -0.085, 0]} />
            </group>
          )}
        </group>

        {/* Articulated right waving arm */}
        <group ref={rightArmRef} position={[-0.34, 0.48, 0.02]}>
          <mesh geometry={assets.geo.arm} material={assets.mat.outfit} position={[0, -0.12, 0]} />
        </group>

        {/* Articulated head */}
        <group ref={headRef} position={[0, 0.99, 0]}>
          <mesh geometry={assets.geo.head} material={assets.mat.skin} castShadow={!lowPerf} />

          {/* Neat short dark hair cap & side-swept tuft */}
          <mesh
            geometry={assets.geo.hairCap}
            material={assets.mat.hair}
            position={[0, 0.02, -0.02]}
            rotation={[-0.22, 0, 0]}
          />
          <mesh
            geometry={assets.geo.hairTuft}
            material={assets.mat.hair}
            position={[-0.1, 0.24, 0.22]}
            scale={[1.25, 0.55, 0.72]}
            rotation={[0.25, 0.18, -0.18]}
          />

          {/* Blinking dark eyes + crisp white catchlight glints */}
          <group ref={eyesGroupRef} position={[0, 0.03, 0.345]}>
            <mesh geometry={assets.geo.eye} material={assets.mat.eye} position={[-0.125, 0, 0]} />
            <mesh geometry={assets.geo.glint} material={assets.mat.white} position={[-0.11, 0.018, 0.04]} />
            <mesh geometry={assets.geo.eye} material={assets.mat.eye} position={[0.125, 0, 0]} />
            <mesh geometry={assets.geo.glint} material={assets.mat.white} position={[0.14, 0.018, 0.04]} />
          </group>

          {/* Toggleable thin dark rounded glasses */}
          {AVATAR_SHOW_GLASSES && (
            <group position={[0, 0.03, 0.39]}>
              <mesh geometry={assets.geo.lens} material={assets.mat.glasses} position={[-0.125, 0, 0]} />
              <mesh geometry={assets.geo.lens} material={assets.mat.glasses} position={[0.125, 0, 0]} />
              <mesh geometry={assets.geo.bridge} material={assets.mat.glasses} position={[0, 0.01, -0.005]} />
            </group>
          )}

          {/* Friendly curved smile */}
          <mesh
            geometry={assets.geo.smile}
            material={assets.mat.smile}
            position={[0, -0.105, 0.345]}
            rotation={[0.15, 0, Math.PI * 1.11]}
          />

          {/* World-adaptive headgear */}
          {theme === 'choco' ? (
            <group position={[0.02, 0.26, -0.01]} rotation={[-0.12, 0, -0.18]}>
              <mesh geometry={assets.geo.beret} material={assets.mat.hat} position={[0, 0.11, 0]} scale={[1.08, 0.44, 1.04]} />
              <mesh geometry={assets.geo.hatBand} material={assets.mat.hatBand} rotation={[Math.PI / 2, 0, 0]} />
              <mesh geometry={assets.geo.cherry} material={assets.mat.accent} position={[0.25, 0.17, 0.19]} />
            </group>
          ) : (
            <group position={[0, 0.17, -0.01]} rotation={[-0.14, 0, 0]}>
              <mesh geometry={assets.geo.beanieDome} material={assets.mat.hat} scale={[1.04, 1.02, 1.04]} />
              <mesh
                geometry={assets.geo.hatBand}
                material={assets.mat.hatBand}
                position={[0, 0.02, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[1.08, 1.08, 1.15]}
              />
              <mesh geometry={assets.geo.pom} material={assets.mat.accent} position={[0, 0.41, -0.02]} />
            </group>
          )}
        </group>
      </group>

      {!lowPerf && <pointLight color={assets.haloColor} intensity={1.7} distance={7.2} decay={2} position={[0, 0.5, 0.6]} />}
    </group>
  )
}
