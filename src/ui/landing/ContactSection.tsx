import { useEffect, useState, type FormEvent } from 'react'
import { getSection, siteMeta } from '../../content/sections'
import { useMagnetic } from '../../hooks/useMagnetic'

type InquiryType = 'hiring' | 'freelance' | 'question'

interface ContactReceipt {
  receiptId: string
  automatedDeliveryActive: boolean
  triage: {
    category: InquiryType
    label: string
    priority: 'high' | 'normal'
    responseEta: string
    autoReplySubject: string
    autoReplyPreview: string
    recommendedLinks?: Array<{ label: string; url: string }>
  }
  delivery: {
    ownerEmailSent: boolean
    autoReplySent: boolean
    webhookSent: boolean
    telegramSent: boolean
  }
  mailtoFallbackUrl: string
  whatsappHandoffUrl: string | null
}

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

const INQUIRY_OPTIONS: Array<{ id: InquiryType; label: string }> = [
  { id: 'hiring', label: 'Full-Time Role' },
  { id: 'freelance', label: 'Freelance / AI' },
  { id: 'question', label: 'Quick Question' },
]

export function ContactSection() {
  const section = getSection('contact')
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [inquiryType, setInquiryType] = useState<InquiryType>('hiring')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<ContactReceipt | null>(null)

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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) return
    setErrorMsg(null)
    setSubmitting(true)
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          inquiryType,
          message: message.trim(),
          website,
        }),
      })
      const data = (await resp.json().catch(() => null)) as
        | (ContactReceipt & { ok?: boolean; message?: string })
        | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.message || 'Could not send your message. Please try again or email directly.')
        return
      }
      setReceipt(data)
    } catch {
      setErrorMsg('Network issue while sending. You can still copy my email or send directly below.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleResetForm() {
    setReceipt(null)
    setMessage('')
    setErrorMsg(null)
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

        <div className="contact-layout">
          <div className="contact-form-panel">
            {receipt ? (
              <div className="contact-receipt" role="status" aria-live="polite">
                <div className="contact-receipt-head">
                  <span className="contact-receipt-kicker">
                    {receipt.triage.label} &middot; Ref {receipt.receiptId}
                  </span>
                  <span className="contact-receipt-eta">{receipt.triage.responseEta}</span>
                </div>
                <h3>
                  {receipt.automatedDeliveryActive
                    ? 'Message routed — confirmation ready'
                    : 'Inquiry triaged — ready to send'}
                </h3>
                <p className="contact-receipt-lead">
                  {receipt.delivery.autoReplySent
                    ? `A confirmation email was sent to ${email.trim()}.`
                    : receipt.automatedDeliveryActive
                      ? 'Your message was forwarded through the automated inquiry pipeline.'
                      : 'Instant mail delivery is currently standing by. Use the pre-filled link below to send your message directly in one click.'}
                </p>

                <div className="contact-receipt-meta">
                  {receipt.delivery.ownerEmailSent && <span>Email delivered</span>}
                  {receipt.delivery.autoReplySent && <span>Auto-reply sent</span>}
                  {receipt.delivery.telegramSent && <span>Instant alert sent</span>}
                  {receipt.delivery.webhookSent && <span>Workflow triggered</span>}
                </div>

                <div className="contact-receipt-preview">
                  <span className="contact-receipt-preview-label">Auto-reply draft</span>
                  <strong>{receipt.triage.autoReplySubject}</strong>
                  <p>{receipt.triage.autoReplyPreview}</p>
                  {receipt.triage.recommendedLinks && receipt.triage.recommendedLinks.length > 0 && (
                    <div className="contact-receipt-links">
                      {receipt.triage.recommendedLinks.map((link) => (
                        <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer">
                          {link.label} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="contact-receipt-actions">
                  {receipt.whatsappHandoffUrl && (
                    <a
                      className="contact-submit-btn contact-whatsapp-btn"
                      href={receipt.whatsappHandoffUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Continue on WhatsApp ↗
                    </a>
                  )}
                  <a
                    className={!receipt.automatedDeliveryActive && !receipt.whatsappHandoffUrl ? 'contact-submit-btn' : 'contact-link-button'}
                    href={receipt.mailtoFallbackUrl}
                  >
                    Open in Mail App ↗
                  </a>
                  <button type="button" className="contact-reset-btn" onClick={handleResetForm}>
                    Send another note
                  </button>
                </div>
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleSubmit} noValidate>
                <div className="contact-type-row" role="radiogroup" aria-label="Inquiry type">
                  {INQUIRY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={inquiryType === opt.id}
                      className={`contact-type-btn${inquiryType === opt.id ? ' is-active' : ''}`}
                      onClick={() => setInquiryType(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="contact-field-grid">
                  <label className="contact-field">
                    <span>Name</span>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      placeholder="Your name"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label className="contact-field">
                    <span>Email</span>
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                </div>

                <label className="contact-field">
                  <span>Company or team (optional)</span>
                  <input
                    type="text"
                    name="company"
                    autoComplete="organization"
                    placeholder="Where are you reaching out from?"
                    maxLength={100}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </label>

                <label className="contact-field">
                  <span>Message</span>
                  <textarea
                    name="message"
                    rows={4}
                    placeholder={
                      inquiryType === 'hiring'
                        ? 'Share the role, team, or timeline — I will send back a tailored reply.'
                        : inquiryType === 'freelance'
                          ? 'What manual workflow or product idea would you like to build?'
                          : 'Ask anything about my projects, stack, or availability.'
                    }
                    required
                    minLength={10}
                    maxLength={2500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </label>

                {/* Hidden honeypot field against automated spam submissions */}
                <label className="contact-honeypot" aria-hidden="true">
                  Website
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>

                {errorMsg && (
                  <p className="contact-form-error" role="alert">
                    {errorMsg}
                  </p>
                )}

                <div className="contact-form-footer">
                  <button type="submit" className="contact-submit-btn" disabled={submitting}>
                    {submitting ? 'Triaging & sending…' : 'Send Message'}
                  </button>
                  <span className="contact-form-hint">
                    Auto-triaged with instant confirmation &amp; direct reply.
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>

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
          Prefer your mail app? <a href={`mailto:${siteMeta.email}`}>Email directly</a> · Phone
          number is included in the resume PDF.
        </p>
        <span className="sr-only-live" aria-live="polite">
          {copiedEmail ? `Copied ${siteMeta.email} to clipboard` : ''}
        </span>
      </div>
    </section>
  )
}
