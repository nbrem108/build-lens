import { describe, expect, it } from 'vitest'
import { buildCritiqueRun, critiqueWorkflowSteps, getWorkflowStep } from './workflow'

describe('critique workflow', () => {
  it('defines a guided run rather than a passive info page', () => {
    expect(critiqueWorkflowSteps.map((step) => step.id)).toEqual([
      'brief',
      'inspect',
      'mark',
      'transform',
      'handoff',
    ])

    for (const step of critiqueWorkflowSteps) {
      expect(step.userAction.length).toBeGreaterThan(15)
      expect(step.outputArtifact.length).toBeGreaterThan(15)
    }
  })

  it('builds a critique run from a surface and selected deck', () => {
    const run = buildCritiqueRun({
      surface: 'First-run empty dashboard',
      goal: 'Make the screen honest and useful for a new user',
      selectedCardIds: ['honest-empty-states', 'proof-contract'],
    })

    expect(run.title).toBe('Critique run: First-run empty dashboard')
    expect(run.steps).toHaveLength(5)
    expect(run.artifacts).toContain('before/after scene brief')
    expect(run.finalPrompt).toContain('First-run empty dashboard')
    expect(run.finalPrompt).toContain('Honest Empty States + Proof Contract')
  })

  it('can look up workflow steps by id', () => {
    expect(getWorkflowStep('transform')?.outputArtifact).toContain('replacement UI')
  })
})
