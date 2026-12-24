import { useEffect, useState } from 'react'
import { airshipState, clearAirshipTarget, flightInput } from '../airshipState'
import { cancelSkyArrivalIntro } from '../cameraMode'
import { MAX_ALTITUDE, MIN_ALTITUDE } from '../islandLayout'
import { useSkyForgeStore } from '../skyForgeStore'

/** Compact, instinctive on-screen Climb / Dive / Altitude Gauge / Boost / Spell pad styled to match Aether Sky-Forge */
export function SkyFlightControls() {
  const rideMode = useSkyForgeStore((s) => s.rideMode)
  const [altPct, setAltPct] = useState(40)
  const [climbing, setClimbing] = useState<'up' | 'down' | null>(null)
  const [boosting, setBoosting] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      const pct = Math.max(
        0,
        Math.min(100, ((airshipState.position.y - MIN_ALTITUDE) / (MAX_ALTITUDE - MIN_ALTITUDE)) * 100),
      )
      setAltPct(Math.round(pct))
    }, 120)
    return () => {
      window.clearInterval(id)
      flightInput.climb = 0
      flightInput.boost = false
    }
  }, [])

  const startClimb = (dir: 'up' | 'down') => (e: React.PointerEvent) => {
    e.stopPropagation()
    clearAirshipTarget()
    cancelSkyArrivalIntro()
    flightInput.climb = dir === 'up' ? 1 : -1
    setClimbing(dir)
  }

  const stopClimb = () => {
    flightInput.climb = 0
    setClimbing(null)
  }

  const startBoost = (e: React.PointerEvent) => {
    e.stopPropagation()
    clearAirshipTarget()
    cancelSkyArrivalIntro()
    flightInput.boost = true
    setBoosting(true)
  }

  const stopBoost = () => {
    flightInput.boost = false
    setBoosting(false)
  }

  const isBroom = rideMode === 'broom'

  return (
    <div role="group" aria-label="Flight altitude controls" className="skyforge-flight-pad">
      <button
        type="button"
        title="Hold to fly higher (Space)"
        onPointerDown={startClimb('up')}
        onPointerUp={stopClimb}
        onPointerLeave={stopClimb}
        onPointerCancel={stopClimb}
        className={`skyforge-flight-btn${climbing === 'up' ? ' is-active' : ''}`}
      >
        <span className="skyforge-flight-arrow" aria-hidden="true">▲</span>
        <span className="skyforge-flight-label">Up</span>
        <span className="skyforge-flight-key">Space</span>
      </button>

      <div className="skyforge-alt-gauge" aria-label={`Altitude ${altPct}%`} title={`Altitude ${altPct}%`}>
        <div className="skyforge-alt-track">
          <div className="skyforge-alt-fill" style={{ height: `${altPct}%` }} />
        </div>
        <span className="skyforge-alt-num">{altPct}%</span>
      </div>

      <button
        type="button"
        title="Hold to swoop lower (Ctrl, C, or Z)"
        onPointerDown={startClimb('down')}
        onPointerUp={stopClimb}
        onPointerLeave={stopClimb}
        onPointerCancel={stopClimb}
        className={`skyforge-flight-btn${climbing === 'down' ? ' is-active' : ''}`}
      >
        <span className="skyforge-flight-arrow" aria-hidden="true">▼</span>
        <span className="skyforge-flight-label">Down</span>
        <span className="skyforge-flight-key">Ctrl</span>
      </button>

      <div className="skyforge-flight-sep" aria-hidden="true" />
      <button
        type="button"
        title="Hold to turbo boost (Shift)"
        onPointerDown={startBoost}
        onPointerUp={stopBoost}
        onPointerLeave={stopBoost}
        onPointerCancel={stopBoost}
        className={`skyforge-flight-chip skyforge-flight-boost${boosting ? ' is-active' : ''}`}
      >
        Boost <span className="skyforge-flight-key">Shift</span>
      </button>

      {isBroom && (
        <button
          type="button"
          title="Cast Lumos/Patronus spell (F)"
          onClick={(e) => {
            e.stopPropagation()
            useSkyForgeStore.getState().castSpell()
          }}
          className="skyforge-flight-chip skyforge-flight-spell"
        >
          Spell <span className="skyforge-flight-key">F</span>
        </button>
      )}
    </div>
  )
}
