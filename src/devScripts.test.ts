import { describe, expect, it } from 'vitest'
import packageJson from '../package.json'

describe('developer scripts', () => {
  it('provides npm run grav as the local Build Lens workbench command', () => {
    expect(packageJson.scripts.grav).toBe('vite --host 0.0.0.0 --port 5173')
  })
})
