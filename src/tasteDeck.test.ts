import { describe, expect, it } from 'vitest'
import {
  buildDeckReviewMode,
  critiqueMicroscene,
  getMicrosceneById,
  tasteDeckCards,
} from './tasteDeck'

describe('taste deck', () => {
  it('builds a review mode from selected taste cards', () => {
    const mode = buildDeckReviewMode([
      'honest-empty-states',
      'state-ownership',
      'proof-contract',
    ])

    expect(mode.title).toBe('Honest Empty States + State Ownership + Proof Contract')
    expect(mode.catches).toContain('fake metrics or invented runtime data')
    expect(mode.checklist.length).toBeGreaterThanOrEqual(6)
    expect(mode.prompt).toContain('Review this product surface')
    expect(mode.prompt).toContain('evidence-backed implementation readiness')
  })

  it('connects every card to a visual critique concern', () => {
    expect(tasteDeckCards.length).toBeGreaterThanOrEqual(6)

    for (const card of tasteDeckCards) {
      expect(card.catches.length).toBeGreaterThan(0)
      expect(card.visualCue).toMatch(/→/)
      expect(card.microcopy.length).toBeGreaterThan(20)
    }
  })
})

describe('critique microscene', () => {
  it('scores the empty dashboard scene against selected cards', () => {
    const scene = getMicrosceneById('fake-dashboard-empty-state')
    const critique = critiqueMicroscene('fake-dashboard-empty-state', [
      'honest-empty-states',
      'proof-contract',
    ])

    expect(scene?.badScene.flags).toContain('Fake revenue metric')
    expect(critique.findings).toContain('Fake revenue metric')
    expect(critique.recommendation).toContain('Replace the pretend dashboard')
    expect(critique.nextPrompt).toContain('Rewrite this UI scene')
  })
})
