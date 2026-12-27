import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { WorldManager } from './worlds/WorldManager'
import { LandingPage } from './ui/landing/LandingPage'
import { getWorld } from './config/worldRegistry'
import type { CompanionSurface } from './store/useCompanionStore'

const PipWidget = lazy(() =>
  import('./ui/companion/PipWidget').then((m) => ({ default: m.PipWidget })),
)

const WORLD_PATH_PREFIX = '/worlds/'

function worldIdFromPath(pathname: string): string | null {
  if (!pathname.startsWith(WORLD_PATH_PREFIX)) return null
  const id = pathname.slice(WORLD_PATH_PREFIX.length)
  const world = getWorld(id)
  return world && !world.comingSoon ? id : null
}

function scrollToSection(sectionId: string, smooth = false) {
  requestAnimationFrame(() => {
    if (sectionId === 'worlds') {
      window.dispatchEvent(new CustomEvent('pip:jump-worlds'))
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: smooth && !reduced ? 'smooth' : 'auto',
      block: 'start',
    })
  })
}

function App() {
  const [activeWorldId, setActiveWorldId] = useState<string | null>(() => {
    const worldId = worldIdFromPath(window.location.pathname)
    if (!worldId && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/')
    }
    return worldId
  })

  const pendingLandingSectionRef = useRef<string | null>(null)

  useEffect(() => {
    document.body.classList.toggle('world-active', activeWorldId !== null)
    if (activeWorldId === null && pendingLandingSectionRef.current) {
      const target = pendingLandingSectionRef.current
      pendingLandingSectionRef.current = null
      scrollToSection(target, false)
    }
  }, [activeWorldId])

  useEffect(() => {
    function handlePopState() {
      const worldId = worldIdFromPath(window.location.pathname)
      setActiveWorldId((prevWorldId) => {
        if (!worldId && prevWorldId) scrollToSection('worlds', false)
        return worldId
      })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const enterWorld = useCallback((worldId: string) => {
    const world = getWorld(worldId)
    if (!world || world.comingSoon) return
    pendingLandingSectionRef.current = null
    window.history.pushState(null, '', `${WORLD_PATH_PREFIX}${worldId}`)
    setActiveWorldId(worldId)
  }, [])

  const exitWorld = useCallback((sectionId = 'worlds') => {
    pendingLandingSectionRef.current = sectionId
    window.history.pushState(null, '', `/#${sectionId}`)
    setActiveWorldId(null)
  }, [])

  const navigateLandingSection = useCallback((sectionId: string) => {
    scrollToSection(sectionId, true)
  }, [])

  const surface: CompanionSurface =
    activeWorldId === 'choco-island' ||
    activeWorldId === 'ice-island' ||
    activeWorldId === 'aether-sky-forge'
      ? activeWorldId
      : 'landing'

  return (
    <>
      {activeWorldId ? (
        <WorldManager worldId={activeWorldId} onExit={() => exitWorld('worlds')} onEnterWorld={enterWorld} />
      ) : (
        <LandingPage onEnterWorld={enterWorld} />
      )}
      <Suspense fallback={null}>
        <PipWidget
          surface={surface}
          onEnterWorld={enterWorld}
          onExitWorld={exitWorld}
          onNavigateLandingSection={navigateLandingSection}
        />
      </Suspense>
    </>
  )
}

export default App
