export type TasteDeckCard = {
  id: string
  title: string
  suit: 'truth' | 'structure' | 'proof' | 'flow' | 'learning' | 'safety'
  visualCue: string
  microcopy: string
  catches: string[]
  checklist: string[]
  promptPhrase: string
}

export type Microscene = {
  id: string
  title: string
  context: string
  badScene: {
    title: string
    copy: string
    metrics: string[]
    flags: string[]
  }
  goodScene: {
    title: string
    copy: string
    actions: string[]
    proof: string[]
  }
}

export const tasteDeckCards: TasteDeckCard[] = [
  {
    id: 'honest-empty-states',
    title: 'Honest Empty States',
    suit: 'truth',
    visualCue: 'pretend data → truthful first action',
    microcopy: 'Catches fake product maturity and turns blank surfaces into useful first-user guidance.',
    catches: ['fake metrics or invented runtime data', 'generic no data copy', 'missing first useful action'],
    checklist: ['Remove pretend records and metrics', 'Name why the state is empty', 'Offer one action that creates real data'],
    promptPhrase: 'truthful first-user state',
  },
  {
    id: 'state-ownership',
    title: 'State Ownership',
    suit: 'structure',
    visualCue: 'state mud → URL/server/form/local map',
    microcopy: 'Forces the interface to declare which state is shareable, persisted, draft-only, or ephemeral.',
    catches: ['back-button lies', 'refresh loses context', 'server data trapped in component state'],
    checklist: ['Put filters and selected IDs in URL state', 'Keep persisted resources in server/cache state', 'Keep drafts and validation in form state'],
    promptPhrase: 'correct frontend state ownership',
  },
  {
    id: 'proof-contract',
    title: 'Proof Contract',
    suit: 'proof',
    visualCue: 'agent claim → evidence-backed handoff',
    microcopy: 'Turns “done” into commands, artifacts, screenshots, confidence gaps, and a real readiness verdict.',
    catches: ['unverified implementation claims', 'missing command output', 'hidden skipped checks'],
    checklist: ['List exact commands and outcomes', 'Attach artifact paths or URLs', 'Separate assumptions from verified facts'],
    promptPhrase: 'evidence-backed implementation readiness',
  },
  {
    id: 'route-agnostic-surface',
    title: 'Route-Agnostic Surface',
    suit: 'flow',
    visualCue: 'many entry points → one reusable drawer',
    microcopy: 'Prevents dashboards, lists, search, and notifications from spawning duplicate record workflows.',
    catches: ['duplicated feature-local modals', 'inconsistent drawer sizing', 'lost origin context'],
    checklist: ['Use one record surface contract', 'Preserve origin context', 'Standardize size, scroll, and footer actions'],
    promptPhrase: 'route-agnostic reusable workflow surfaces',
  },
  {
    id: 'lesson-alchemy',
    title: 'Lesson Alchemy',
    suit: 'learning',
    visualCue: 'video note → principle/prompt/specimen',
    microcopy: 'Converts passive YouTube learning into reusable product judgment and implementation material.',
    catches: ['loose learning notes', 'inspiration with no application', 'prompts without verification criteria'],
    checklist: ['Extract the transferable principle', 'Create a bad/good specimen', 'Write a prompt and proof checklist'],
    promptPhrase: 'reusable YouTube lesson-to-build artifact',
  },
  {
    id: 'offline-kid-boundary',
    title: 'Offline Kid Boundary',
    suit: 'safety',
    visualCue: 'open web search → parent-approved finite pack',
    microcopy: 'Keeps child-facing learning finite, parent-approved, printable, and useful without browsing.',
    catches: ['child-facing external links', 'unbounded feeds', 'offline mode that still depends on Wi‑Fi'],
    checklist: ['Parent reviews before child sees it', 'Works after download or print', 'No ads, feeds, or external links'],
    promptPhrase: 'safe offline child-learning boundary',
  },
]

export const microscene: Microscene[] = [
  {
    id: 'fake-dashboard-empty-state',
    title: 'The fake dashboard trap',
    context: 'A new product workbench wants to feel impressive before the user has created real records.',
    badScene: {
      title: 'Command center',
      copy: 'Everything is trending up. Your workspace is performing beautifully.',
      metrics: ['$124,231 revenue', '1,284 members', '47 active venues'],
      flags: ['Fake revenue metric', 'Invented member count', 'No first-user next action', 'No proof source'],
    },
    goodScene: {
      title: 'No real activity yet',
      copy: 'Create or import the first record to start building live signal. Until then, this surface stays honest.',
      actions: ['Create first record', 'Import sample CSV locally', 'Open setup checklist'],
      proof: ['0 real records found', 'No demo data rendered', 'Next action creates persistent data'],
    },
  },
]

export function getTasteDeckCard(id: string) {
  return tasteDeckCards.find((card) => card.id === id)
}

export function buildDeckReviewMode(cardIds: string[]) {
  const cards = cardIds.map(getTasteDeckCard).filter((card): card is TasteDeckCard => Boolean(card))
  const catches = [...new Set(cards.flatMap((card) => card.catches))]
  const checklist = [...new Set(cards.flatMap((card) => card.checklist))]
  const phrases = cards.map((card) => card.promptPhrase)

  return {
    title: cards.map((card) => card.title).join(' + '),
    catches,
    checklist,
    prompt: `Review this product surface for ${phrases.join(', ')}. Identify what the current UI hides, fakes, or leaves unverified. Return findings, a better version, acceptance criteria, and a verification plan for evidence-backed implementation readiness.`,
  }
}

export function getMicrosceneById(id: string) {
  return microscene.find((scene) => scene.id === id)
}

export function critiqueMicroscene(sceneId: string, cardIds: string[]) {
  const scene = getMicrosceneById(sceneId)
  const mode = buildDeckReviewMode(cardIds)
  const findings = [...(scene?.badScene.flags ?? []), ...mode.catches]

  return {
    findings: [...new Set(findings)],
    recommendation: `Replace the pretend dashboard with “${scene?.goodScene.title ?? 'an honest product state'}” and make the next action create real data.`,
    nextPrompt: `Rewrite this UI scene using the ${mode.title} review mode. Preserve the user's job, remove misleading signals, and include acceptance criteria plus a verification plan.`,
  }
}
