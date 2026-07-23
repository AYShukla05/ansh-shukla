// Faint, static film-grain texture over the whole page — cheap (one tiled
// SVG noise background, no canvas/JS per-frame cost) and reads as more
// cinematic than the flat gradients of the space backdrop on its own. The
// subtle flicker (see .grain-overlay's animation in landing.css) is turned
// off under prefers-reduced-motion; the grain texture itself stays since a
// static texture isn't motion.
export function GrainOverlay() {
  return <div className="grain-overlay" aria-hidden="true" />
}
