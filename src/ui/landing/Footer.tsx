export function Footer({
  worldsReady = true,
  onJumpToWorlds,
}: {
  worldsReady?: boolean
  onJumpToWorlds?: () => void
}) {
  return (
    <footer className="landing-footer">
      <p>
        © 2026 Ansh Shukla —{' '}
        <a
          className="footer-worlds-link"
          href="#worlds"
          onClick={(e) => {
            if (!worldsReady && onJumpToWorlds) {
              e.preventDefault()
              onJumpToWorlds()
            }
          }}
        >
          explore the worlds ↑
        </a>
      </p>
    </footer>
  )
}
