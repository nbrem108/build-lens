export type SpecimenPanel = {
  title: string
  caption: string
  bullets: string[]
}

export type Specimen = {
  id: string
  title: string
  lensIds: string[]
  setup: string
  before: SpecimenPanel
  after: SpecimenPanel
  takeaway: string
  exercise: string
}

export const specimens: Specimen[] = [
  {
    id: 'empty-state-honesty',
    title: 'Empty state honesty',
    lensIds: ['honest-empty-states', 'final-feature-polish-pass'],
    setup: 'A new product surface has no real records yet. The tempting shortcut is to fill it with fake activity.',
    before: {
      title: 'Fake momentum',
      caption: 'A dashboard shows demo customers, fake charts, and generic “No data yet” fallback copy.',
      bullets: ['Looks busy but erodes trust', 'Hides the true first-user journey', 'Gives agents room to ship mock data'],
    },
    after: {
      title: 'Honest first action',
      caption: 'The surface explains why it is empty and points to the one action that creates real value.',
      bullets: ['Names the missing condition', 'Offers one useful next action', 'Keeps runtime data truthful'],
    },
    takeaway: 'Instead of simulating product maturity, make the first real step obvious and trustworthy.',
    exercise: 'Pick one empty screen in a current app and rewrite it as condition → explanation → next action.',
  },
  {
    id: 'drawer-duplication',
    title: 'Reusable drawer over duplicated modals',
    lensIds: ['route-agnostic-surfaces', 'frontend-state-ownership'],
    setup: 'A record can be edited from a list row, dashboard card, search result, and notification.',
    before: {
      title: 'Four local modals',
      caption: 'Each route owns a slightly different edit modal with different widths, missing fields, and divergent save logic.',
      bullets: ['Behavior drifts by entry point', 'Large screens get cramped forms', 'Bug fixes land four times'],
    },
    after: {
      title: 'One route-aware drawer',
      caption: 'Every entry point opens the same record surface while preserving origin context and URL state.',
      bullets: ['Shared contract', 'Consistent footer/header actions', 'Deep-linkable selection state'],
    },
    takeaway: 'Instead of duplicating the interaction, centralize the record surface and let routes provide context.',
    exercise: 'Map every entry point that opens or edits the same record, then define the shared drawer props.',
  },
  {
    id: 'video-to-artifact',
    title: 'Video lesson becomes an artifact',
    lensIds: ['youtube-lesson-to-pattern', 'visual-specimen-card'],
    setup: 'A YouTube video has a useful idea, but the insight disappears after the chat summary.',
    before: {
      title: 'Loose notes',
      caption: 'The video produces a few bullets and a vague “try this later” reminder.',
      bullets: ['Hard to reuse', 'No implementation prompt', 'No proof criteria'],
    },
    after: {
      title: 'Build pattern card',
      caption: 'The lesson becomes a named pattern with principle, bad/good contrast, prompt, and verification checklist.',
      bullets: ['Reusable across tools', 'Easier for agents to follow', 'Compounds into a library'],
    },
    takeaway: 'Instead of saving inspiration, convert the lesson into a reusable operating artifact.',
    exercise: 'Take one recent video and write: principle, bad implementation, good implementation, prompt move, proof check.',
  },
  {
    id: 'agent-proof',
    title: 'Agent handoff with proof',
    lensIds: ['agent-proof-contract', 'final-feature-polish-pass'],
    setup: 'A coding agent says the feature is done after editing files.',
    before: {
      title: 'Trust me handoff',
      caption: 'The agent lists what it intended to do and says tests should pass.',
      bullets: ['No command output', 'No artifact paths', 'No confidence gaps'],
    },
    after: {
      title: 'Evidence handoff',
      caption: 'The agent reports exact commands, outcomes, changed files, screenshots/artifacts, and unverified gaps.',
      bullets: ['Reviewable proof', 'Clear next action', 'Lower repeat-work risk'],
    },
    takeaway: 'Instead of accepting intent, require evidence that can be checked by a reviewer or future agent.',
    exercise: 'Rewrite one agent handoff to include commands run, outputs, artifacts, skipped checks, and verdict.',
  },
  {
    id: 'kids-offline-pack',
    title: 'Offline learning pack boundary',
    lensIds: ['offline-first-kids-learning', 'honest-empty-states'],
    setup: 'A child-safe app wants useful learning content without inviting open web browsing.',
    before: {
      title: 'Search for worksheets',
      caption: 'The child or parent lands back on the open internet to find printable activities.',
      bullets: ['Ads and trackers', 'Unbounded browsing', 'Parent has to vet everything'],
    },
    after: {
      title: 'Parent-approved offline pack',
      caption: 'A finite activity pack is generated, reviewed, saved, printed, and usable after Wi‑Fi is off.',
      bullets: ['Parent controlled', 'No external links', 'Clear answer key or guide'],
    },
    takeaway: 'Instead of making the child browse for learning, let the parent prepare a safe finite pack.',
    exercise: 'Design one paint-by-number or word-problem pack with parent review, offline save, and answer key.',
  },
  {
    id: 'state-mud',
    title: 'State mud becomes state map',
    lensIds: ['frontend-state-ownership', 'final-feature-polish-pass'],
    setup: 'A frontend flow works until users navigate, refresh, or recover from errors.',
    before: {
      title: 'Everything in component state',
      caption: 'Filters, selected records, remote data, dirty forms, and popovers all live in local React state.',
      bullets: ['Refresh loses context', 'Back button lies', 'Stale data bugs hide'],
    },
    after: {
      title: 'Explicit state map',
      caption: 'URL owns shareable navigation, server cache owns resources, forms own drafts, and local state owns affordances.',
      bullets: ['Predictable recovery', 'Better tests', 'Clearer component boundaries'],
    },
    takeaway: 'Instead of treating state as implementation detail, map ownership before writing components.',
    exercise: 'Pick a brittle flow and label each state value URL/server/form/local.',
  },
]

export function getSpecimensForLens(lensId: string) {
  return specimens.filter((specimen) => specimen.lensIds.includes(lensId))
}

export function getSpecimenById(id: string) {
  return specimens.find((specimen) => specimen.id === id)
}
