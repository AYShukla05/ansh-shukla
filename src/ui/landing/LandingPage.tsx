import { Hero } from './Hero'
import { SpaceBackground } from './SpaceBackground'
import './landing.css'

export function LandingPage() {
  return (
    <div className="landing-page">
      <SpaceBackground />
      <div className="hero-bento">
        <Hero />
      </div>
    </div>
  )
}
