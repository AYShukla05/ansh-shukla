import { useEffect, useState } from 'react'
import { WorldManager } from './worlds/WorldManager'
import { LandingPage } from './ui/landing/LandingPage'
import { getWorld } from './config/worldRegistry'

const WORLD_PATH_PREFIX = '/worlds/'

function worldIdFromPath(pathname: string): string | null {
  if (!pathname.startsWith(WORLD_PATH_PREFIX)) return null
  const id = pathname.slice(WORLD_PATH_PREFIX.length)
  const world = getWorld(id)
  return world && !world.comingSoon ? id : null
}

// Every world is entered from the Worlds section (WorldHub) and nothing
// else, so "leaving a world" always means "back to Worlds" — not a plain
// scroll-to-top. Doing this as an explicit scroll rather than relying on
// the browser's own scroll restoration sidesteps a real ordering problem:
// the world is a fixed, non-scrolling viewport (overflow hidden on body,
// see the world-active toggle below), so any restore attempt that lands
// before React has swapped that back out has nothing to scroll.
function scrollToWorlds() {
  requestAnimationFrame(() => {
    document.getElementById('worlds')?.scrollIntoView({ block: 'start' })
  })
}

function App() {
  // Lazy init reads the real URL so a refresh (or a direct link) lands back
  // inside the right world instead of always bouncing to the landing page.
  // An unrecognized /worlds/* path (bad id, or leftover from a removed
  // world) falls back to landing and normalizes the address bar to match.
  const [activeWorldId, setActiveWorldId] = useState<string | null>(() => {
    const worldId = worldIdFromPath(window.location.pathname)
    if (!worldId && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/')
    }
    return worldId
  })

  // The world is a fixed, non-scrolling viewport; the landing page is a
  // normal scrolling document. Toggle that on <body> here rather than per
  // component, since it's a document-level concern.
  useEffect(() => {
    document.body.classList.toggle('world-active', activeWorldId !== null)
  }, [activeWorldId])

  // Browser back/forward doesn't go through enterWorld/exitWorld, so it
  // needs its own listener to keep React state in sync with the URL. Same-
  // page hash links (e.g. Hero's href="#worlds") also fire popstate without
  // touching the pathname — only scroll when a world was actually active,
  // so those hash jumps still scroll natively instead of being fought back
  // to the Worlds section.
  useEffect(() => {
    function handlePopState() {
      const worldId = worldIdFromPath(window.location.pathname)
      setActiveWorldId((prevWorldId) => {
        if (!worldId && prevWorldId) scrollToWorlds()
        return worldId
      })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const enterWorld = (worldId: string) => {
    const world = getWorld(worldId)
    if (!world || world.comingSoon) return
    window.history.pushState(null, '', `${WORLD_PATH_PREFIX}${worldId}`)
    setActiveWorldId(worldId)
  }

  const exitWorld = () => {
    window.history.pushState(null, '', '/#worlds')
    setActiveWorldId(null)
    scrollToWorlds()
  }

  if (activeWorldId) {
    return <WorldManager worldId={activeWorldId} onExit={exitWorld} onEnterWorld={enterWorld} />
  }

  return <LandingPage onEnterWorld={enterWorld} />
}

export default App
