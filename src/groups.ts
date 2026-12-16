const EMPTY_LENGTH = 0

interface GroupDescriptor {
  id: string
  title: string
  guideline: string
}

const OTHER_GROUP: GroupDescriptor = {
  id: 'other',
  title: 'Other capabilities',
  guideline: 'Use when no other group describes the capability you need.',
}
const GROUP_DESCRIPTORS: readonly GroupDescriptor[] = [
  {
    id: 'fs',
    title: 'File system',
    guideline: 'Use for inspecting, searching, and editing workspace files.',
  },
  {
    id: 'shell',
    title: 'Shell',
    guideline: 'Use for operating-system commands and processes.',
  },
  {
    id: 'web-access',
    title: 'Web access',
    guideline: 'Use for retrieving or searching external web content.',
  },
  {
    id: 'ask',
    title: 'Ask',
    guideline: 'Use when a user decision or missing choice must be requested.',
  },
  {
    id: 'plan',
    title: 'Planning',
    guideline: 'Use for tracking goals, plans, and actionable work items.',
  },
  {
    id: 'swarm',
    title: 'Delegation',
    guideline: 'Use for delegating bounded work or coordinating workflows.',
  },
  {
    id: 'skill',
    title: 'Skills',
    guideline: 'Use to discover or load reusable task guidance.',
  },
  {
    id: 'document',
    title: 'Documents',
    guideline: 'Use for creating or editing structured documents.',
  },
  {
    id: 'delivery',
    title: 'Delivery',
    guideline: 'Use for presenting completed artifacts or results.',
  },
  OTHER_GROUP,
]

function normalizeToolName(name: string): string {
  return name
    .replaceAll(/(?<before>[a-z0-9])(?<after>[A-Z])/gu, '$<before>_$<after>')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '_')
    .replaceAll(/^_+|_+$/gu, '')
}

function hasTokenPrefix(name: string, ...prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => name === prefix || name.startsWith(`${prefix}_`),
  )
}

/** Classify a registered tool definition without listing it in the directory. */
function groupIdForTool(name: string): string {
  const lower = name.toLowerCase()
  if (lower.startsWith('mcp__')) {
    const [server = ''] = lower.slice('mcp__'.length).split('__')
    const normalizedServer = server.trim()
    if (normalizedServer.length === EMPTY_LENGTH) {
      return OTHER_GROUP.id
    }
    return `mcp:${normalizedServer}`
  }
  if (lower.startsWith('mcp:') || lower.startsWith('mcp/')) {
    const [server = ''] = lower.slice('mcp:'.length).split(/[:/]/u)
    const normalizedServer = server.trim()
    if (normalizedServer.length === EMPTY_LENGTH) {
      return OTHER_GROUP.id
    }
    return `mcp:${normalizedServer}`
  }
  if (lower.startsWith('mcp_')) {
    const [server = ''] = lower.slice('mcp_'.length).split(/[:/]|__/u)
    const normalizedServer = server.replace(/^_+/u, '').trim()
    if (normalizedServer.length === EMPTY_LENGTH) {
      return OTHER_GROUP.id
    }
    return `mcp:${normalizedServer}`
  }
  const normalized = normalizeToolName(name).replace(/^tool_/u, '')
  if (hasTokenPrefix(normalized, 'fs', 'file', 'files', 'filesystem')) {
    return 'fs'
  }
  if (hasTokenPrefix(normalized, 'bash', 'pwsh', 'shell', 'terminal')) {
    return 'shell'
  }
  if (
    hasTokenPrefix(
      normalized,
      'web',
      'browser',
      'http',
      'fetch_url',
      'search_web',
    )
  ) {
    return 'web-access'
  }
  if (hasTokenPrefix(normalized, 'ask', 'ask_user', 'question')) {
    return 'ask'
  }
  if (
    hasTokenPrefix(
      normalized,
      'plan',
      'plan_mode',
      'goal',
      'todo',
      'command_goal',
    )
  ) {
    return 'plan'
  }
  if (hasTokenPrefix(normalized, 'subagent', 'workflow', 'swarm', 'delegate')) {
    return 'swarm'
  }
  if (hasTokenPrefix(normalized, 'skill')) {
    return 'skill'
  }
  if (hasTokenPrefix(normalized, 'document', 'doc', 'office')) {
    return 'document'
  }
  if (hasTokenPrefix(normalized, 'present', 'delivery', 'artifact')) {
    return 'delivery'
  }
  return 'other'
}

function descriptorForGroup(id: string): GroupDescriptor {
  const existing = GROUP_DESCRIPTORS.find((descriptor) => descriptor.id === id)
  if (existing !== undefined) {
    return existing
  }
  if (id.startsWith('mcp:')) {
    const server = id.slice('mcp:'.length)
    return {
      id,
      title: `MCP server ${server}`,
      guideline:
        'Use for this server’s contributed capabilities; confirm exact parameters in the declarations below.',
    }
  }
  return OTHER_GROUP
}

export { descriptorForGroup, groupIdForTool }
