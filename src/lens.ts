export type LensCategory =
  | 'frontend'
  | 'ui-crispness'
  | 'agent-workflow'
  | 'youtube-learning'
  | 'product-readiness'
  | 'kids-offline'

export type Lens = {
  id: string
  title: string
  category: LensCategory
  summary: string
  visual: string
  principle: string
  useWhen: string[]
  checklist: string[]
  promptMoves: string[]
}

export type PromptContext = {
  project: string
  surface: string
  concern: string
  desiredOutcome: string
  lensIds: string[]
}

export const lenses: Lens[] = [
  {
    id: 'frontend-state-ownership',
    title: 'Frontend state ownership',
    category: 'frontend',
    summary: 'Separate URL, server, form, and local UI state before component work starts.',
    visual: 'URL → server cache → form draft → local affordance',
    principle: 'A clean frontend starts by deciding which state deserves to be shareable, persisted, validated, or ephemeral.',
    useWhen: ['Designing a new route', 'Untangling brittle React state', 'Preparing a Cursor/Claude implementation prompt'],
    checklist: ['URL owns filters and selected records', 'Server owns persisted resources', 'Forms own drafts and validation', 'Local UI owns modals, hover, tabs, and focus'],
    promptMoves: ['Inspect the route data model first', 'Name every state bucket', 'Add loading, empty, error, stale, and permission states'],
  },
  {
    id: 'route-agnostic-surfaces',
    title: 'Route-agnostic edit surfaces',
    category: 'frontend',
    summary: 'Design drawers, sheets, and modals that can open from lists, dashboards, search, and deep links.',
    visual: 'List row + dashboard card + search hit → same record drawer',
    principle: 'Record work should not be trapped inside one route when users discover that record from many places.',
    useWhen: ['Editing records from several surfaces', 'Building dashboards', 'Avoiding duplicate modals'],
    checklist: ['One create/edit/view contract', 'Origin context is preserved', 'Shared sizing tokens', 'Sticky footer actions', 'Internal scroll region'],
    promptMoves: ['Audit existing shared primitives', 'Prefer one reusable surface over feature-local duplicates', 'Delete obsolete one-off modals after migration'],
  },
  {
    id: 'honest-empty-states',
    title: 'Honest empty states',
    category: 'ui-crispness',
    summary: 'Replace fake demo rows and vague blank states with truthful next actions.',
    visual: 'No data yet → why it is empty → next useful action',
    principle: 'An empty product state is still product behavior; it should build trust instead of pretending data exists.',
    useWhen: ['New SaaS workbenches', 'Private beta screens', 'Any app where mock data would mislead users'],
    checklist: ['No fake runtime data', 'Explain the condition', 'Offer one next action', 'Avoid shame or filler copy'],
    promptMoves: ['Scan runtime code for sample data', 'Write the empty-state copy before adding visuals', 'Test the first-user path'],
  },
  {
    id: 'final-feature-polish-pass',
    title: 'Final feature polish pass',
    category: 'product-readiness',
    summary: 'Walk a completed feature like a skeptical user and reviewer before PR handoff.',
    visual: 'Implemented → journey walk → bug pass → UI polish → proof → verdict',
    principle: 'A feature that compiles is not a feature that is ready for a real user.',
    useWhen: ['Before PR', 'Before demo', 'After an agent finishes implementation'],
    checklist: ['Critical journey works', 'Non-happy paths are handled', 'Dead code is removed', 'Verification output is current', 'Verdict is ship/fix/split/decide'],
    promptMoves: ['Review the diff and the live flow', 'Hunt misleading controls and stale placeholders', 'Demand real test/build/manual-smoke evidence'],
  },
  {
    id: 'youtube-lesson-to-pattern',
    title: 'YouTube lesson → build pattern',
    category: 'youtube-learning',
    summary: 'Convert a watched lesson into a reusable principle, prompt, checklist, and implementation slice.',
    visual: 'Video → principle → prompt → checklist → slice → verification',
    principle: 'Learning compounds when every useful video becomes a reusable operating artifact.',
    useWhen: ['After a design/frontend video', 'Weekly learning scout output', 'Turning inspiration into repo-ready work'],
    checklist: ['Capture the core lesson', 'Name the reusable pattern', 'Write bad/good examples', 'Draft a tool-agnostic prompt', 'Define one practical application'],
    promptMoves: ['Extract the transferable idea', 'Avoid copying the creator’s surface style blindly', 'Attach verification criteria'],
  },
  {
    id: 'agent-proof-contract',
    title: 'Agent proof contract',
    category: 'agent-workflow',
    summary: 'Force coding agents to show commands, artifacts, risks, and exact remaining work.',
    visual: 'Claim → command → output → artifact → confidence gap',
    principle: 'Agent work is only trustworthy when the proof is attached to the handoff.',
    useWhen: ['Delegating implementation', 'Reviewing automated work', 'Creating PR handoff prompts'],
    checklist: ['Commands are real', 'Artifacts have paths/URLs', 'Skipped checks are disclosed', 'Remaining work is explicit'],
    promptMoves: ['Require transcript-grade evidence', 'Separate passed checks from unverified assumptions', 'Ask for the smallest next slice'],
  },
  {
    id: 'offline-first-kids-learning',
    title: 'Offline-first kids learning',
    category: 'kids-offline',
    summary: 'Design child-safe learning packs that work without open web access, ads, feeds, or external links.',
    visual: 'Parent chooses → child uses offline → parent reviews/saves',
    principle: 'For kids, the safest internet feature may be the one that produces useful offline activity and then gets out of the way.',
    useWhen: ['Tiny Internet offline mode', 'Homeschool packs', 'Print-first activities'],
    checklist: ['Parent-controlled generation', 'Download/print mode', 'No child-facing external links', 'Answer key or parent guide', 'Works after Wi‑Fi is off'],
    promptMoves: ['Design the parent approval path', 'Keep child surfaces finite', 'Prefer calm completion over dopamine loops'],
  },
  {
    id: 'visual-specimen-card',
    title: 'Visual specimen cards',
    category: 'ui-crispness',
    summary: 'Turn abstract product/design knowledge into collectible cards with examples and prompts.',
    visual: 'Idea card → principle → checklist → copyable prompt',
    principle: 'Design knowledge becomes easier to reuse when it has a memorable visual artifact.',
    useWhen: ['Building learning galleries', 'Displaying prompt libraries', 'Teaching frontend judgment'],
    checklist: ['Clear title', 'One sharp principle', 'Bad/good contrast', 'Prompt move', 'Related lens'],
    promptMoves: ['Make each idea glanceable', 'Avoid generic dashboard cards', 'Give the card a job beyond decoration'],
  },
]

export function getFeaturedLensIds() {
  return lenses.map((lens) => lens.id)
}

export function getLensById(id: string) {
  return lenses.find((lens) => lens.id === id)
}

export function buildLensPrompt(context: PromptContext) {
  const selected = context.lensIds
    .map((id) => getLensById(id))
    .filter((lens): lens is Lens => Boolean(lens))

  const lensSections = selected
    .map(
      (lens, index) => `Lens ${index + 1}: ${lens.title}\nPrinciple: ${lens.principle}\nChecklist:\n${lens.checklist
        .map((item) => `- ${item}`)
        .join('\n')}\nPrompt moves:\n${lens.promptMoves.map((move) => `- ${move}`).join('\n')}`,
    )
    .join('\n\n')

  return `Role:\nYou are a product-building reviewer using Build Lens, a visual atlas of frontend, UI, agent, and learning workflows.\n\nContext:\nProject: ${context.project}\nSurface or flow: ${context.surface}\nConcern: ${context.concern}\nDesired outcome: ${context.desiredOutcome}\n\nSelected lenses:\n${lensSections}\n\nWork plan:\n1. Inspect the actual user journey before suggesting components.\n2. Apply each selected lens explicitly.\n3. Identify the smallest valuable product slice.\n4. Call out risks, missing states, and trust gaps.\n5. Produce copyable acceptance criteria.\n\nVerification plan:\n- Name the tests, build checks, manual smoke checks, and visual states required before this is considered ready.\n- Separate verified facts from assumptions.\n- End with a ship / fix first / split scope / needs product decision verdict.`
}
