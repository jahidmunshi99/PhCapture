import { describe, expect, it } from 'vitest'
import { applyTheme, resolveTheme } from './theme.js'

describe('resolveTheme', () => {
  it('uses an explicit choice', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('follows the system for "system"', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
})

describe('applyTheme', () => {
  it('sets data-theme on the root element', () => {
    const root = document.createElement('html')
    applyTheme('light', root)
    expect(root.dataset.theme).toBe('light')
  })
})
