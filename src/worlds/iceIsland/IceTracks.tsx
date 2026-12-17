import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type InstancedMesh, Object3D, PlaneGeometry } from 'three'
import { penguinState } from './penguinState'

const MAX_TRACKS = 144

interface TrackMark {
  active: boolean
  age: number
  maxAge: number
  x: number
  y: number
  z: number
  yaw: number
  sx: number
  sz: number
}

const dummy = new Object3D()
const SNOW_PRINT_COLOR = new Color('#7ba3cc')
const ICE_CARVE_COLOR = new Color('#cffafe')

/** Fading snow footprints and carved skate/belly-slide tracks stamped behind the penguin. */
export function IceTracks() {
  const meshRef = useRef<InstancedMesh>(null)
  const cursor = useRef(0)
  const stepSign = useRef(1)
  const lastX = useRef(penguinState.position.x)
  const lastZ = useRef(penguinState.position.z)

  const marks = useMemo<TrackMark[]>(
    () =>
      Array.from({ length: MAX_TRACKS }, () => ({
        active: false,
        age: 0,
        maxAge: 9,
        x: 0,
        y: -100,
        z: 0,
        yaw: 0,
        sx: 0.4,
        sz: 0.5,
      })),
    [],
  )

  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(1, 1)
    geo.rotateX(-Math.PI / 2)
    return geo
  }, [])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    for (let i = 0; i < MAX_TRACKS; i++) {
      mesh.setColorAt(i, SNOW_PRINT_COLOR)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const mesh = meshRef.current
    if (!mesh) return

    const px = penguinState.position.x
    const pz = penguinState.position.z
    const distMoved = Math.hypot(px - lastX.current, pz - lastZ.current)
    const isSlide = penguinState.surface === 'ice' || penguinState.slideAmount > 0.35
    const spacing = isSlide ? 1.15 : 1.35

    if (!penguinState.airborne && penguinState.surface !== 'ocean' && distMoved >= spacing) {
      lastX.current = px
      lastZ.current = pz

      const idx = cursor.current
      const m = marks[idx]
      cursor.current = (cursor.current + 1) % MAX_TRACKS

      const rx = Math.cos(penguinState.yaw)
      const rz = -Math.sin(penguinState.yaw)
      const sideOffset = isSlide ? 0 : stepSign.current * 0.32
      stepSign.current *= -1

      m.active = true
      m.age = 0
      m.maxAge = isSlide ? 11.5 : 9.0
      m.x = px + rx * sideOffset
      m.y = penguinState.position.y + 0.06
      m.z = pz + rz * sideOffset
      m.yaw = penguinState.yaw
      m.sx = isSlide ? 0.68 : 0.36
      m.sz = isSlide ? 1.75 : 0.54

      mesh.setColorAt(idx, isSlide ? ICE_CARVE_COLOR : SNOW_PRINT_COLOR)
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    } else if (penguinState.airborne || penguinState.surface === 'ocean') {
      lastX.current = px
      lastZ.current = pz
    }

    for (let i = 0; i < MAX_TRACKS; i++) {
      const m = marks[i]
      if (!m.active) {
        dummy.position.set(0, -100, 0)
        dummy.scale.setScalar(0.001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        continue
      }

      m.age += dt
      if (m.age >= m.maxAge) {
        m.active = false
        dummy.position.set(0, -100, 0)
        dummy.scale.setScalar(0.001)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        continue
      }

      const life = m.age / m.maxAge
      const fade = Math.max(0.01, 1 - life * life)
      dummy.position.set(m.x, m.y, m.z)
      dummy.rotation.set(0, m.yaw, 0)
      dummy.scale.set(m.sx * fade, 1, m.sz * fade)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[geometry, undefined, MAX_TRACKS]} frustumCulled={false} renderOrder={2}>
      <meshBasicMaterial
        color="#ffffff"
        transparent
        opacity={0.44}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </instancedMesh>
  )
}
