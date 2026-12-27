interface PagesEnv {
  PUBLIC_SITE_URL?: string
}

interface PagesMiddlewareContext {
  request: Request
  env: PagesEnv
  next: () => Promise<Response>
}

function normalizeHttpOrigin(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== "http:" && u.protocol !== "https:") return null
    return u.origin
  } catch {
    return null
  }
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("\"", "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

/**
 * Injects absolute canonical, og:url, og:image, twitter:image, and JSON-LD Person.url
 * when HTML is served on Cloudflare Pages (mirrors Express server.ts).
 */
export async function onRequest(context: PagesMiddlewareContext): Promise<Response> {
  const method = context.request.method.toUpperCase()
  const response = await context.next()

  if (method !== "GET" && method !== "HEAD") return response
  const contentType = response.headers.get("content-type") || ""
  if (!contentType.toLowerCase().includes("text/html")) return response

  const origin =
    normalizeHttpOrigin(context.env?.PUBLIC_SITE_URL) ??
    normalizeHttpOrigin(context.request.url)
  if (!origin) return response

  const html = await response.text()
  if (!html.includes("__PUBLIC_SITE_URL__") && html.includes("property=\"og:image\"")) {
    return new Response(html, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  }

  const safeOrigin = escapeHtmlAttr(origin)
  const safeJsonOrigin = JSON.stringify(`${origin}/`)
  let updated = html.replace("\"__PUBLIC_SITE_URL__\"", safeJsonOrigin)

  if (!updated.includes("property=\"og:image\"")) {
    const injectedTags = [
      `    <link rel="canonical" href="${safeOrigin}/" />`,
      `    <meta property="og:url" content="${safeOrigin}/" />`,
      `    <meta property="og:image" content="${safeOrigin}/og-card.png" />`,
      `    <meta name="twitter:image" content="${safeOrigin}/og-card.png" />`,
    ].join("\n")
    updated = updated.replace("</head>", `${injectedTags}\n  </head>`)
  }

  const headers = new Headers(response.headers)
  headers.delete("content-length")
  return new Response(updated, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
