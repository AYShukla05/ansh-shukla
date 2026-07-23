# Night Island — a drivable 3D portfolio homepage

A portfolio homepage where the visitor drives a small car around a low-poly
floating island at night. Each building is a section of the portfolio
(About, Skills, a Project, Experience, Contact) — drive up to a building and
press **E** (or **Enter**) to open its content panel.

## Running it

```bash
npm install
npm run dev
```

Then open the printed local URL (usually `http://localhost:5173`).

```bash
npm run build    # production build to dist/
npm run preview  # preview the production build locally
```

## Where to edit content

**Everything you'll actually want to change lives in one file:**
[`src/content/sections.ts`](src/content/sections.ts).

- `siteMeta` — the name and tagline shown on the plaza monument (and at the
  top of the accessible fallback page).
- `sections` — one entry per building (About, Skills, Project, Experience,
  Contact). Each has a `title`, `description`, `tags`, and `links`. Three
  sections also use richer optional fields instead of (or alongside) the
  flat ones: `stats` (About — label/value facts), `tagGroups` (Skills —
  tags grouped under a label instead of one flat list), and `timeline`
  (Experience — period/title/description entries instead of one
  description). `ContentPanel` and `AccessibleFallback` both render these
  through the shared `SectionBody` component, so update rendering in one
  place if the shape changes again.

This is the single source of truth: both the 3D content panels and the
accessible fallback page read from this same array, so you only ever edit
content in one place.

Building *positions/shapes* on the island (separate from their content) are
in [`src/scene/buildings/buildingLayout.ts`](src/scene/buildings/buildingLayout.ts)
if you want to rearrange the island — each entry's `id` must match a
`sections` entry's `id`.

## Controls

- **Drive**: WASD or arrow keys
- **Zoom the camera**: mouse scroll wheel, or +/- keys
- **Enter a building**: E or Enter, when the "ENTER ↵" prompt is showing
- **Close a panel**: Escape, or the × button
- **Touch devices**: an on-screen D-pad appears automatically; tapping the
  "ENTER" prompt also opens a panel
- **Keyboard-only / screen readers**: a hidden navigation list (reachable by
  pressing Tab) lets you jump straight to any section without driving
- **Reduced motion**: if your OS has "reduce motion" enabled, the 3D scene
  is skipped entirely in favor of a plain, scrollable static page with the
  same content
- **Finding your way**: a signpost near the spawn point points toward every
  building, and a minimap (top-right) tracks your position/heading and which
  sections you've already opened. A one-line control hint shows on load and
  dismisses after your first input.

## Project structure

- `src/scene/` — the 3D scene: car physics, chase camera, buildings, road,
  sky/particles, and the bloom post-processing pass
- `src/store/useGameStore.ts` — zustand store for UI-relevant state (which
  building is nearby, which panel is open, whether driving controls are
  paused)
- `src/ui/` — HTML overlays (content panel, hidden nav, touch D-pad,
  minimap, onboarding hint, accessible fallback page)
- `src/content/sections.ts` — **the file to edit** — all portfolio content
- `src/input/` — keyboard control mapping and the touch-input state that
  Car.tsx merges with keyboard input each frame

## Known limitations

- Built entirely from primitive Three.js geometry (boxes, cones, cylinders)
  by design — there are no external 3D model files.
- Heavy visual effects (bloom, particles, shadows) assume a real GPU. Very
  low-end devices or software-rendered environments (e.g. some CI/sandboxed
  browsers) will see a much lower frame rate — this is a rendering-cost
  tradeoff, not a logic bug.
- Building collision is proximity-based only (distance check), not physical
  — the car can visually overlap building geometry rather than bumping into
  it. This matches the "arcade" feel the project intentionally goes for.
- No sound/music.
