import { getSection } from '../../content/sections'
import { useMagnetic } from '../../hooks/useMagnetic'

// Its own component (not inlined in the .map() below) purely so useMagnetic
// — a hook — has one component instance per link to attach to; hooks can't
// be called from inside an array callback.
function ContactLinkButton({ label, href }: { label: string; href: string }) {
  const ref = useMagnetic<HTMLAnchorElement>(0.4)
  return (
    <a ref={ref} className="contact-link-button" href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  )
}

// A row of link buttons rather than SectionBody's stacked underline links —
// contact is the "take action" section, so it gets a more clickable treatment.
export function ContactSection() {
  const section = getSection('contact')
  if (!section) return null

  return (
    <section id="contact" className="landing-section" aria-labelledby="contact-heading">
      <div className="landing-card">
        <h2 id="contact-heading">{section.title}</h2>
        <p>{section.description}</p>
        <div className="contact-link-row">
          {section.links.map((link) => (
            <ContactLinkButton key={link.label} label={link.label} href={link.href} />
          ))}
        </div>
      </div>
    </section>
  )
}
