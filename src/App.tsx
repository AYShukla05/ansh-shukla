import { useEffect, useRef, useState } from 'react'
import { WorldManager } from './world/WorldManager'
import { LandingPage } from './ui/landing/LandingPage'

function App() {
  const [activeWorldId, setActiveWorldId] = useState<string | null>(null)
  const scrollPositionRef = useRef(0)

  // The world is a fixed, non-scrolling viewport; the landing page is a
  // normal scrolling document. Toggle that on <body> here rather than per
  // component, since it's a document-level concern.
  useEffect(() => {
    document.body.classList.toggle('world-active', activeWorldId !== null)
  }, [activeWorldId])

  const enterWorld = (worldId: string) => {
    scrollPositionRef.current = window.scrollY
    setActiveWorldId(worldId)
  }

  const exitWorld = () => {
    setActiveWorldId(null)
    requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current))
  }

  if (activeWorldId) {
    return <WorldManager worldId={activeWorldId} onExit={exitWorld} />
  }

  return <LandingPage onEnterWorld={enterWorld} />
}

export default App
