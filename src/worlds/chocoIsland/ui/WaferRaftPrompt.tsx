import { useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { isTouchDevice } from '../../../input/touchState'
import { useChocoStore } from '../chocoStore'
import { toggleRaftBoarding } from '../raftState'

/** Candy-themed floating action button when near or aboard the Peppermint Wafer Boat. */
export function WaferRaftPrompt() {
  const nearRaft = useChocoStore((s) => s.nearRaft)
  const ridingRaft = useChocoStore((s) => s.ridingRaft)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const [touch] = useState(() => isTouchDevice())

  if (openSectionId || (!nearRaft && !ridingRaft)) return null

  // Lift slightly if a landmark ProximityPrompt is also visible at bottom-center
  const lifted = Boolean(nearBuildingId && !ridingRaft)

  return (
    <button
      type="button"
      className={`choco-raft-prompt${lifted ? ' is-lifted' : ''}${ridingRaft ? ' is-riding' : ''}`}
      onClick={toggleRaftBoarding}
    >
      <span>
        {ridingRaft ? 'Wafer Paddle Boat · W/S paddle' : 'Chocolate River Wafer Boat'}
      </span>
      <strong>
        {ridingRaft
          ? touch
            ? 'Tap to step ashore'
            : 'Press F to step ashore'
          : touch
            ? 'Tap to board'
            : 'Press F to board'}
      </strong>
    </button>
  )
}
