import { getWorld } from '../config/worldRegistry'

interface WorldManagerProps {
  worldId: string
  onExit: () => void
}

// Mounts a single world by id from the registry, plus the one bit of UI
// every world shares: a way back out. Unmounting WorldManager (by the
// parent clearing activeWorldId) tears down the whole world subtree,
// including its <Canvas>, so there's never more than one WebGL context
// alive at a time.
export function WorldManager({ worldId, onExit }: WorldManagerProps) {
  const world = getWorld(worldId)
  if (!world) return null

  const World = world.component

  return (
    <>
      <World />
      <button className="world-back-button" onClick={onExit}>
        ← Back to overview
      </button>
    </>
  )
}
