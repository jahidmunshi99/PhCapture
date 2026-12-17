import { describe, expect, it } from 'vitest'
import { createLogBuffer, formatReport, redact } from './diagnostics.js'

describe('diagnostic report', () => {
  it('hides the home folder and the user name', () => {
    const text = 'Saved to /Users/jamie/Movies/PhCapture and C:\\Users\\jamie\\Videos; JAMIE logged in; jamieson stays'
    expect(redact(text, { home: '/Users/jamie', userName: 'jamie' })).toBe('Saved to ~/Movies/PhCapture and C:\\Users\\<user>\\Videos; <user> logged in; jamieson stays')
    expect(redact('C:\\Users\\jamie\\Videos and C:/Users/jamie/x', { home: 'C:\\Users\\jamie', userName: 'jamie' })).toBe('~\\Videos and ~/x')
    expect(redact('nothing', {})).toBe('nothing')
  })

  it('keeps only the latest log lines', () => {
    const log = createLogBuffer(2)
    log.add('WARN', ['one'])
    log.add('ERROR', [new Error('two')])
    log.add('WARN', ['three', { code: 3 }])
    const lines = log.lines()
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/ERROR two$/)
    expect(lines[1]).toMatch(/WARN three \{"code":3\}$/)
  })

  it('formats sections and says what is left out', () => {
    const text = formatReport({ App: { version: '0.5.0', packaged: false, missing: null } }, [])
    expect(text).toContain('[App]\nversion: 0.5.0\npackaged: false\nmissing: -')
    expect(text).toContain('[Recent warnings and errors]\nnone')
    expect(text).toMatch(/no screenshots, audio or video/)
  })
})
