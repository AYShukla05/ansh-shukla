import fs from 'node:fs'
import path from 'node:path'
import type { Request, Response } from 'express'
import { projects } from '../src/content/projects.ts'
import { sections, siteMeta } from '../src/content/sections.ts'
import { evaluateJobDescription } from './knowledge.ts'
import { checkScopedRateLimit } from './sessions.ts'

const PROTOCOL_VERSION = '2025-03-26'
const SERVER_INFO = {
  name: 'ansh-shukla-portfolio-mcp',
  version: '1.0.0',
}

interface RepoStatsFile {
  updatedAt?: string
  repos?: Record<string, { stars?: number; pushedAt?: string; language?: string; openIssues?: number }>
}

function readRepoStats(): RepoStatsFile | null {
  try {
    const filePath = path.resolve(process.cwd(), 'src/content/generated-repo-stats.json')
    if (!fs.existsSync(filePath)) return null
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RepoStatsFile
  } catch {
    return null
  }
}

const MCP_TOOLS = [
  {
    name: 'get_profile',
    description:
      'Returns Ansh Shukla’s verified headline, availability, summary stats, contact email, resume PDF path, and public links.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'search_projects',
    description:
      'Searches Ansh Shukla’s shipped projects (SmartKart, LoreTrace, Interactive Portfolio Worlds) by keyword or stack tag.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional keyword such as Angular, FastAPI, Django, RAG, or pgvector.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'check_role_fit',
    description:
      'Evaluates a job description or required skill list against Ansh Shukla’s verified resume and project evidence.',
    inputSchema: {
      type: 'object',
      properties: {
        job_description: { type: 'string', description: 'Job description or list of required skills (15–6000 chars).' },
      },
      required: ['job_description'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_experience',
    description: 'Returns Ansh Shukla’s work experience timeline, education, and key achievements.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
] as const

function executeMcpTool(name: string, args: Record<string, unknown>): { isError?: boolean; content: Array<{ type: 'text'; text: string }> } {
  if (name === 'get_profile') {
    const about = sections.find((s) => s.id === 'about')
    const skills = sections.find((s) => s.id === 'skills')
    const repoStats = readRepoStats()
    const payload = {
      name: siteMeta.name,
      headline: siteMeta.roleEyebrow,
      tagline: siteMeta.tagline,
      availability: siteMeta.availabilityTitle,
      email: siteMeta.email,
      resumeUrl: siteMeta.resumePath,
      stats: about?.stats ?? [],
      highlights: about?.highlights ?? [],
      skillGroups: (skills?.tagGroups ?? []).map((g) => ({ label: g.label, core: g.coreTags ?? [], all: g.tags })),
      links: about?.links ?? [],
      repoSyncUpdatedAt: repoStats?.updatedAt ?? null,
    }
    return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] }
  }

  if (name === 'search_projects') {
    const q = typeof args.query === 'string' ? args.query.trim().toLowerCase().slice(0, 80) : ''
    const repoStats = readRepoStats()
    const matched = q
      ? projects.filter((p) => {
          const hay = [p.title, p.description, ...p.tags, ...(p.highlights ?? [])].join(' ').toLowerCase()
          return hay.includes(q)
        })
      : projects
    const payload = matched.map((p) => ({
      title: p.title,
      description: p.description,
      metrics: p.metrics ?? [],
      architecture: p.architecture ?? [],
      tags: p.tags,
      highlights: p.highlights ?? [],
      links: p.links,
    }))
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ query: q || null, count: payload.length, projects: payload, repoStats: repoStats?.repos ?? null }, null, 2),
        },
      ],
    }
  }

  if (name === 'check_role_fit') {
    const jd = typeof args.job_description === 'string' ? args.job_description.trim().slice(0, 6000) : ''
    if (jd.length < 15) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Please provide job_description with at least 15 characters.' }],
      }
    }
    const evaluation = evaluateJobDescription(jd)
    return { content: [{ type: 'text', text: JSON.stringify(evaluation, null, 2) }] }
  }

  if (name === 'get_experience') {
    const exp = sections.find((s) => s.id === 'experience')
    const edu = sections.find((s) => s.id === 'education')
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              experience: exp?.timeline ?? [],
              education: edu?.timeline ?? [],
              stats: edu?.stats ?? [],
            },
            null,
            2,
          ),
        },
      ],
    }
  }

  return {
    isError: true,
    content: [{ type: 'text', text: `Unknown tool: ${name}` }],
  }
}

export function handleMcpDiscovery(_req: Request, res: Response): void {
  res.json({
    ok: true,
    protocol: 'Model Context Protocol (Streamable HTTP JSON-RPC 2.0)',
    protocolVersion: PROTOCOL_VERSION,
    serverInfo: SERVER_INFO,
    endpoint: '/mcp',
    readOnly: true,
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    exampleCurl: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    },
  })
}

export function handleMcpRpc(req: Request, res: Response): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkScopedRateLimit('mcp', clientIp, 30, 300)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 30))
    res.status(429).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32000, message: 'Rate limit exceeded. Please retry shortly.' },
    })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : null
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    res.status(400).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
    })
    return
  }

  const id = (body.id as string | number | null | undefined) ?? null
  const method = body.method

  if (method === 'notifications/initialized') {
    res.status(204).end()
    return
  }
  if (method === 'ping') {
    res.json({ jsonrpc: '2.0', id, result: {} })
    return
  }
  if (method === 'initialize') {
    res.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    })
    return
  }
  if (method === 'tools/list') {
    res.json({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } })
    return
  }
  if (method === 'tools/call') {
    const params =
      typeof body.params === 'object' && body.params !== null ? (body.params as Record<string, unknown>) : {}
    const toolName = typeof params.name === 'string' ? params.name : ''
    const toolArgs =
      typeof params.arguments === 'object' && params.arguments !== null && !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {}
    if (!MCP_TOOLS.some((t) => t.name === toolName)) {
      res.status(404).json({
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown MCP tool: ${toolName}` },
      })
      return
    }
    res.json({ jsonrpc: '2.0', id, result: executeMcpTool(toolName, toolArgs) })
    return
  }

  res.status(404).json({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  })
}
