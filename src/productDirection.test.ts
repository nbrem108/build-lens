import { describe, expect, it } from 'vitest'
import { productDirection } from './productDirection'

describe('Build Lens product direction', () => {
  it('positions the app as a trial-and-error build lab rather than a prompt engine', () => {
    expect(productDirection.primaryExperience).toBe('build-bench')
    expect(productDirection.notThis).toEqual(expect.arrayContaining(['prompt engine', 'prompt library', 'one pager']))
    expect(productDirection.userLoop).toEqual([
      'choose product problem',
      'select UI model',
      'switch state',
      'choose framework move',
      'compare usefulness',
      'extract implementation work',
    ])
  })
})
