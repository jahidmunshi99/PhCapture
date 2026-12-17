// Diagnostic report helpers (09-SECURITY-AND-PRIVACY.md §5). The report is
// made only when the user asks, shown before it is saved or copied, and never
// contains pictures, sound, video, the user name or personal folder paths.

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Replaces the home folder and the user name wherever they appear.
export function redact(text, { home, userName } = {}) {
  let out = String(text ?? '')
  if (home && home.length > 1) {
    const forward = home.replace(/\\/g, '/')
    for (const variant of new Set([home, forward])) out = out.replace(new RegExp(escape(variant), 'gi'), '~')
  }
  if (userName && userName.length > 1) out = out.replace(new RegExp(`\\b${escape(userName)}\\b`, 'gi'), '<user>')
  return out
}

// A small ring buffer of recent warnings and errors from the main process.
export function createLogBuffer(limit = 50) {
  const lines = []
  return {
    add(level, parts) {
      const text = parts.map((p) => (p instanceof Error ? p.message : typeof p === 'string' ? p : safeJson(p))).join(' ')
      lines.push(`${new Date().toISOString()} ${level} ${text.slice(0, 500)}`)
      if (lines.length > limit) lines.shift()
    },
    lines: () => [...lines]
  }
}

function safeJson(value) {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

// Plain-text report from a facts object: { section: { key: value } } plus log lines.
export function formatReport(facts, logLines = []) {
  const out = ['PhCapture diagnostic report', '===========================', '']
  for (const [section, values] of Object.entries(facts)) {
    out.push(`[${section}]`)
    for (const [key, value] of Object.entries(values)) out.push(`${key}: ${value === null || value === undefined ? '-' : value}`)
    out.push('')
  }
  out.push('[Recent warnings and errors]')
  out.push(...(logLines.length ? logLines : ['none']))
  out.push('')
  out.push('This report has no screenshots, audio or video. Your user name and home folder are replaced with <user> and ~.')
  return out.join('\n')
}
