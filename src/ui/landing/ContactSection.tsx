import { useEffect, useState } from 'react'
import { getSection, siteMeta } from '../../content/sections'
import { useMagnetic } from '../../hooks/useMagnetic'

function ContactLinkButton({ label, href }: { label: string; href: string }) {
  const ref = useMagnetic<HTMLAnchorElement>(0.4)
  const isMailOrTel = href.startsWith('mailto:') || href.startsWith('tel:')
  return (
    <a
      ref={ref}
      className="contact-link-button"
      href={href}
      target={isMailOrTel ? undefined : '_blank'}
      rel={isMailOrTel ? undefined : 'noreferrer'}
    >
      {isMailOrTel ? label : `${label} ↗`}
    </a>
  )
}

export function ContactSection() {
  const section = getSection('contact')
  const [copiedEmail, setCopiedEmail] = useState(false)
  const copyRef = useMagnetic<HTMLButtonElement>(0.35)
  const resumeRef = useMagnetic<HTMLAnchorElement>(0.35)

  useEffect(() => {
    if (!copiedEmail) return
    const timer = window.setTimeout(() => setCopiedEmail(false), 2200)
    return () => window.clearTimeout(timer)
  }, [copiedEmail])

  if (!section) return null

  async function handleCopyEmail() {
    try {
      await navigator.clipboard?.writeText(siteMeta.email)
      setCopiedEmail(true)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = siteMeta.email
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setCopiedEmail(true)
      } finally {
        document.body.removeChild(textarea)
      }
    }
  }

  return (
    <section id="contact" className="landing-section" aria-labelledby="contact-heading">
      <div className="landing-card">
        <div className="contact-availability">
          <span className="contact-availability-dot" aria-hidden="true" />
          <div className="contact-availability-copy">
            <strong>{siteMeta.availabilityTitle}</strong>
            <span>{siteMeta.availabilityDetail}</span>
          </div>
          <button
            type="button"
            className="contact-fit-cta"
            onClick={() => window.dispatchEvent(new CustomEvent('ansh:open-jd'))}
          >
            Check role fit ↗
          </button>
        </div>
        <h2 id="contact-heading">{section.title}</h2>
        <p>{section.description}</p>
        <div className="contact-link-row">
          <button
            ref={copyRef}
            type="button"
            className={`contact-link-button contact-copy-button${copiedEmail ? ' is-copied' : ''}`}
            onClick={handleCopyEmail}
          >
            {copiedEmail ? `Copied ${siteMeta.email} ✓` : `Copy Email (${siteMeta.email})`}
          </button>
          <a
            ref={resumeRef}
            className="contact-link-button"
            href={siteMeta.resumePath}
            target="_blank"
            rel="noreferrer"
          >
            Resume (PDF) ↗
          </a>
          {section.links
            .filter((link) => !link.href.startsWith('mailto:') && !link.href.startsWith('tel:'))
            .map((link) => (
              <ContactLinkButton key={link.label} label={link.label} href={link.href} />
            ))}
        </div>
        <p className="contact-note">
          Prefer your mail app? <a href={`mailto:${siteMeta.email}`}>Send an email</a> · Phone number
          is included in the resume.
        </p>
        <span className="sr-only-live" aria-live="polite">
          {copiedEmail ? `Copied ${siteMeta.email} to clipboard` : ''}
        </span>
      </div>
    </section>
  )
}
