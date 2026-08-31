export type TrialState = 'empty' | 'active' | 'loading' | 'error' | 'permission'
export type FrameworkMove = 'server-loader' | 'client-state' | 'route-agnostic-drawer' | 'optimistic-mutation'

export type TrialVariant = {
  id: string
  title: string
  thesis: string
  primaryJob: string
  layoutModel: string
  dataShape: string[]
  stateBehavior: Record<TrialState, string>
  strengths: string[]
  risks: string[]
  mockPanels: Array<{ label: string; value: string; role: 'signal' | 'action' | 'risk' }>
}

export const dashboardTrialBench: {
  title: string
  premise: string
  states: TrialState[]
  frameworkMoves: FrameworkMove[]
  variants: TrialVariant[]
} = {
  title: 'Dashboard Trial Bench',
  premise: 'Use educational mock data to test dashboard models, compare behavior across states, and extract reusable frontend patterns.',
  states: ['empty', 'active', 'loading', 'error', 'permission'],
  frameworkMoves: ['server-loader', 'client-state', 'route-agnostic-drawer', 'optimistic-mutation'],
  variants: [
    {
      id: 'generic-kpi-wall',
      title: 'Generic KPI wall',
      thesis: 'Looks like a dashboard quickly, but mostly decorates fake certainty.',
      primaryJob: 'Make the page look full even when the user cannot decide anything from it.',
      layoutModel: 'Hero metric strip, decorative chart, generic activity feed.',
      dataShape: ['vanity metrics', 'decorative trend', 'generic insight copy'],
      stateBehavior: {
        empty: 'Shows made-up revenue, users, and growth even when records are zero.',
        active: 'Still hides what the user should do next.',
        loading: 'Skeletons make the fake density feel more official.',
        error: 'Falls back to vague unavailable copy.',
        permission: 'Hides the dashboard instead of explaining missing access.',
      },
      strengths: ['Fast to generate', 'Looks familiar'],
      risks: ['fake metric wall', 'no user decision', 'no provenance', 'encourages AI slop'],
      mockPanels: [
        { label: 'Revenue', value: '$124k', role: 'risk' },
        { label: 'Active users', value: '1,284', role: 'risk' },
        { label: 'AI insight', value: 'Everything is trending up', role: 'risk' },
      ],
    },
    {
      id: 'operator-cockpit',
      title: 'Operator cockpit',
      thesis: 'Turns the dashboard into a decision surface with attention queues and proof coverage.',
      primaryJob: 'Help an operator decide what needs attention next.',
      layoutModel: 'Priority queue, proof meter, exception panel, next-action rail.',
      dataShape: ['attention queue', 'proof status', 'blocked item', 'recommended next action'],
      stateBehavior: {
        empty: 'Explains there is no activity yet and offers setup/import actions.',
        active: 'Groups work by urgency and source confidence.',
        loading: 'Loads queue shell first, then proof details.',
        error: 'Preserves cached queue labels and flags stale proof.',
        permission: 'Shows what access is missing and who can grant it.',
      },
      strengths: ['decision-led', 'source-aware', 'works with real empty states', 'actionable'],
      risks: ['needs stronger data contracts', 'can become noisy without saved views'],
      mockPanels: [
        { label: 'Needs review', value: '7', role: 'signal' },
        { label: 'Blocked by proof', value: '2', role: 'risk' },
        { label: 'Approve next', value: '4 ready', role: 'action' },
      ],
    },
    {
      id: 'queue-command-center',
      title: 'Queue command center',
      thesis: 'Combines table density with command-center actions for real operations work.',
      primaryJob: 'Let a user filter, inspect, and resolve records without losing context.',
      layoutModel: 'Saved views, dense table, side drawer, bulk action bar, audit rail.',
      dataShape: ['record rows', 'status chips', 'owner', 'last event', 'relationship count'],
      stateBehavior: {
        empty: 'Shows a finite setup checklist and the first record action.',
        active: 'Keeps selected row, filters, and drawer context in sync.',
        loading: 'Streams table shell and keeps saved views visible.',
        error: 'Shows retry at the data region, not a full-page collapse.',
        permission: 'Disables restricted actions while leaving readable context.',
      },
      strengths: ['route-agnostic', 'table-first', 'supports CRUD and relationships', 'agent-friendly handoff'],
      risks: ['requires keyboard/focus discipline', 'bulk actions need undo and proof'],
      mockPanels: [
        { label: 'Saved view', value: 'Needs proof', role: 'signal' },
        { label: 'Selected row', value: 'Venue approval', role: 'action' },
        { label: 'Bulk risk', value: '3 missing audit', role: 'risk' },
      ],
    },
  ],
}

export function getTrialVariant(id: string) {
  return dashboardTrialBench.variants.find((variant) => variant.id === id)
}

export function scoreTrialVariant(id: string) {
  const variant = getTrialVariant(id)
  if (!variant) return { score: 0, warnings: ['unknown variant'] }

  const warnings = variant.risks.filter((risk) => /fake|no |missing|slop|provenance|certainty/i.test(risk))
  const positiveSignals = variant.strengths.filter((strength) => /decision|source|empty|action|route|CRUD|handoff/i.test(strength)).length
  const riskPenalty = warnings.length * 18
  const score = Math.max(0, 55 + positiveSignals * 15 - riskPenalty)

  return { score, warnings }
}

export function formatFrameworkMove(move: FrameworkMove) {
  if (move === 'route-agnostic-drawer') return 'route-agnostic drawer'
  return move.replaceAll('-', ' ')
}

export function buildTrialHandoff({
  variantId,
  state,
  frameworkMove,
}: {
  variantId: string
  state: TrialState
  frameworkMove: FrameworkMove
}) {
  const variant = getTrialVariant(variantId)
  if (!variant) return 'Trial variant not found.'

  return `Role:
You are building a real product UI from a Build Lens dashboard trial.

Variant:
${variant.title}

Primary job:
${variant.primaryJob}

Chosen state:
${state} — ${variant.stateBehavior[state]}

Framework move:
Use a ${formatFrameworkMove(frameworkMove)} pattern to support this interaction.

Data contract:
${variant.dataShape.map((shape) => `- ${shape}`).join('\n')}

Acceptance criteria:
- The UI helps the user decide or act; it does not merely look like a dashboard.
- Educational mock data is labeled as mock/specimen data and never presented as production metrics.
- The ${state} state is implemented as first-class product behavior.
- The selected framework move is visible in component/state boundaries.

Verification:
- Unit-test the data/variant model.
- Test loading, empty, active, error, and permission states.
- Verify keyboard/focus behavior for table, drawer, and action controls.
- Run lint, typecheck, tests, and build.`
}
