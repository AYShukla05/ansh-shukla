import { Hero } from './Hero'
import { OrbitMap } from './OrbitMap'
import { SpaceBackground } from './SpaceBackground'
import './landing.css'

export function LandingPage() {
  return (
    <div className="landing-page">
      <SpaceBackground />
      <div className="hero-bento">
        <Hero />
        <OrbitMap />
      </div>
    </div>
  )
}
