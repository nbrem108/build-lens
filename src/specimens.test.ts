import { describe, expect, it } from 'vitest'
import { getSpecimenById, getSpecimensForLens, specimens } from './specimens'

describe('specimens', () => {
  it('contains before/after teaching examples connected to lenses', () => {
    expect(specimens.length).toBeGreaterThanOrEqual(6)
    for (const specimen of specimens) {
      expect(specimen.before.title).not.toEqual(specimen.after.title)
      expect(specimen.lensIds.length).toBeGreaterThan(0)
      expect(specimen.takeaway).toContain('Instead')
    }
  })

  it('finds specimens by related lens id', () => {
    const matches = getSpecimensForLens('honest-empty-states')

    expect(matches.length).toBeGreaterThanOrEqual(1)
    expect(matches[0]?.lensIds).toContain('honest-empty-states')
  })

  it('retrieves a specimen by id', () => {
    const specimen = getSpecimenById('empty-state-honesty')

    expect(specimen?.after.title).toContain('Honest')
  })
})
