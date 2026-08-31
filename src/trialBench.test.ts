import { describe, expect, it } from 'vitest'
import {
  buildTrialHandoff,
  dashboardTrialBench,
  getTrialVariant,
  scoreTrialVariant,
} from './trialBench'

describe('dashboard trial bench', () => {
  it('defines a real trial-and-error bench with multiple dashboard variants and UI states', () => {
    expect(dashboardTrialBench.title).toMatch(/Dashboard Trial Bench/i)
    expect(dashboardTrialBench.variants.length).toBeGreaterThanOrEqual(3)
    expect(dashboardTrialBench.states).toEqual(expect.arrayContaining(['empty', 'active', 'loading', 'error', 'permission']))
    expect(dashboardTrialBench.frameworkMoves).toEqual(expect.arrayContaining(['server-loader', 'client-state', 'route-agnostic-drawer']))
  })

  it('scores each variant by product usefulness instead of visual decoration', () => {
    const cockpit = getTrialVariant('operator-cockpit')

    expect(cockpit?.primaryJob).toMatch(/decide/i)
    expect(scoreTrialVariant('operator-cockpit').score).toBeGreaterThan(scoreTrialVariant('generic-kpi-wall').score)
    expect(scoreTrialVariant('generic-kpi-wall').warnings).toEqual(expect.arrayContaining([expect.stringMatching(/fake metric/i)]))
  })

  it('builds an implementation handoff from the selected variant, state, and framework move', () => {
    const handoff = buildTrialHandoff({
      variantId: 'queue-command-center',
      state: 'empty',
      frameworkMove: 'route-agnostic-drawer',
    })

    expect(handoff).toContain('Queue command center')
    expect(handoff).toContain('empty')
    expect(handoff).toContain('route-agnostic drawer')
    expect(handoff).toContain('Acceptance criteria')
    expect(handoff).toContain('Verification')
  })
})
