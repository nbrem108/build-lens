import { describe, expect, it } from 'vitest'
import { buildLensPrompt, getFeaturedLensIds } from './lens'

describe('buildLensPrompt', () => {
  it('assembles a reusable prompt from project context and selected lenses', () => {
    const prompt = buildLensPrompt({
      project: 'Tiny Internet',
      surface: 'offline learning library',
      concern: 'parents need safe print-first activities without open web access',
      desiredOutcome: 'define the smallest product-ready slice',
      lensIds: ['offline-first-kids-learning', 'final-feature-polish-pass'],
    })

    expect(prompt).toContain('Project: Tiny Internet')
    expect(prompt).toContain('Surface or flow: offline learning library')
    expect(prompt).toContain('Lens 1: Offline-first kids learning')
    expect(prompt).toContain('Lens 2: Final feature polish pass')
    expect(prompt).toContain('Verification plan')
  })
})

describe('getFeaturedLensIds', () => {
  it('returns a curated first-wall set with no duplicate ids', () => {
    const ids = getFeaturedLensIds()
    expect(ids.length).toBeGreaterThanOrEqual(8)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
