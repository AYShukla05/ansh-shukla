import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import { Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { Controls } from '../../input/controls'
import { touchInput } from '../../input/touchState'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore } from './chocoStore'
import { characterState } from './characterState'
import { riverCurve } from './riverPath'
import { RAFT_MAX_T, RAFT_MIN_T, raftState, toggleRaftBoarding } from './raftState'
import {
  candy,
  candyShellMaterialProps,
  candyStripeMaterialProps,
  caramelMaterialProps,
  icingMaterialProps,
  waffleMaterialProps,
} from './materials/candyPalette'
import { Cherry, ScallopEdge } from './materials/detailKit'

const BOARD_RADIUS = 13.5
const IDLE_PATROL_MIN = 0.26
const IDLE_PATROL_MAX = 0.37
const IDLE_T_SPEED = 0.0042
const RIDE_FORWARD_SPEED = 0.028
const RIDE_REVERSE_SPEED = 0.021
const DRIFT_DOWNSTREAM_SPEED = 0.0038

const tanVec = new Vector3()
const posVec = new Vector3()

/** Interactive Peppermint & Wafer Paddle Boat cruising the chocolate river.
 *  Walk near and press F (or tap the boat prompt) to hop aboard and steer
 *  downstream past bridges & caramel bends. */
export function WaferRaft() {
  const raftRef = useRef<Group>(null)
  const wheelRef = useRef<Group>(null)
  const wake1Ref = useRef<Mesh>(null)
  const wake2Ref = useRef<Mesh>(null)
  const wake1MatRef = useRef<MeshBasicMaterial>(null)
  const wake2MatRef = useRef<MeshBasicMaterial>(null)
  const [, getKeys] = useKeyboardControls<Controls>()

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code !== 'KeyF') return
      if (!useGameStore.getState().controlsEnabled) return
      const { nearRaft, ridingRaft } = useChocoStore.getState()
      if (nearRaft || ridingRaft) {
        toggleRaftBoarding()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const awningStripes = useMemo(
    () => [candy.strawberryDeep, candy.cream, candy.strawberryDeep, candy.cream, candy.strawberryDeep],
    [],
  )

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const choco = useChocoStore.getState()
    const riding = choco.ridingRaft
    const controlsEnabled = useGameStore.getState().controlsEnabled

    if (riding) {
      const keys = getKeys()
      let throttle = 0
      let steer = 0
      if (controlsEnabled) {
        if (keys.forward) throttle += 1
        if (keys.back) throttle -= 1
        throttle = Math.max(-1, Math.min(1, throttle + touchInput.throttle))

        if (keys.left) steer += 1
        if (keys.right) steer -= 1
        steer = Math.max(-1, Math.min(1, steer + touchInput.steer))
      }

      const tVel =
        throttle > 0.05
          ? throttle * RIDE_FORWARD_SPEED
          : throttle < -0.05
            ? throttle * RIDE_REVERSE_SPEED
            : DRIFT_DOWNSTREAM_SPEED

      raftState.t = Math.max(RAFT_MIN_T, Math.min(RAFT_MAX_T, raftState.t + tVel * dt))
      raftState.steerTrim += (steer * 0.28 - raftState.steerTrim) * Math.min(1, dt * 5)
      raftState.paddleSpeed = 1.6 + Math.abs(throttle) * 4.4
    } else {
      raftState.t += raftState.dir * IDLE_T_SPEED * dt
      if (raftState.t >= IDLE_PATROL_MAX) {
        raftState.t = IDLE_PATROL_MAX
        raftState.dir = -1
      } else if (raftState.t <= IDLE_PATROL_MIN) {
        raftState.t = IDLE_PATROL_MIN
        raftState.dir = 1
      }
      raftState.steerTrim *= Math.max(0, 1 - dt * 4)
      raftState.paddleSpeed = 0.85
    }

    riverCurve.getPointAt(raftState.t, posVec)
    riverCurve.getTangentAt(raftState.t, tanVec)
    const baseYaw = Math.atan2(tanVec.x, tanVec.z)
    const bob = Math.sin(clock.elapsedTime * 1.9) * 0.14

    raftState.position.set(posVec.x, posVec.y + 0.25 + bob, posVec.z)
    raftState.yaw = baseYaw + raftState.steerTrim

    // Proximity detection when walking on shore / wading
    if (!riding) {
      const dist = Math.hypot(
        characterState.position.x - raftState.position.x,
        characterState.position.z - raftState.position.z,
      )
      const isNear = dist < BOARD_RADIUS
      if (choco.nearRaft !== isNear) {
        choco.setNearRaft(isNear)
      }
    } else if (!choco.nearRaft) {
      choco.setNearRaft(true)
    }

    if (raftRef.current) {
      raftRef.current.position.copy(raftState.position)
      raftRef.current.rotation.y = raftState.yaw
      raftRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.35) * 0.045 - raftState.steerTrim * 0.18
      raftRef.current.rotation.x = Math.cos(clock.elapsedTime * 1.1) * 0.03
    }

    if (wheelRef.current) {
      wheelRef.current.rotation.x += raftState.paddleSpeed * dt
    }

    const wakeCycle = (clock.elapsedTime * (riding ? 1.5 : 0.75)) % 1
    if (wake1Ref.current && wake1MatRef.current) {
      const s = 0.8 + wakeCycle * 2.4
      wake1Ref.current.scale.set(s, 1, s)
      wake1Ref.current.position.z = -3.8 - wakeCycle * 4.5
      wake1MatRef.current.opacity = (1 - wakeCycle) * 0.45
    }
    if (wake2Ref.current && wake2MatRef.current) {
      const w2 = (wakeCycle + 0.5) % 1
      const s2 = 0.8 + w2 * 2.4
      wake2Ref.current.scale.set(s2, 1, s2)
      wake2Ref.current.position.z = -3.8 - w2 * 4.5
      wake2MatRef.current.opacity = (1 - w2) * 0.4
    }
  })

  return (
    <group ref={raftRef} position={[raftState.position.x, raftState.position.y, raftState.position.z]}>
      {/* Chocolate hull base */}
      <mesh position={[0, -0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.7, 7.6]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>
      {/* Rounded chocolate bow */}
      <mesh position={[0, -0.05, 3.8]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <boxGeometry args={[3.1, 0.72, 3.1]} />
        <meshStandardMaterial {...caramelMaterialProps(candy.chocolateMilk)} />
      </mesh>

      {/* Crispy graham wafer deck */}
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.34, 7.4]} />
        <meshStandardMaterial {...waffleMaterialProps(candy.graham)} />
      </mesh>

      {/* Scalloped marshmallow frosting gunwale */}
      <ScallopEdge length={7.2} count={8} radius={0.34} rotationY={Math.PI / 2} position={[2.15, 0.55, 0]} />
      <ScallopEdge length={7.2} count={8} radius={0.34} rotationY={Math.PI / 2} position={[-2.15, 0.55, 0]} />

      {/* Four candy-cane awning posts */}
      {[
        [-1.75, 2.2],
        [1.75, 2.2],
        [-1.75, -2.0],
        [1.75, -2.0],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 2.1, pz]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 3.6, 10]} />
          <meshStandardMaterial {...candyStripeMaterialProps(candy.cream, candy.candyRed, 6)} />
        </mesh>
      ))}

      {/* Striped peppermint canopy roof */}
      <group position={[0, 4.0, 0.1]}>
        {awningStripes.map((c, i) => (
          <mesh key={i} position={[-1.44 + i * 0.72, 0, 0]} castShadow>
            <boxGeometry args={[0.72, 0.28, 4.9]} />
            <meshStandardMaterial {...icingMaterialProps(c)} />
          </mesh>
        ))}
        <Cherry radius={0.48} position={[0, 0.55, 0]} />
      </group>

      {/* Warm sugar lantern at the bow */}
      <group position={[0, 1.3, 4.6]}>
        <mesh position={[0, -0.4, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 1.1, 8]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.caramel)} />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <sphereGeometry args={[0.38, 12, 10]} />
          <meshStandardMaterial
            color={candy.candyYellow}
            emissive={candy.candyYellow}
            emissiveIntensity={1.2}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Caramel wafer paddlewheel at the stern */}
      <group ref={wheelRef} position={[0, 0.65, -4.15]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 2.8, 12]} />
          <meshStandardMaterial {...caramelMaterialProps(candy.caramelDeep)} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[(i / 4) * Math.PI, 0, 0]} castShadow>
            <boxGeometry args={[2.3, 1.85, 0.18]} />
            <meshStandardMaterial {...waffleMaterialProps(i % 2 === 0 ? candy.graham : candy.strawberry)} />
          </mesh>
        ))}
        {[-1.35, 1.35].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.92, 0.12, 8, 18]} />
            <meshStandardMaterial {...candyShellMaterialProps(candy.candyPink)} />
          </mesh>
        ))}
      </group>

      {/* Creamy river wake ripples */}
      <mesh ref={wake1Ref} position={[0, -0.05, -4.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.2, 1.7, 24]} />
        <meshBasicMaterial ref={wake1MatRef} color={candy.cream} transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <mesh ref={wake2Ref} position={[0, -0.05, -6.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.85, 24]} />
        <meshBasicMaterial ref={wake2MatRef} color={candy.cloudPink} transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  )
}
