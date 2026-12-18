import { Suspense, useLayoutEffect } from 'react'
import { getWorld } from '../config/worldRegistry'
import { LoadingScreen } from '../ui/LoadingScreen'
import { useGameStore } from '../store/useGameStore'

interface WorldManagerProps {
  worldId: string
  onExit: () => void
  onEnterWorld: (worldId: string) => void
}

// Mounts a single world by id from the registry, plus the one bit of UI
// every world shares: a way back out. Unmounting WorldManager (by the
// parent clearing activeWorldId) tears down the whole world subtree,
// including its <Canvas>, so there's never more than one WebGL context
// alive at a time.
export function WorldManager({ worldId, onExit, onEnterWorld }: WorldManagerProps) {
  useLayoutEffect(() => {
    useGameStore.getState().setActiveWorld(worldId)
  }, [worldId])

  const world = getWorld(worldId)
  if (!world) return null

  const World = world.component

  return (
    <div className={`world-shell world-shell--${worldId}`}>
      <Suspense
        key={worldId}
        fallback={
          <LoadingScreen
            forceVisible
            kicker={world.name}
            hint={world.loadingHint ?? 'Loading world…'}
          />
        }
      >
        <World onExitWorld={onExit} onEnterWorld={onEnterWorld} />
      </Suspense>
      <button className={`world-back-button world-back-button--${worldId}`} onClick={onExit}>
        ← Back to overview
      </button>
    </div>
  )
}
