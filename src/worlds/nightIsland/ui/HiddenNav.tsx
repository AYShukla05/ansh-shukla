import { sections } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'

// Visually hidden until focused. Lets keyboard-only and screen-reader users
// open any section's content panel without driving to it.
export function HiddenNav() {
  const openPanel = useGameStore((s) => s.openPanel)
  const openGaragePortal = useGameStore((s) => s.openGaragePortal)

  return (
    <nav aria-label="Portfolio sections" className="hidden-nav">
      <p className="hidden-nav-hint">Keyboard shortcut: jump directly to a section.</p>
      <ul>
        {sections.map((section) => (
          <li key={section.id}>
            <button type="button" onClick={() => openPanel(section.id)}>
              Open {section.title} section
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={openGaragePortal}>
            Open Garage portal
          </button>
        </li>
      </ul>
    </nav>
  )
}
