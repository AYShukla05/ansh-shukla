import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const PORT = Number(process.env.SMOKE_PORT || 4173)
const BASE_URL = `http://127.0.0.1:${PORT}`

function resolveChromiumExecutable() {
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/ms-playwright')) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = '/ms-playwright'
  }
  const defaultPath = chromium.executablePath()
  if (defaultPath && fs.existsSync(defaultPath)) return defaultPath

  for (const baseDir of ['/ms-playwright', path.join(process.env.HOME || '', '.cache/ms-playwright')]) {
    if (!baseDir || !fs.existsSync(baseDir)) continue
    for (const entry of fs.readdirSync(baseDir)) {
      const candidates = [
        path.join(baseDir, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
        path.join(baseDir, entry, 'chrome-linux64', 'chrome'),
        path.join(baseDir, entry, 'chrome-linux', 'chrome'),
      ]
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) return candidate
      }
    }
  }
  return undefined
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`Timed out waiting for preview server at ${url}`)
}

async function run() {
  const distDir = path.resolve('dist')
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ directory missing. Run "npm run build" before "npm run test:smoke".')
  }

  // Verify Three.js and @google/genai stay out of the initial landing entry chunk.
  const assetsDir = path.join(distDir, 'assets')
  const indexChunks = fs.readdirSync(assetsDir).filter((f) => /^index-.*\.js$/.test(f))
  assert.ok(indexChunks.length > 0, 'Expected a built index-*.js entry chunk in dist/assets')
  for (const chunk of indexChunks) {
    const code = fs.readFileSync(path.join(assetsDir, chunk), 'utf8')
    assert.equal(
      code.includes('WebGLRenderer'),
      false,
      `Initial entry chunk ${chunk} should not bundle Three.js WebGLRenderer`,
    )
    assert.equal(
      code.includes('GoogleGenAI'),
      false,
      `Initial entry chunk ${chunk} should not bundle @google/genai`,
    )
  }
  assert.equal(
    fs.existsSync(path.join(assetsDir, 'aistudio')),
    false,
    'Production dist/assets must not contain uploaded reference attachments (aistudio/)',
  )
  assert.equal(
    fs.readdirSync(assetsDir).some((f) => /^(NightIsland|CoralWayfarer)/.test(f)),
    false,
    'Unused NightIsland/CoralWayfarer chunks should not be emitted into dist/assets',
  )

  const executablePath = resolveChromiumExecutable()

  const server = spawn(
    process.execPath,
    ['server.ts'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT) },
    },
  )

  let browser
  let page
  const pageErrors = []
  const consoleErrors = []
  try {
    await waitForServer(`${BASE_URL}/api/chat/health`)

    // Verify server health, Permissions-Policy microphone header & strict input validation
    const healthRes = await fetch(`${BASE_URL}/api/chat/health`)
    assert.equal(healthRes.status, 200)
    const healthJson = await healthRes.json()
    assert.equal(healthJson.ok, true, '/api/chat/health should return ok: true')
    const permPolicy = healthRes.headers.get('permissions-policy') || ''
    assert.match(permPolicy, /microphone=\(self\)/, 'Permissions-Policy should allow microphone=(self)')

    // Verify dynamic absolute SEO/OG URL hydration and zero temporary preview URLs
    const homeRes = await fetch(`${BASE_URL}/`)
    assert.equal(homeRes.status, 200)
    assert.match(homeRes.headers.get('cache-control') || '', /no-cache/, 'index.html should serve Cache-Control: no-cache')
    const homeHtml = await homeRes.text()
    assert.equal(homeHtml.includes('ais-pre-'), false, 'Production HTML should not contain hardcoded AI Studio preview URLs')
    assert.ok(homeHtml.includes(`${BASE_URL}/og-card.png`), 'Production HTML should inject live origin into og:image')

    // Verify cross-origin browser requests to POST /api/chat are blocked (403)
    const crossOriginRes = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://unauthorized.example',
      },
      body: JSON.stringify({ message: 'hello' }),
    })
    assert.equal(crossOriginRes.status, 403, 'Cross-origin POST /api/chat should return 403')

    const emptyRes = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    })
    assert.equal(emptyRes.status, 400, 'Empty chat message should return 400')

    const badTypeRes = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    })
    assert.equal(badTypeRes.status, 415, 'Non-JSON chat request should return 415')

    const shortJdRes = await fetch(`${BASE_URL}/api/chat/role-fit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobDescription: 'too short' }),
    })
    assert.equal(shortJdRes.status, 400, 'Short JD should return 400')

    const goodJdRes = await fetch(`${BASE_URL}/api/chat/role-fit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobDescription:
          'Senior Full-Stack AI Engineer\nRequirements: Angular, TypeScript, FastAPI, PostgreSQL, pgvector, RAG, Next.js.',
      }),
    })
    assert.equal(goodJdRes.status, 200, 'Valid JD should return 200 from /api/chat/role-fit')
    const goodJdJson = await goodJdRes.json()
    assert.equal(goodJdJson.card?.kind, 'role_fit', 'Role-fit endpoint should return role_fit card')
    assert.ok(goodJdJson.card.readyDayOne.length >= 4, 'Role-fit card should match Angular/TS/FastAPI/Postgres/RAG')
    assert.ok(goodJdJson.card.fastRampUp.length >= 1, 'Role-fit card should include fast ramp-up for Next.js')

    if (!healthJson.configured || !healthJson.available) {
      const unconfRes = await fetch(`${BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Why should we hire Ansh?' }),
      })
      assert.equal(unconfRes.status, 503, 'Unconfigured /api/chat should return 503 with concierge card')
      const unconfJson = await unconfRes.json()
      assert.equal(unconfJson.concierge?.kind, 'concierge', '503 response should carry a concierge card')
    }

    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
    })

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    page = await context.newPage()

    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      // Ignore third-party external telemetry/offline blocks inside headless sandbox
      if (text.includes('ERR_NAME_NOT_RESOLVED') || text.includes('Failed to fetch') || text.includes('ERR_INTERNET_DISCONNECTED')) {
        return
      }
      consoleErrors.push(text)
    })

    // 1. Landing page layout & content checks (#worlds renders immediately in flow with crisp snow-globe PNGs)
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' })
    await page.locator('#about').waitFor({ state: 'visible', timeout: 10000 })
    await page.locator('.worlds-flow-shell.is-ready #worlds').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForFunction(
      () => {
        const imgs = Array.from(document.querySelectorAll('#worlds .world-card-preview-poster'))
        return imgs.length >= 2 && imgs.every((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0)
      },
      null,
      { timeout: 10000 },
    )

    const layoutCheck = await page.evaluate(() => {
      const trio = document.querySelector('.resume-bento-trio')
      const ids = ['about', 'worlds', 'project', 'skills', 'experience', 'education', 'contact']
      const boxes = Object.fromEntries(
        ids.map((id) => {
          const el = document.getElementById(id)
          const r = el?.getBoundingClientRect()
          const layoutLeft = el instanceof HTMLElement ? el.getBoundingClientRect().left : 0
          let offsetLeft = 0
          let node = el instanceof HTMLElement ? el : null
          while (node) {
            offsetLeft += node.offsetLeft
            node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
          }
          return [id, r ? { left: Math.round(layoutLeft), offsetLeft: Math.round(offsetLeft), width: Math.round(r.width), top: Math.round(r.top) } : null]
        }),
      )
      const jumpLinks = Array.from(document.querySelectorAll('#project a, #project button')).filter((el) =>
        /3d|bonbon|aurora/i.test(el.textContent || ''),
      ).length
      const worldCards = Array.from(document.querySelectorAll('button[data-world]')).map((el) => ({
        id: el.getAttribute('data-world'),
        mode: el.getAttribute('data-webgl-mode'),
        ready: el.getAttribute('data-diorama-ready'),
      }))
      const resumeLinks = Array.from(
        document.querySelectorAll('a[href="/Ansh-Shukla-Resume.pdf"]'),
      ).length
      const coreChips = document.querySelectorAll('#skills .tag-chip--core').length
      const hasReactSkill = Array.from(document.querySelectorAll('#skills .tag-chip')).some(
        (el) => el.textContent?.trim() === 'React',
      )
      const aboutHighlights = document.querySelectorAll('#about .about-highlights li').length
      const projectToggles = document.querySelectorAll('#project .project-highlights-toggle').length
      const projectEntries = document.querySelectorAll('#project .project-entry').length
      const contactTelLinks = document.querySelectorAll('#contact a[href^="tel:"]').length
      const contactRowMailto = document.querySelectorAll('#contact .contact-link-row a[href^="mailto:"]').length
      const fallbackCount = document.querySelectorAll('#worlds .world-card-preview-fallback').length
      const worldMetaCount = document.querySelectorAll('#worlds .world-card-meta').length
      return {
        hasTrio: Boolean(trio),
        boxes,
        jumpLinks,
        worldCards,
        resumeLinks,
        coreChips,
        hasReactSkill,
        aboutHighlights,
        projectToggles,
        projectEntries,
        contactTelLinks,
        contactRowMailto,
        fallbackCount,
        worldMetaCount,
      }
    })

    assert.equal(layoutCheck.hasTrio, false, 'Mismatched .resume-bento-trio wrapper should be removed')
    assert.equal(layoutCheck.jumpLinks, 0, 'Project cards should not include jump-to-3D links')
    assert.ok(
      layoutCheck.worldCards.some((w) => w.id === 'choco-island' && w.ready === 'true'),
      'WorldHub should list Bonbon Isle with diorama ready',
    )
    assert.ok(
      layoutCheck.worldCards.some((w) => w.id === 'ice-island' && w.ready === 'true'),
      'WorldHub should list Aurora Isle with diorama ready',
    )
    assert.ok(
      layoutCheck.worldCards.filter((w) => w.mode === 'live').length <= 3,
      'Live WebGL highlighted worlds must be capped at 3',
    )
    assert.ok(layoutCheck.resumeLinks >= 2, 'Hero and Contact should expose clean Resume PDF links')
    assert.ok(layoutCheck.coreChips > 0, 'Skills section should highlight primary daily stack')
    assert.ok(layoutCheck.hasReactSkill, 'Skills section should list React')
    assert.ok(layoutCheck.aboutHighlights >= 3, 'About section should render scannable highlights')
    assert.ok(layoutCheck.projectEntries >= 2, 'Projects section should showcase standalone flagship projects')
    assert.ok(layoutCheck.projectToggles >= 3, 'All 3 project cards should offer expandable architectural details')
    assert.equal(layoutCheck.contactTelLinks, 0, 'Contact section should not expose a raw public phone link')
    assert.equal(layoutCheck.contactRowMailto, 0, 'Contact button row should not duplicate the Copy Email button')
    assert.equal(layoutCheck.fallbackCount, 0, 'World cards should render crisp PNG snow-globes with zero fallback squares')
    assert.ok(layoutCheck.worldMetaCount >= 2, 'World cards should display quiet inline highlight metadata')
    assert.ok(
      layoutCheck.boxes.worlds.top < layoutCheck.boxes.project.top &&
        layoutCheck.boxes.project.top < layoutCheck.boxes.skills.top,
      'Section order should be Worlds -> Projects -> Skills',
    )
    for (const id of ['about', 'worlds', 'project', 'skills', 'experience', 'education', 'contact']) {
      assert.ok(layoutCheck.boxes[id], `Section #${id} must render`)
      assert.ok(layoutCheck.boxes[id].width > 700, `Section #${id} should use balanced full width on desktop`)
      assert.equal(
        layoutCheck.boxes[id].offsetLeft,
        layoutCheck.boxes.about.offsetLeft,
        `Section #${id} left edge should align with #about`,
      )
    }

    // Verify Project highlight toggle + Copy Email interaction
    await page.evaluate(() => document.getElementById('project')?.scrollIntoView({ behavior: 'instant', block: 'center' }))
    const firstToggle = page.locator('#project .project-highlights-toggle').first()
    await firstToggle.waitFor({ state: 'visible', timeout: 10000 })
    const toggleBefore = (await firstToggle.textContent())?.trim()
    await firstToggle.click()
    const toggleAfter = (await firstToggle.textContent())?.trim()
    assert.notEqual(toggleAfter, toggleBefore, 'Project highlights toggle should expand details')

    await page.evaluate(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'instant', block: 'center' }))
    const copyEmailBtn = page.locator('#contact .contact-copy-button')
    await copyEmailBtn.waitFor({ state: 'visible', timeout: 10000 })
    await copyEmailBtn.click({ force: true })
    await page.locator('#contact .contact-copy-button.is-copied').waitFor({ state: 'visible', timeout: 10000 })
    const fitCta = page.locator('#contact .contact-fit-cta')
    await fitCta.waitFor({ state: 'visible', timeout: 5000 })
    await fitCta.click()
    await page.locator('.pip-jd-panel').waitFor({ state: 'visible', timeout: 5000 })
    await page.keyboard.press('Escape') // close JD panel
    await page.keyboard.press('Escape') // close drawer
    await page.locator('.pip-drawer').waitFor({ state: 'hidden', timeout: 5000 })

    // Verify Ansh.ai opens with 4 starters, zero leftover "Pip" copy, runs Paste-a-JD fit check, and closes on Escape
    const pipTrigger = page.locator('.pip-trigger')
    await pipTrigger.waitFor({ state: 'visible', timeout: 10000 })
    const triggerLabel = (await pipTrigger.getAttribute('aria-label')) || ''
    assert.match(triggerLabel, /Ansh\.ai/, 'Trigger aria-label should be branded Ansh.ai')
    await pipTrigger.click()
    await page.locator('.pip-drawer').waitFor({ state: 'visible', timeout: 5000 })
    const drawerTitle = (await page.locator('#pip-drawer-title').textContent())?.trim()
    assert.equal(drawerTitle, 'Ansh.ai', 'Drawer title should be Ansh.ai')
    const drawerText = (await page.locator('.pip-drawer').textContent()) || ''
    assert.equal(/\bPip\b/.test(drawerText), false, 'Drawer should contain zero leftover Pip branding')
    const starterCount = await page.locator('.pip-starter').count()
    assert.equal(starterCount, 4, 'Ansh.ai drawer should render 4 context-aware starter prompts')

    // Give the initial /api/chat/health warm-up a brief moment before pasting a JD
    await page.waitForTimeout(250)
    await page.locator('.pip-starter', { hasText: 'Paste a job description' }).click()
    await page.locator('.pip-jd-panel').waitFor({ state: 'visible', timeout: 3000 })
    await page.locator('#ansh-jd-input').fill(
      'Full-Stack & AI Engineer\nMust have Angular, TypeScript, FastAPI, PostgreSQL, RAG, and Docker.',
    )
    await page.locator('.pip-jd-panel button[type="submit"]').click()
    await page.locator('.pip-card--fit').waitFor({ state: 'visible', timeout: 10000 })
    const fitCardText = (await page.locator('.pip-card--fit').textContent()) || ''
    assert.match(fitCardText, /Why Ansh Fits/, 'Fit card should render positive Why Ansh Fits heading')

    await page.keyboard.press('Escape')
    await page.locator('.pip-drawer').waitFor({ state: 'hidden', timeout: 5000 })

    async function clickAtCenter(locator) {
      await locator.waitFor({ state: 'visible', timeout: 90000 })
      const box = await locator.boundingBox()
      assert.ok(box && box.width > 8 && box.height > 8, 'Target button must have non-zero rendered bounds')
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }

    // 2. Scroll to #worlds, wait for at least one live 3D globe & verify spin toggle, then enter Bonbon Isle
    await page.evaluate(() => document.getElementById('worlds')?.scrollIntoView({ behavior: 'instant', block: 'center' }))
    const chocoCard = page.locator('button[data-world="choco-island"]')
    await chocoCard.waitFor({ state: 'visible', timeout: 10000 })

    await page.locator('button[data-live-3d="true"]').first().waitFor({ state: 'visible', timeout: 120000 })
    const reelToggleBtn = page.locator('#worlds .world-reel-toggle')
    await clickAtCenter(reelToggleBtn)
    assert.match((await reelToggleBtn.textContent()) || '', /Resume spin/i)
    await clickAtCenter(reelToggleBtn)
    assert.match((await reelToggleBtn.textContent()) || '', /Pause spin/i)

    await clickAtCenter(chocoCard)
    await page.waitForURL('**/worlds/choco-island', { waitUntil: 'commit', timeout: 60000 })
    await page.waitForFunction(
      () => document.querySelector('.loading-screen')?.classList.contains('loading-screen-hidden'),
      null,
      { polling: 500, timeout: 150000 },
    )
    await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 15000 })

    // Guided Tour TopBar start & stop
    await clickAtCenter(page.locator('.choco-topbar-btn', { hasText: 'Guided Tour' }))
    const chocoTourBanner = page.locator('.choco-tour-banner')
    await chocoTourBanner.waitFor({ state: 'visible', timeout: 20000 })
    await clickAtCenter(chocoTourBanner.locator('button', { hasText: 'Stop Tour' }))
    await chocoTourBanner.waitFor({ state: 'hidden', timeout: 20000 })

    // Map TopBar expand & Escape close
    await clickAtCenter(page.locator('.choco-topbar-btn', { hasText: 'Map' }))
    await page.locator('.minimap--choco.is-expanded').waitFor({ state: 'visible', timeout: 15000 })
    await page.keyboard.press('Escape')
    await page.locator('.minimap--choco.is-expanded').waitFor({ state: 'hidden', timeout: 15000 })

    // AudioControl reactivity check
    const audioBtn = page.locator('.audio-control')
    await audioBtn.waitFor({ state: 'visible', timeout: 15000 })
    const audioPressedBefore = await audioBtn.getAttribute('aria-pressed')
    await clickAtCenter(audioBtn)
    const audioPressedAfter = await audioBtn.getAttribute('aria-pressed')
    assert.notEqual(audioPressedAfter, audioPressedBefore, 'AudioControl button should toggle mute state')

    const chocoQualityBtn = page.locator('.choco-topbar-btn', { hasText: /Quality:/ })
    await chocoQualityBtn.waitFor({ state: 'visible', timeout: 15000 })
    const initialQualityText = (await chocoQualityBtn.textContent())?.trim()
    await clickAtCenter(chocoQualityBtn)
    const toggledQualityText = (await chocoQualityBtn.textContent())?.trim()
    assert.notEqual(toggledQualityText, initialQualityText, 'Bonbon Isle Quality button should toggle High/Eco')
    const storedQuality = await page.evaluate(() => window.localStorage.getItem('portfolio_graphics_quality_v1'))
    assert.ok(storedQuality === 'high' || storedQuality === 'eco', 'Graphics quality should persist in localStorage')
    if (storedQuality === 'high') {
      await clickAtCenter(chocoQualityBtn)
    }

    // Open Bonbon Isle Spawn World Portal via TopBar Worlds button and travel directly to Aurora Isle
    await clickAtCenter(page.locator('.choco-topbar-btn', { hasText: 'Worlds' }))
    const chocoPortal = page.locator('section[aria-label="Arrival Station World Portal"]')
    await chocoPortal.waitFor({ state: 'visible', timeout: 15000 })
    await clickAtCenter(chocoPortal.locator('button', { hasText: 'Aurora Isle' }))

    // 3. Verify Aurora Isle loaded straight from portal, test Tour, Map, Worlds & Quality
    await page.waitForURL('**/worlds/ice-island', { waitUntil: 'commit', timeout: 30000 })
    await page.waitForFunction(
      () => document.querySelector('.loading-screen')?.classList.contains('loading-screen-hidden'),
      null,
      { polling: 500, timeout: 150000 },
    )
    await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 15000 })

    // Guided Tour TopBar start & stop
    await clickAtCenter(page.locator('.ice-topbar-btn', { hasText: 'Guided Tour' }))
    const iceTourBanner = page.locator('.ice-tour-banner')
    await iceTourBanner.waitFor({ state: 'visible', timeout: 20000 })
    await clickAtCenter(iceTourBanner.locator('button', { hasText: 'Stop Tour' }))
    await iceTourBanner.waitFor({ state: 'hidden', timeout: 20000 })

    // Map TopBar expand & Escape close
    await clickAtCenter(page.locator('.ice-topbar-btn', { hasText: 'Map' }))
    await page.locator('.minimap--ice.is-expanded').waitFor({ state: 'visible', timeout: 15000 })
    await page.keyboard.press('Escape')
    await page.locator('.minimap--ice.is-expanded').waitFor({ state: 'hidden', timeout: 15000 })

    const iceQualityBtn = page.locator('.ice-topbar-btn', { hasText: /Quality:/ })
    await iceQualityBtn.waitFor({ state: 'visible', timeout: 15000 })
    const iceBefore = (await iceQualityBtn.textContent())?.trim()
    await clickAtCenter(iceQualityBtn)
    const iceAfter = (await iceQualityBtn.textContent())?.trim()
    assert.notEqual(iceAfter, iceBefore, 'Aurora Isle Quality button should toggle High/Eco')
    if (await iceQualityBtn.textContent().then((t) => /High/i.test(t || ''))) {
      await clickAtCenter(iceQualityBtn)
    }

    // Open Aurora Isle World Compass portal via TopBar Worlds button
    await clickAtCenter(page.locator('.ice-topbar-btn', { hasText: 'Worlds' }))
    const icePortal = page.locator('section[aria-label="World Compass Gateway"]')
    await icePortal.waitFor({ state: 'visible', timeout: 15000 })
    await icePortal.locator('button', { hasText: 'Bonbon Isle' }).waitFor({ state: 'visible' })
    await page.keyboard.press('Escape')
    await icePortal.waitFor({ state: 'hidden', timeout: 15000 })

    // 4. Verify Aurora Isle deep link (?project=SmartKart)
    await page.goto(`${BASE_URL}/worlds/ice-island?project=SmartKart`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForFunction(
      () => document.querySelector('.loading-screen')?.classList.contains('loading-screen-hidden'),
      null,
      { polling: 500, timeout: 150000 },
    )
    await page.locator('.ice-discovery-lens').waitFor({ state: 'visible', timeout: 30000 })
    await page.locator('.ice-project-metrics').waitFor({ state: 'visible', timeout: 30000 })
    await page.locator('.ice-project-arch').waitFor({ state: 'visible', timeout: 30000 })

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join(' | ')}`)
    assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join(' | ')}`)

    console.log('Smoke suite passed: landing 3D reel, TopBar Tour/Map/Worlds/Audio, quality toggle, and deep links OK.')
  } catch (err) {
    console.error('Captured pageErrors:', pageErrors)
    console.error('Captured consoleErrors:', consoleErrors)
    if (page) {
      const diag = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.choco-topbar-btn, .ice-topbar-btn')).map((b) => {
          const r = b.getBoundingClientRect()
          const cs = getComputedStyle(b)
          return { text: b.textContent?.trim(), w: r.width, h: r.height, vis: cs.visibility, disp: cs.display, op: cs.opacity }
        })
        return {
          url: window.location.href,
          loadingClass: document.querySelector('.loading-screen')?.className ?? null,
          hasCanvas: Boolean(document.querySelector('canvas')),
          tourBannerCount: document.querySelectorAll('.choco-tour-banner, .ice-tour-banner').length,
          topbarBtns: btns,
        }
      }).catch(() => null)
      console.error('DOM diagnostics:', JSON.stringify(diag))
    }
    throw err
  } finally {
    if (browser) await browser.close().catch(() => {})
    server.kill('SIGTERM')
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
