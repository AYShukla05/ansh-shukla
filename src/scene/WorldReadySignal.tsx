import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { InstancedMesh, Mesh, type Group } from 'three'
import { useGameStore } from '../store/useGameStore'
import { isSoftwareWebGLContext } from './webglUtils'

const DEFAULT_MIN_MESHES = 25
const MAX_MESH_WAIT_TICKS = 120
const MAX_ENV_WAIT_TICKS = 30
const FRAMES_AFTER_READY = 3

/** Tiny sentinel rendered immediately after all world structures inside the
 *  tracked group so React flips structuresMounted only after commit attaches
 *  every landmark mesh to the Three.js scene graph. */
export function StructuresSentinel({ onMounted }: { onMounted: () => void }) {
  useLayoutEffect(() => {
    onMounted()
  }, [onMounted])
  return null
}

export interface WorldReadySignalProps {
  structuresRef: RefObject<Group | null>
  structuresMounted: boolean
  minMeshes?: number
  /** Changes (e.g. quality/lowPerf toggle before initial reveal) reset compile & frame counters. */
  sceneVersion?: string | number | boolean
}

/** Flips appReady true only after all structures are mounted and populated in
 *  the scene graph, the procedural environment map has baked, shaders have
 *  compiled (on hardware GPUs), and 3 full WebGL frames + 2 browser paints
 *  have committed — ensuring LoadingScreen never reveals a bare world. */
export function WorldReadySignal({
  structuresRef,
  structuresMounted,
  minMeshes = DEFAULT_MIN_MESHES,
  sceneVersion,
}: WorldReadySignalProps) {
  const setAppReady = useGameStore((s) => s.setAppReady)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  const doneRef = useRef(false)
  const scheduledRef = useRef(false)
  const compiledRef = useRef(false)
  const meshWaitTicksRef = useRef(0)
  const envWaitTicksRef = useRef(0)
  const renderedFramesRef = useRef(0)
  const raf1Ref = useRef<number | null>(null)
  const raf2Ref = useRef<number | null>(null)

  const cancelPendingRafs = () => {
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current)
      raf1Ref.current = null
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current)
      raf2Ref.current = null
    }
  }

  // If lowPerf / eco flips mid-load before reveal, re-wait for clean frames.
  useEffect(() => {
    if (doneRef.current) return
    cancelPendingRafs()
    scheduledRef.current = false
    compiledRef.current = false
    envWaitTicksRef.current = 0
    renderedFramesRef.current = 0
  }, [sceneVersion])

  useFrame(() => {
    if (doneRef.current || scheduledRef.current) return

    const root = structuresRef.current
    if (!structuresMounted || !root) return

    let visibleMeshes = 0
    let instancedTotal = 0
    let populatedInstanced = 0
    root.traverseVisible((obj) => {
      if (obj instanceof Mesh) {
        visibleMeshes += 1
        if (obj instanceof InstancedMesh) {
          instancedTotal += 1
          if (obj.count > 0) populatedInstanced += 1
        }
      }
    })

    const meshesReady =
      visibleMeshes >= minMeshes && (instancedTotal === 0 || populatedInstanced > 0)
    if (!meshesReady && meshWaitTicksRef.current < MAX_MESH_WAIT_TICKS) {
      meshWaitTicksRef.current += 1
      return
    }

    if (!scene.environment && envWaitTicksRef.current < MAX_ENV_WAIT_TICKS) {
      envWaitTicksRef.current += 1
      return
    }

    if (!compiledRef.current) {
      compiledRef.current = true
      if (!isSoftwareWebGLContext(gl.getContext())) {
        try {
          gl.compile(scene, camera)
        } catch {
          // Ignore driver-specific compile warnings; R3F compiles lazily on draw.
        }
      }
    }

    renderedFramesRef.current += 1
    if (renderedFramesRef.current < FRAMES_AFTER_READY) return

    scheduledRef.current = true
    raf1Ref.current = window.requestAnimationFrame(() => {
      raf1Ref.current = null
      raf2Ref.current = window.requestAnimationFrame(() => {
        raf2Ref.current = null
        doneRef.current = true
        setAppReady(true)
      })
    })
  })

  useEffect(
    () => () => {
      cancelPendingRafs()
      setAppReady(false)
    },
    [setAppReady],
  )

  return null
}
