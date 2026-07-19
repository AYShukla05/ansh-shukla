import { createContext, type RefObject } from 'react'

// drei's <Html> portals into the Canvas's own wrapper div by default, which
// has no z-index of its own — so its internal (very high) z-index only
// wins against other z-index:auto siblings, not against anything that
// declares an explicit one, like the minimap panel. Rendering these labels
// into this dedicated, explicitly-stacked layer instead lets them sit
// above fixed UI panels regardless of where they land on screen.
export const HtmlPortalContext = createContext<RefObject<HTMLDivElement | null> | null>(null)
