import fs from 'node:fs'
import path from 'node:path'

const REPOS = [
  'AYShukla05/ansh-shukla',
  'AYShukla05/smartkart-frontend',
  'AYShukla05/smartkart-backend',
  'AYShukla05/loretrace-frontend',
  'AYShukla05/loretrace-backend',
]

const OUTPUT_PATH = path.resolve(process.cwd(), 'src/content/generated-repo-stats.json')

async function fetchRepo(slug) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ansh-shukla-portfolio-sync',
  }
  const token = process.env.GITHUB_TOKEN?.trim()
  if (token) headers.Authorization = `Bearer ${token}`

  const resp = await fetch(`https://api.github.com/repos/${slug}`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  })
  if (!resp.ok) {
    throw new Error(`GitHub API ${resp.status} for ${slug}`)
  }
  const data = await resp.json()
  return {
    stars: typeof data.stargazers_count === 'number' ? data.stargazers_count : 0,
    language: typeof data.language === 'string' ? data.language : null,
    pushedAt: typeof data.pushed_at === 'string' ? data.pushed_at : null,
    openIssues: typeof data.open_issues_count === 'number' ? data.open_issues_count : 0,
    url: typeof data.html_url === 'string' ? data.html_url : `https://github.com/${slug}`,
  }
}

async function main() {
  const repos = {}
  let fetchedCount = 0

  for (const slug of REPOS) {
    try {
      repos[slug] = await fetchRepo(slug)
      fetchedCount++
      console.log(`SYNC  ${slug}: ${repos[slug].stars}★, last push ${repos[slug].pushedAt ?? 'n/a'}`)
    } catch (err) {
      console.warn(`SKIP  ${slug}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  if (fetchedCount === 0) {
    console.warn('No repositories synced; keeping existing stats file untouched.')
    return
  }

  const nextPayload = {
    updatedAt: new Date().toISOString(),
    repos,
  }
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true })
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(nextPayload, null, 2)}\n`, 'utf8')
  console.log(`Wrote ${fetchedCount}/${REPOS.length} repo snapshots to ${OUTPUT_PATH}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
