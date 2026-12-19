import crypto from 'node:crypto'
import type { Request, Response } from 'express'
import { projects } from '../src/content/projects.ts'
import { siteMeta } from '../src/content/sections.ts'
import { isAllowedOrigin, sanitizeString } from './chat.ts'
import { checkScopedRateLimit } from './sessions.ts'

export type InquiryType = 'hiring' | 'freelance' | 'question'

interface TriageResult {
  category: InquiryType
  label: string
  priority: 'high' | 'normal'
  responseEta: string
  autoReplySubject: string
  autoReplyLead: string
  recommendedLinks: Array<{ label: string; url: string }>
}

interface DeliveryStatus {
  ownerEmailSent: boolean
  autoReplySent: boolean
  webhookSent: boolean
  telegramSent: boolean
}

const RESEND_EMAIL_URL = 'https://api.resend.com/emails'
const BREVO_EMAIL_URL = 'https://api.brevo.com/v3/smtp/email'
const OUTBOUND_TIMEOUT_MS = 9_000
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

// Strict hardcoded allowlist for project backend wake-up & health checks (no user-supplied URLs).
const PROJECT_BACKENDS = {
  smartkart: {
    id: 'smartkart',
    name: 'SmartKart',
    url: 'https://smartkart-backend-p74d.onrender.com/api/docs/',
    liveSiteUrl: 'https://smartkart.pages.dev',
  },
  loretrace: {
    id: 'loretrace',
    name: 'LoreTrace',
    url: 'https://loretrace.onrender.com/',
    liveSiteUrl: 'https://loretrace.pages.dev',
  },
} as const

type ProjectBackendId = keyof typeof PROJECT_BACKENDS

interface BackendHealthSnapshot {
  id: ProjectBackendId
  name: string
  status: 'awake' | 'sleeping' | 'unknown'
  latencyMs: number | null
  httpStatus: number | null
  checkedAt: string
}

const HEALTH_CACHE_TTL_MS = 30_000
const backendHealthCache = new Map<ProjectBackendId, { data: BackendHealthSnapshot; expiresAt: number }>()

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function sanitizeMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return ''
  let out = ''
  for (let i = 0; i < value.length && out.length < maxLen + 32; i++) {
    const code = value.charCodeAt(i)
    if ((code <= 0x1f && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) continue
    out += value[i]
  }
  return out.replace(/\r\n/g, '\n').trim().slice(0, maxLen)
}

function sanitizeEmailAddress(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  // Reject any newline/control characters to prevent header injection.
  if (/[\r\n\0]/.test(raw)) return null
  const cleaned = raw.trim().toLowerCase()
  if (cleaned.length < 5 || cleaned.length > 160) return null
  return EMAIL_REGEX.test(cleaned) ? cleaned : null
}

function resolvePublicOrigin(req: Request): string {
  const candidates = [process.env.PUBLIC_SITE_URL, process.env.RENDER_EXTERNAL_URL]
  for (const raw of candidates) {
    if (!raw) continue
    try {
      const parsed = new URL(raw.trim())
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.origin
    } catch {
      // Ignore malformed env var
    }
  }
  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : ''
  const host = forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '')
  if (host && !/[^\w.:[\]-]/.test(host)) {
    const protoHeader =
      typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : ''
    const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : req.protocol === 'https' ? 'https' : 'http'
    return `${proto}://${host}`
  }
  return 'https://github.com/AYShukla05/ansh-shukla'
}

function isSafeWebhookUrl(raw: string | undefined): URL | null {
  if (!raw?.trim()) return null
  let parsed: URL
  try {
    parsed = new URL(raw.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null
  const host = parsed.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '169.254.169.254' ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return null
  }
  return parsed
}

function getConfiguredChannels() {
  const emailProvider: 'resend' | 'brevo' | null = process.env.RESEND_API_KEY?.trim()
    ? 'resend'
    : process.env.BREVO_API_KEY?.trim()
      ? 'brevo'
      : null
  const n8nUrl = isSafeWebhookUrl(process.env.N8N_WEBHOOK_URL)
  const telegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim(),
  )
  const rawWa = (process.env.WHATSAPP_NUMBER ?? '').replace(/[^\d]/g, '')
  const whatsappConfigured = rawWa.length >= 10 && rawWa.length <= 15
  return {
    emailProvider,
    emailConfigured: Boolean(emailProvider),
    webhookConfigured: Boolean(n8nUrl),
    telegramConfigured,
    whatsappConfigured,
    whatsappDigits: whatsappConfigured ? rawWa : null,
  }
}

function getOwnerEmail(): string {
  const candidate = sanitizeEmailAddress(process.env.CONTACT_TO_EMAIL)
  return candidate ?? siteMeta.email
}

function getFromEmail(provider: 'resend' | 'brevo'): string {
  const raw = process.env.CONTACT_FROM_EMAIL?.trim()
  if (raw && !/[\r\n\0]/.test(raw) && raw.length <= 180) return raw
  // Resend sandbox sender allows testing immediately when configured; production should set a verified domain.
  return provider === 'resend' ? 'Ansh Shukla <onboarding@resend.dev>' : siteMeta.email
}

function classifyInquiry(
  requestedType: string,
  message: string,
  company: string,
  siteOrigin: string,
): TriageResult {
  const lower = `${message} ${company}`.toLowerCase()
  let category: InquiryType =
    requestedType === 'hiring' || requestedType === 'freelance' || requestedType === 'question'
      ? requestedType
      : 'question'

  if (/role|hiring|recruiter|interview|full-?time|position|engineer|job|jd|opening|talent/.test(lower)) {
    category = 'hiring'
  } else if (/project|freelance|client|contract|build|quote|proposal|automat|retainer|mvp|budget/.test(lower)) {
    category = 'freelance'
  }

  const resumeUrl = `${siteOrigin}${siteMeta.resumePath}`
  const smartkartUrl = 'https://smartkart.pages.dev'
  const loretraceUrl = 'https://loretrace.pages.dev'

  if (category === 'hiring') {
    return {
      category,
      label: 'Full-Time Role Inquiry',
      priority: 'high',
      responseEta: 'Usually within 24 hours',
      autoReplySubject: 'Thanks for reaching out about a role — Ansh Shukla',
      autoReplyLead:
        'I received your note about an engineering opportunity and will reply personally within 24 hours. In the meantime, here are the quickest links for your team:',
      recommendedLinks: [
        { label: 'Resume (PDF)', url: resumeUrl },
        { label: 'SmartKart (Live)', url: smartkartUrl },
        { label: 'LoreTrace (Live)', url: loretraceUrl },
      ],
    }
  }

  if (category === 'freelance') {
    return {
      category,
      label: 'Client / Automation Inquiry',
      priority: 'high',
      responseEta: 'Usually within 24 hours',
      autoReplySubject: 'Got your project inquiry — Ansh Shukla',
      autoReplyLead:
        'Thanks for reaching out about building something together. I will review your scope and reply personally within 24 hours with a quick plan or suggested call times.',
      recommendedLinks: [
        { label: 'SmartKart (AI E-Commerce)', url: smartkartUrl },
        { label: 'LoreTrace (Grounded RAG)', url: loretraceUrl },
        { label: 'GitHub', url: 'https://github.com/AYShukla05' },
      ],
    }
  }

  return {
    category,
    label: 'General Question',
    priority: 'normal',
    responseEta: 'Usually within 1–2 days',
    autoReplySubject: 'Message received — Ansh Shukla',
    autoReplyLead:
      'Thanks for stopping by my portfolio and sending a message. I read every note personally and will get back to you shortly.',
    recommendedLinks: [
      { label: 'Resume (PDF)', url: resumeUrl },
      { label: 'GitHub', url: 'https://github.com/AYShukla05' },
      { label: 'LinkedIn', url: 'https://linkedin.com/in/ansh-shukla05' },
    ],
  }
}

function buildMailtoUrl(to: string, subject: string, body: string): string {
  const params = new URLSearchParams({ subject, body })
  return `mailto:${to}?${params.toString().replace(/\+/g, '%20')}`
}

function buildWhatsAppUrl(digits: string, name: string, categoryLabel: string, message: string): string {
  const snippet = message.replace(/\s+/g, ' ').slice(0, 260)
  const text = `Hi Ansh, I'm ${name} (${categoryLabel}). ${snippet}`
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

async function sendEmailViaProvider(params: {
  provider: 'resend' | 'brevo'
  to: string
  replyTo?: string
  subject: string
  html: string
  text: string
}): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OUTBOUND_TIMEOUT_MS)
  try {
    if (params.provider === 'resend') {
      const apiKey = process.env.RESEND_API_KEY?.trim()
      if (!apiKey) return false
      const payload: Record<string, unknown> = {
        from: getFromEmail('resend'),
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }
      if (params.replyTo) payload.reply_to = params.replyTo
      const resp = await fetch(RESEND_EMAIL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
      if (!resp.ok) {
        console.warn('[automation] Resend delivery failed:', resp.status)
      }
      return resp.ok
    }

    const apiKey = process.env.BREVO_API_KEY?.trim()
    if (!apiKey) return false
    const fromRaw = getFromEmail('brevo')
    const senderMatch = fromRaw.match(/^(.*?)<([^>]+)>$/)
    const sender = senderMatch
      ? { name: senderMatch[1].trim() || 'Ansh Shukla', email: senderMatch[2].trim() }
      : { name: 'Ansh Shukla', email: fromRaw }
    const payload: Record<string, unknown> = {
      sender,
      to: [{ email: params.to }],
      subject: params.subject,
      htmlContent: params.html,
      textContent: params.text,
    }
    if (params.replyTo) payload.replyTo = { email: params.replyTo }
    const resp = await fetch(BREVO_EMAIL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    if (!resp.ok) {
      console.warn('[automation] Brevo delivery failed:', resp.status)
    }
    return resp.ok
  } catch (err) {
    console.warn('[automation] Email provider request error:', err instanceof Error ? err.name : 'unknown')
    return false
  } finally {
    clearTimeout(timer)
  }
}

async function sendTelegramAlert(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim()
  if (!token || !chatId || /[^a-zA-Z0-9:_-]/.test(token)) return false

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OUTBOUND_TIMEOUT_MS)
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 3500), disable_web_page_preview: true }),
      signal: controller.signal,
    })
    if (!resp.ok) {
      console.warn('[automation] Telegram alert failed:', resp.status)
    }
    return resp.ok
  } catch (err) {
    console.warn('[automation] Telegram request error:', err instanceof Error ? err.name : 'unknown')
    return false
  } finally {
    clearTimeout(timer)
  }
}

async function dispatchN8nWebhook(payload: Record<string, unknown>): Promise<boolean> {
  const target = isSafeWebhookUrl(process.env.N8N_WEBHOOK_URL)
  if (!target) return false
  const body = JSON.stringify(payload)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim()
  if (secret) {
    headers['X-Portfolio-Signature'] = `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OUTBOUND_TIMEOUT_MS)
  try {
    const resp = await fetch(target.toString(), {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
      redirect: 'error',
    })
    if (!resp.ok) {
      console.warn('[automation] Webhook delivery failed:', resp.status)
    }
    return resp.ok
  } catch (err) {
    console.warn('[automation] Webhook request error:', err instanceof Error ? err.name : 'unknown')
    return false
  } finally {
    clearTimeout(timer)
  }
}

function renderAutoReplyEmail(params: {
  name: string
  triage: TriageResult
  message: string
  receiptId: string
}): { html: string; text: string } {
  const linksHtml = params.triage.recommendedLinks
    .map(
      (l) =>
        `<a href="${escapeHtml(l.url)}" style="display:inline-block;margin:4px 8px 4px 0;padding:8px 14px;border-radius:8px;background:#0f172a;color:#34f5c5;text-decoration:none;font-weight:600;font-size:13px;">${escapeHtml(l.label)} &rarr;</a>`,
    )
    .join('')

  const html = `
<!doctype html>
<html>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;margin:0;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0f766e;">${escapeHtml(params.triage.label)} · Ref ${escapeHtml(params.receiptId)}</p>
      <h2 style="margin:0 0 14px;font-size:20px;color:#0f172a;">Hi ${escapeHtml(params.name)},</h2>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(params.triage.autoReplyLead)}</p>
      <div style="margin:0 0 18px;">${linksHtml}</div>
      <div style="background:#f1f5f9;border-radius:10px;padding:12px 14px;margin:0 0 18px;">
        <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Your message</p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#334155;white-space:pre-line;">${escapeHtml(params.message.slice(0, 600))}</p>
      </div>
      <p style="margin:0;font-size:13px;color:#64748b;">Reply directly to this email anytime to reach me personally.<br/>&mdash; Ansh Shukla</p>
    </div>
  </body>
</html>`.trim()

  const text = [
    `Hi ${params.name},`,
    '',
    params.triage.autoReplyLead,
    '',
    ...params.triage.recommendedLinks.map((l) => `- ${l.label}: ${l.url}`),
    '',
    `Expected reply: ${params.triage.responseEta}`,
    `Reference: ${params.receiptId}`,
    '',
    'Your message:',
    params.message.slice(0, 600),
    '',
    'Reply directly to this email anytime to reach me personally.',
    '— Ansh Shukla',
  ].join('\n')

  return { html, text }
}

function renderOwnerAlertEmail(params: {
  name: string
  email: string
  company: string
  message: string
  triage: TriageResult
  receiptId: string
}): { html: string; text: string } {
  const html = `
<!doctype html>
<html>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:20px;color:#0f172a;">
    <h2 style="margin:0 0 10px;">[${escapeHtml(params.triage.priority.toUpperCase())}] ${escapeHtml(params.triage.label)}</h2>
    <p style="margin:4px 0;"><strong>From:</strong> ${escapeHtml(params.name)} &lt;${escapeHtml(params.email)}&gt;</p>
    ${params.company ? `<p style="margin:4px 0;"><strong>Company:</strong> ${escapeHtml(params.company)}</p>` : ''}
    <p style="margin:4px 0;"><strong>Ref:</strong> ${escapeHtml(params.receiptId)}</p>
    <hr style="border:0;border-top:1px solid #e2e8f0;margin:14px 0;" />
    <p style="white-space:pre-line;line-height:1.55;">${escapeHtml(params.message)}</p>
  </body>
</html>`.trim()

  const text = [
    `[${params.triage.priority.toUpperCase()}] ${params.triage.label} (${params.receiptId})`,
    `From: ${params.name} <${params.email}>`,
    params.company ? `Company: ${params.company}` : '',
    '',
    params.message,
  ]
    .filter(Boolean)
    .join('\n')

  return { html, text }
}

export function handleContactHealth(_req: Request, res: Response): void {
  const channels = getConfiguredChannels()
  res.json({
    ok: true,
    emailConfigured: channels.emailConfigured,
    webhookConfigured: channels.webhookConfigured,
    telegramConfigured: channels.telegramConfigured,
    whatsappConfigured: channels.whatsappConfigured,
  })
}

export async function handleContactSubmit(req: Request, res: Response): Promise<void> {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' })
    return
  }
  const contentType = req.headers['content-type'] ?? ''
  if (!contentType.includes('application/json')) {
    res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' })
    return
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkScopedRateLimit('contact', clientIp, 4, 15)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 60))
    res.status(429).json({
      code: 'RATE_LIMITED',
      message: `Please wait ${limit.retryAfterSec ?? 60}s before sending another message.`,
    })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {}

  // Silent honeypot check — automated spam bots fill hidden fields.
  const honeypot = typeof body.website === 'string' ? body.website.trim() : ''
  if (honeypot.length > 0) {
    res.json({ ok: true, receiptId: 'ok', triage: { category: 'question', label: 'Message Received', responseEta: 'Soon' }, delivery: { ownerEmailSent: false, autoReplySent: false, webhookSent: false, telegramSent: false } })
    return
  }

  const name = sanitizeString(body.name, 80)
  const email = sanitizeEmailAddress(body.email)
  const company = sanitizeString(body.company, 100)
  const inquiryType = sanitizeString(body.inquiryType, 24)
  const message = sanitizeMultiline(body.message, 2500)

  if (name.length < 2) {
    res.status(400).json({ code: 'INVALID_NAME', message: 'Please enter your name.' })
    return
  }
  if (!email) {
    res.status(400).json({ code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' })
    return
  }
  if (message.length < 10) {
    res.status(400).json({ code: 'INVALID_MESSAGE', message: 'Please share a short message (at least 10 characters).' })
    return
  }

  const siteOrigin = resolvePublicOrigin(req)
  const triage = classifyInquiry(inquiryType, message, company, siteOrigin)
  const receiptId = `AS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
  const channels = getConfiguredChannels()
  const ownerEmail = getOwnerEmail()

  const delivery: DeliveryStatus = {
    ownerEmailSent: false,
    autoReplySent: false,
    webhookSent: false,
    telegramSent: false,
  }

  const tasks: Promise<void>[] = []

  if (channels.emailProvider) {
    const provider = channels.emailProvider
    const ownerTpl = renderOwnerAlertEmail({ name, email, company, message, triage, receiptId })
    const autoTpl = renderAutoReplyEmail({ name, triage, message, receiptId })
    tasks.push(
      sendEmailViaProvider({
        provider,
        to: ownerEmail,
        replyTo: email,
        subject: `[Portfolio · ${triage.label}] ${name}${company ? ` (${company})` : ''}`,
        html: ownerTpl.html,
        text: ownerTpl.text,
      }).then((ok) => {
        delivery.ownerEmailSent = ok
      }),
      sendEmailViaProvider({
        provider,
        to: email,
        replyTo: ownerEmail,
        subject: triage.autoReplySubject,
        html: autoTpl.html,
        text: autoTpl.text,
      }).then((ok) => {
        delivery.autoReplySent = ok
      }),
    )
  }

  if (channels.telegramConfigured) {
    const tgText = [
      `Portfolio inquiry (${triage.label}) · ${receiptId}`,
      `From: ${name} <${email}>`,
      company ? `Company: ${company}` : '',
      `---`,
      message.slice(0, 700),
    ]
      .filter(Boolean)
      .join('\n')
    tasks.push(
      sendTelegramAlert(tgText).then((ok) => {
        delivery.telegramSent = ok
      }),
    )
  }

  if (channels.webhookConfigured) {
    tasks.push(
      dispatchN8nWebhook({
        event: 'portfolio.contact.submitted',
        receiptId,
        submittedAt: new Date().toISOString(),
        sender: { name, email, company: company || null },
        triage: { category: triage.category, label: triage.label, priority: triage.priority },
        message,
        autoReplyDraft: {
          subject: triage.autoReplySubject,
          lead: triage.autoReplyLead,
          recommendedLinks: triage.recommendedLinks,
        },
      }).then((ok) => {
        delivery.webhookSent = ok
      }),
    )
  }

  await Promise.all(tasks)

  const anyAutomatedDelivery =
    delivery.ownerEmailSent || delivery.autoReplySent || delivery.webhookSent || delivery.telegramSent

  const mailtoFallbackUrl = buildMailtoUrl(
    ownerEmail,
    `${triage.label} — ${name}${company ? ` (${company})` : ''}`,
    `Hi Ansh,\n\n${message}\n\n— ${name}${company ? `, ${company}` : ''}\n${email}`,
  )

  const whatsappHandoffUrl = channels.whatsappDigits
    ? buildWhatsAppUrl(channels.whatsappDigits, name, triage.label, message)
    : null

  res.status(200).json({
    ok: true,
    receiptId,
    automatedDeliveryActive: anyAutomatedDelivery,
    triage: {
      category: triage.category,
      label: triage.label,
      priority: triage.priority,
      responseEta: triage.responseEta,
      autoReplySubject: triage.autoReplySubject,
      autoReplyPreview: triage.autoReplyLead,
      recommendedLinks: triage.recommendedLinks,
    },
    delivery,
    channelsConfigured: {
      email: channels.emailConfigured,
      webhook: channels.webhookConfigured,
      telegram: channels.telegramConfigured,
      whatsapp: channels.whatsappConfigured,
    },
    mailtoFallbackUrl,
    whatsappHandoffUrl,
  })
}

export async function handleSendBrief(req: Request, res: Response): Promise<void> {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' })
    return
  }
  const contentType = req.headers['content-type'] ?? ''
  if (!contentType.includes('application/json')) {
    res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' })
    return
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkScopedRateLimit('brief', clientIp, 3, 10)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 60))
    res.status(429).json({
      code: 'RATE_LIMITED',
      message: `Please wait ${limit.retryAfterSec ?? 60}s before sending another brief.`,
    })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {}
  const toEmail = sanitizeEmailAddress(body.email)
  if (!toEmail) {
    res.status(400).json({ code: 'INVALID_EMAIL', message: 'Please enter a valid work email address.' })
    return
  }

  const roleFocus = sanitizeString(body.roleFocus, 110) || 'Your Open Role'
  const headline = sanitizeString(body.headline, 180) || 'Strong full-stack & AI fit'
  const readySkills = Array.isArray(body.readyDayOne)
    ? body.readyDayOne
        .map((s) => sanitizeString(typeof s === 'object' && s !== null ? (s as { skill?: unknown }).skill : s, 60))
        .filter(Boolean)
        .slice(0, 12)
    : []
  const rampItems = Array.isArray(body.fastRampUp)
    ? body.fastRampUp
        .map((item) => {
          const rec = typeof item === 'object' && item !== null ? (item as { skill?: unknown; note?: unknown }) : {}
          const skill = sanitizeString(rec.skill, 50)
          const note = sanitizeString(rec.note, 160)
          return skill ? { skill, note } : null
        })
        .filter((x): x is { skill: string; note: string } => x !== null)
        .slice(0, 6)
    : []
  const proofPoints = Array.isArray(body.topProofPoints)
    ? body.topProofPoints.map((p) => sanitizeString(p, 220)).filter(Boolean).slice(0, 4)
    : []

  const siteOrigin = resolvePublicOrigin(req)
  const resumeUrl = `${siteOrigin}${siteMeta.resumePath}`
  const ownerEmail = getOwnerEmail()

  const summaryLines = [
    `Ansh Shukla — Role Fit Summary for ${roleFocus}`,
    headline,
    '',
    readySkills.length ? `Ready day one: ${readySkills.join(', ')}` : '',
    rampItems.length ? `Fast ramp-up: ${rampItems.map((r) => r.skill).join(', ')}` : '',
    ...proofPoints.map((p) => `• ${p}`),
    '',
    `Resume (PDF): ${resumeUrl}`,
    `SmartKart (Live): https://smartkart.pages.dev`,
    `LoreTrace (Live): https://loretrace.pages.dev`,
    `Reply to Ansh directly: ${ownerEmail}`,
  ]
    .filter(Boolean)
    .join('\n')

  const mailtoFallbackUrl = buildMailtoUrl(
    toEmail,
    `Ansh Shukla — Role Fit Summary (${roleFocus})`,
    summaryLines,
  )

  const channels = getConfiguredChannels()
  if (!channels.emailProvider) {
    res.status(503).json({
      code: 'EMAIL_NOT_CONFIGURED',
      message: 'Direct email delivery is not configured yet. Open this summary in your mail app or copy Ansh’s email instead.',
      mailtoFallbackUrl,
    })
    return
  }

  const readyHtml = readySkills
    .map(
      (s) =>
        `<span style="display:inline-block;margin:3px 6px 3px 0;padding:4px 10px;border-radius:999px;background:#ecfdf5;color:#065f46;font-size:12px;font-weight:600;">${escapeHtml(s)}</span>`,
    )
    .join('')
  const rampHtml = rampItems
    .map((r) => `<li style="margin:4px 0;color:#334155;"><strong>${escapeHtml(r.skill)}</strong>${r.note ? ` — ${escapeHtml(r.note)}` : ''}</li>`)
    .join('')
  const proofHtml = proofPoints.map((p) => `<li style="margin:4px 0;color:#334155;">${escapeHtml(p)}</li>`).join('')
  const projectLinksHtml = projects
    .filter((p) => p.links.some((l) => /live/i.test(l.label)))
    .map((p) => {
      const live = p.links.find((l) => /live/i.test(l.label))
      return live
        ? `<a href="${escapeHtml(live.href)}" style="color:#0f766e;font-weight:600;margin-right:14px;">${escapeHtml(p.title)} &rarr;</a>`
        : ''
    })
    .join('')

  const html = `
<!doctype html>
<html>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;margin:0;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0f766e;">Candidate Brief · Ansh Shukla</p>
      <h2 style="margin:0 0 8px;font-size:20px;color:#0f172a;">${escapeHtml(roleFocus)}</h2>
      <p style="margin:0 0 18px;font-size:14px;color:#334155;line-height:1.55;">${escapeHtml(headline)}</p>
      ${readyHtml ? `<div style="margin:0 0 16px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:6px;">Ready day one</div>${readyHtml}</div>` : ''}
      ${rampHtml ? `<div style="margin:0 0 16px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Fast ramp-up</div><ul style="padding-left:18px;margin:4px 0;font-size:13px;">${rampHtml}</ul></div>` : ''}
      ${proofHtml ? `<div style="margin:0 0 18px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Verified highlights</div><ul style="padding-left:18px;margin:4px 0;font-size:13px;">${proofHtml}</ul></div>` : ''}
      <div style="margin:18px 0;">
        <a href="${escapeHtml(resumeUrl)}" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#0f172a;color:#34f5c5;text-decoration:none;font-weight:600;font-size:13px;margin-right:12px;">Download Resume (PDF)</a>
        ${projectLinksHtml}
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748b;">Available for full-time roles (remote or relocation). Reply directly to reach Ansh at ${escapeHtml(ownerEmail)}.</p>
    </div>
  </body>
</html>`.trim()

  const sent = await sendEmailViaProvider({
    provider: channels.emailProvider,
    to: toEmail,
    replyTo: ownerEmail,
    subject: `Ansh Shukla — Role Fit Summary (${roleFocus})`,
    html,
    text: summaryLines,
  })

  if (sent && channels.telegramConfigured) {
    void sendTelegramAlert(`Role brief emailed\nRole: ${roleFocus}\nTo: ${toEmail}`)
  }

  if (!sent) {
    res.status(502).json({
      code: 'DELIVERY_FAILED',
      message: 'Could not send email right now. Please try opening this summary in your mail app.',
      mailtoFallbackUrl,
    })
    return
  }

  res.json({ ok: true, message: `Sent role brief for ${roleFocus} to ${toEmail}.` })
}

async function probeBackend(id: ProjectBackendId, timeoutMs: number): Promise<BackendHealthSnapshot> {
  const target = PROJECT_BACKENDS[id]
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const resp = await fetch(target.url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'manual',
    })
    const latencyMs = Date.now() - started
    const awake = resp.status > 0 && resp.status < 500
    const snap: BackendHealthSnapshot = {
      id,
      name: target.name,
      status: awake ? 'awake' : 'sleeping',
      latencyMs,
      httpStatus: resp.status,
      checkedAt: new Date().toISOString(),
    }
    backendHealthCache.set(id, { data: snap, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS })
    return snap
  } catch {
    const snap: BackendHealthSnapshot = {
      id,
      name: target.name,
      status: 'sleeping',
      latencyMs: null,
      httpStatus: null,
      checkedAt: new Date().toISOString(),
    }
    backendHealthCache.set(id, { data: snap, expiresAt: Date.now() + 10_000 })
    return snap
  } finally {
    clearTimeout(timer)
  }
}

export async function handleProjectsHealth(_req: Request, res: Response): Promise<void> {
  const now = Date.now()
  const ids: ProjectBackendId[] = ['smartkart', 'loretrace']
  const entries = await Promise.all(
    ids.map(async (id) => {
      const cached = backendHealthCache.get(id)
      if (cached && now < cached.expiresAt) return cached.data
      return probeBackend(id, 3_200)
    }),
  )
  const backends: Record<string, BackendHealthSnapshot> = {}
  for (const item of entries) backends[item.id] = item
  res.json({ ok: true, backends })
}

export async function handleProjectWake(req: Request, res: Response): Promise<void> {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' })
    return
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkScopedRateLimit('wake', clientIp, 6, 30)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 30))
    res.status(429).json({ code: 'RATE_LIMITED', message: 'Please wait a moment before pinging again.' })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {}
  const rawId = sanitizeString(body.projectId, 32).toLowerCase()
  if (rawId !== 'smartkart' && rawId !== 'loretrace') {
    res.status(400).json({ code: 'UNKNOWN_PROJECT', message: 'Project backend must be smartkart or loretrace.' })
    return
  }

  const snap = await probeBackend(rawId, 14_000)
  res.json({ ok: true, backend: snap })
}
