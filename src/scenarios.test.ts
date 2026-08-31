import { describe, expect, it } from 'vitest'
import {
  buildScenarioHandoff,
  getScenarioById,
  uiScenarios,
} from './scenarios'

describe('UI scenario lab', () => {
  it('defines mock-data specimens across dashboards, charts, tables, and CRUD models', () => {
    const kinds = new Set(uiScenarios.map((scenario) => scenario.kind))

    expect(kinds.has('dashboard')).toBe(true)
    expect(kinds.has('chart')).toBe(true)
    expect(kinds.has('table')).toBe(true)
    expect(kinds.has('crud')).toBe(true)
  })

  it('keeps scenario data explicitly educational instead of fake runtime claims', () => {
    const dashboard = getScenarioById('operator-dashboard-revision')

    expect(dashboard?.sampleDataMode).toBe('educational-mock')
    expect(dashboard?.warning).toMatch(/not production data/i)
    expect(dashboard?.mockRecords.length).toBeGreaterThan(2)
    expect(dashboard?.badPattern).toMatch(/fake/i)
    expect(dashboard?.futurePattern).toMatch(/decision/i)
  })

  it('builds a handoff that combines data shape, UI move, and verification', () => {
    const handoff = buildScenarioHandoff('crud-relationship-workbench')

    expect(handoff).toContain('Mock data contract')
    expect(handoff).toContain('Future UI move')
    expect(handoff).toContain('Verification')
    expect(handoff).toContain('route-agnostic')
    expect(handoff).toContain('empty')
  })
})
