export type UIScenarioKind = 'dashboard' | 'chart' | 'table' | 'crud'

export type MockRecord = {
  label: string
  value: string
  status: 'realistic' | 'risk' | 'future'
}

export type UIScenario = {
  id: string
  title: string
  kind: UIScenarioKind
  userJob: string
  sampleDataMode: 'educational-mock'
  warning: string
  mockRecords: MockRecord[]
  badPattern: string
  futurePattern: string
  uiMoves: string[]
  verification: string[]
}

export const uiScenarios: UIScenario[] = [
  {
    id: 'operator-dashboard-revision',
    title: 'Operator dashboard revision',
    kind: 'dashboard',
    userJob: 'Help an operator see what needs attention now without inventing business maturity.',
    sampleDataMode: 'educational-mock',
    warning: 'Educational mock data only — not production data, customer data, or product claims.',
    mockRecords: [
      { label: 'Unreviewed requests', value: '7', status: 'realistic' },
      { label: 'Blocked handoffs', value: '2', status: 'risk' },
      { label: 'Ready to approve', value: '4', status: 'future' },
      { label: 'Records with proof', value: '82%', status: 'future' },
    ],
    badPattern: 'A fake executive dashboard with revenue, users, conversion, and charts that imply data the product does not own.',
    futurePattern: 'A decision cockpit: grouped attention queues, proof coverage, next best action, and honest empty states.',
    uiMoves: ['Replace vanity KPIs with decision queues', 'Show provenance next to numbers', 'Make the primary action obvious', 'Use empty states as setup guidance'],
    verification: ['No fake revenue/users render in zero-data state', 'Every metric links to its source record set', 'Empty state includes a real next action'],
  },
  {
    id: 'forecast-chart-workbench',
    title: 'Forecast chart workbench',
    kind: 'chart',
    userJob: 'Let a user compare trend, confidence, and source quality before trusting a generated recommendation.',
    sampleDataMode: 'educational-mock',
    warning: 'Educational mock data only — charts show interaction patterns, not factual market or customer metrics.',
    mockRecords: [
      { label: 'Observed records', value: '42', status: 'realistic' },
      { label: 'Low-confidence range', value: '±18%', status: 'risk' },
      { label: 'Projected path', value: '3 scenarios', status: 'future' },
    ],
    badPattern: 'A glossy line chart with one confident prediction and no uncertainty, source, or user control.',
    futurePattern: 'A layered chart with observed data, generated projection, confidence bands, and a compare/explain panel.',
    uiMoves: ['Separate observed vs generated series', 'Expose confidence bands', 'Add source and freshness labels', 'Let the user compare scenario assumptions'],
    verification: ['Generated values are visually distinct from observed values', 'Low-confidence state changes copy and styling', 'Chart remains readable on small screens'],
  },
  {
    id: 'queue-table-upgrade',
    title: 'Queue table upgrade',
    kind: 'table',
    userJob: 'Turn a flat CRUD table into an operational queue that helps users triage and resolve work.',
    sampleDataMode: 'educational-mock',
    warning: 'Educational mock data only — rows are specimens for table behavior and density.',
    mockRecords: [
      { label: 'Newest intake', value: 'Needs owner', status: 'risk' },
      { label: 'Venue approval', value: 'Ready', status: 'future' },
      { label: 'Missing proof', value: '3 rows', status: 'risk' },
      { label: 'Resolved today', value: '11', status: 'realistic' },
    ],
    badPattern: 'A generic table with every field exposed, weak row hierarchy, no saved views, and no bulk action confidence.',
    futurePattern: 'A work queue with saved views, row previews, status chips, keyboardable actions, and bulk proof boundaries.',
    uiMoves: ['Lead with status and next action', 'Hide secondary fields behind row preview', 'Add saved views for user jobs', 'Make bulk actions reversible'],
    verification: ['Table supports loading, empty, no-results, and permission states', 'Keyboard can open row details and actions', 'Bulk action has confirmation and undo/recovery path'],
  },
  {
    id: 'crud-relationship-workbench',
    title: 'CRUD relationship workbench',
    kind: 'crud',
    userJob: 'Help a user create, edit, and relate records without losing context across list, detail, and drawer entry points.',
    sampleDataMode: 'educational-mock',
    warning: 'Educational mock data only — records illustrate UI architecture, not live entities.',
    mockRecords: [
      { label: 'Member', value: 'Pending review', status: 'realistic' },
      { label: 'Venue', value: 'Needs link', status: 'risk' },
      { label: 'Pass', value: 'Draft', status: 'future' },
      { label: 'Audit trail', value: 'Required', status: 'risk' },
    ],
    badPattern: 'Separate one-off create/edit modals per route with duplicated validation and no originating context.',
    futurePattern: 'A route-agnostic record surface that opens from tables, search, dashboards, and relationships while preserving context.',
    uiMoves: ['Use one shared drawer contract', 'Keep URL/source context when opened', 'Separate form state from server state', 'Design empty relationship states'],
    verification: ['Same drawer opens from at least two entry points', 'Dirty form protection works', 'Empty relationship state explains the next action', 'Permission-denied state is explicit'],
  },
]

export function getScenarioById(id: string) {
  return uiScenarios.find((scenario) => scenario.id === id)
}

export function buildScenarioHandoff(id: string) {
  const scenario = getScenarioById(id)
  if (!scenario) return 'Scenario not found.'

  return `Role:
You are redesigning a future-facing product UI pattern without inventing production reality.

Scenario:
${scenario.title}

User job:
${scenario.userJob}

Mock data contract:
${scenario.warning}
Use the sample records only as educational specimens for layout, interaction, and state modeling.

Bad pattern to avoid:
${scenario.badPattern}

Future UI move:
${scenario.futurePattern}

Implementation moves:
${scenario.uiMoves.map((move) => `- ${move}`).join('\n')}

Verification:
${scenario.verification.map((item) => `- ${item}`).join('\n')}

Include loading, empty, no-results, error, permission, and responsive states. For CRUD surfaces, prefer route-agnostic reusable drawers/sheets over duplicated modals.`
}
