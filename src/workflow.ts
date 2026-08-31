import { buildDeckReviewMode } from './tasteDeck'

export type CritiqueWorkflowStep = {
  id: 'brief' | 'inspect' | 'mark' | 'transform' | 'handoff'
  title: string
  userAction: string
  outputArtifact: string
}

export type CritiqueRunInput = {
  surface: string
  goal: string
  selectedCardIds: string[]
}

export const critiqueWorkflowSteps: CritiqueWorkflowStep[] = [
  {
    id: 'brief',
    title: 'Set the job',
    userAction: 'Name the user, the surface, and the decision or action this screen must support.',
    outputArtifact: 'primary job sentence',
  },
  {
    id: 'inspect',
    title: 'Inspect the scene',
    userAction: 'Look at the actual interface and separate real data, invented signals, missing states, and unclear actions.',
    outputArtifact: 'before/after scene brief',
  },
  {
    id: 'mark',
    title: 'Mark the slop',
    userAction: 'Tag the exact product problems caught by the selected taste cards.',
    outputArtifact: 'annotated critique findings',
  },
  {
    id: 'transform',
    title: 'Transform the UI',
    userAction: 'Rewrite the screen as a focused flow with truthful content, clear hierarchy, and one useful next action.',
    outputArtifact: 'replacement UI direction',
  },
  {
    id: 'handoff',
    title: 'Ship the prompt',
    userAction: 'Generate the implementation/review handoff with acceptance criteria and verification proof requirements.',
    outputArtifact: 'copyable implementation prompt',
  },
]

export function getWorkflowStep(id: CritiqueWorkflowStep['id']) {
  return critiqueWorkflowSteps.find((step) => step.id === id)
}

export function buildCritiqueRun(input: CritiqueRunInput) {
  const mode = buildDeckReviewMode(input.selectedCardIds)
  const artifacts = critiqueWorkflowSteps.map((step) => step.outputArtifact)

  return {
    title: `Critique run: ${input.surface}`,
    modeTitle: mode.title,
    steps: critiqueWorkflowSteps,
    artifacts,
    finalPrompt: `Run a ${mode.title} critique on ${input.surface}. Goal: ${input.goal}. Work through: ${critiqueWorkflowSteps
      .map((step) => `${step.title} → ${step.outputArtifact}`)
      .join('; ')}. Return a replacement UI direction, acceptance criteria, and verification proof.`,
  }
}
