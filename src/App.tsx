import { useMemo, useState } from 'react'
import './App.css'
import { buildLensPrompt, getFeaturedLensIds, lenses, type Lens } from './lens'
import { getSpecimensForLens, specimens } from './specimens'
import { buildDeckReviewMode, critiqueMicroscene, microscene, tasteDeckCards } from './tasteDeck'
import { buildCritiqueRun, critiqueWorkflowSteps, type CritiqueWorkflowStep } from './workflow'
import { buildScenarioHandoff, uiScenarios } from './scenarios'
import {
  buildTrialHandoff,
  dashboardTrialBench,
  formatFrameworkMove,
  getTrialVariant,
  scoreTrialVariant,
  type FrameworkMove,
  type TrialState,
} from './trialBench'

const categoryLabels: Record<Lens['category'], string> = {
  frontend: 'Frontend systems',
  'ui-crispness': 'UI crispness',
  'agent-workflow': 'Agent workflow',
  'youtube-learning': 'YouTube learning',
  'product-readiness': 'Product readiness',
  'kids-offline': 'Kids offline',
}

const defaultContext = {
  project: 'Build Lens',
  surface: 'visual atlas homepage',
  concern: 'the knowledge should feel visible, useful, and reusable instead of buried in markdown',
  desiredOutcome: 'define a polished first slice with verification criteria',
}

function App() {
  const [activeLensId, setActiveLensId] = useState(lenses[0]?.id ?? '')
  const [activeSpecimenId, setActiveSpecimenId] = useState(specimens[0]?.id ?? '')
  const [activeStepId, setActiveStepId] = useState<CritiqueWorkflowStep['id']>('brief')
  const [activeScenarioId, setActiveScenarioId] = useState(uiScenarios[0]?.id ?? '')
  const [activeTrialVariantId, setActiveTrialVariantId] = useState(dashboardTrialBench.variants[1]?.id ?? '')
  const [activeTrialState, setActiveTrialState] = useState<TrialState>('active')
  const [activeFrameworkMove, setActiveFrameworkMove] = useState<FrameworkMove>('route-agnostic-drawer')
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>(['honest-empty-states', 'state-ownership', 'proof-contract'])
  const [selectedLensIds, setSelectedLensIds] = useState<string[]>([
    'frontend-state-ownership',
    'youtube-lesson-to-pattern',
    'final-feature-polish-pass',
  ])
  const [project, setProject] = useState(defaultContext.project)
  const [surface, setSurface] = useState(defaultContext.surface)
  const [concern, setConcern] = useState(defaultContext.concern)
  const [desiredOutcome, setDesiredOutcome] = useState(defaultContext.desiredOutcome)

  const activeLens = lenses.find((lens) => lens.id === activeLensId) ?? lenses[0]
  const activeSpecimen = specimens.find((specimen) => specimen.id === activeSpecimenId) ?? specimens[0]
  const activeStep = critiqueWorkflowSteps.find((step) => step.id === activeStepId) ?? critiqueWorkflowSteps[0]
  const activeScenario = uiScenarios.find((scenario) => scenario.id === activeScenarioId) ?? uiScenarios[0]
  const activeTrialVariant = getTrialVariant(activeTrialVariantId) ?? dashboardTrialBench.variants[0]
  const activeTrialScore = scoreTrialVariant(activeTrialVariant.id)
  const trialHandoff = buildTrialHandoff({
    variantId: activeTrialVariant.id,
    state: activeTrialState,
    frameworkMove: activeFrameworkMove,
  })
  const relatedSpecimens = getSpecimensForLens(activeLens.id)
  const featuredIds = useMemo(() => getFeaturedLensIds(), [])
  const generatedPrompt = buildLensPrompt({ project, surface, concern, desiredOutcome, lensIds: selectedLensIds })
  const deckMode = buildDeckReviewMode(selectedDeckIds)
  const selectedScene = microscene[0]
  const sceneCritique = critiqueMicroscene(selectedScene.id, selectedDeckIds)
  const critiqueRun = buildCritiqueRun({
    surface: 'Fake dashboard empty state',
    goal: 'Make the first-user experience truthful, useful, and implementation-ready',
    selectedCardIds: selectedDeckIds,
  })
  const scenarioHandoff = buildScenarioHandoff(activeScenario.id)

  function toggleLens(id: string) {
    setSelectedLensIds((current) => (current.includes(id) ? current.filter((lensId) => lensId !== id) : [...current, id]))
  }

  function toggleDeckCard(id: string) {
    setSelectedDeckIds((current) => (current.includes(id) ? current.filter((cardId) => cardId !== id) : [...current, id]))
  }

  return (
    <main className="app-shell">
      <section className="hero-panel workflow-hero" aria-labelledby="hero-title">
        <div className="nav-pill">Build Lens · workflow lab</div>
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Mock data. Real product judgment.</p>
            <h1 id="hero-title">Prototype the future UI before the framework exists.</h1>
            <p className="hero-lede">
              Use clearly-labeled educational mock data to explore dashboards, charts, tables, and CRUD models.
              The goal is not generic UI — it is seeing how AI, frontend systems, and product workflows can reshape the surface.
            </p>
            <div className="hero-actions">
              <a href="#scenario-lab" className="button primary">Open scenario lab</a>
              <a href="#taste-deck" className="button ghost">Build a deck</a>
            </div>
          </div>
          <div className="run-console" aria-label="Critique run preview">
            <div className="console-topline"><span></span><span></span><span></span>Run #004</div>
            <h2>{critiqueRun.modeTitle}</h2>
            <ol>
              {critiqueWorkflowSteps.map((step) => (
                <li key={step.id} className={step.id === activeStep.id ? 'active' : ''}>{step.title}</li>
              ))}
            </ol>
            <pre>{critiqueRun.finalPrompt}</pre>
          </div>
        </div>
      </section>

      <section className="build-bench" id="build-bench" aria-labelledby="bench-title">
        <div className="bench-sidebar">
          <p className="eyebrow">Build Bench</p>
          <h2 id="bench-title">Trial-and-error dashboard building, not prompt collecting.</h2>
          <p>{dashboardTrialBench.premise}</p>
          <div className="bench-controls" aria-label="Dashboard trial controls">
            <label>
              Variant
              <select value={activeTrialVariant.id} onChange={(event) => setActiveTrialVariantId(event.target.value)}>
                {dashboardTrialBench.variants.map((variant) => (
                  <option value={variant.id} key={variant.id}>{variant.title}</option>
                ))}
              </select>
            </label>
            <label>
              State
              <select value={activeTrialState} onChange={(event) => setActiveTrialState(event.target.value as TrialState)}>
                {dashboardTrialBench.states.map((state) => <option value={state} key={state}>{state}</option>)}
              </select>
            </label>
            <label>
              Framework move
              <select value={activeFrameworkMove} onChange={(event) => setActiveFrameworkMove(event.target.value as FrameworkMove)}>
                {dashboardTrialBench.frameworkMoves.map((move) => <option value={move} key={move}>{formatFrameworkMove(move)}</option>)}
              </select>
            </label>
          </div>
        </div>

        <article className="bench-stage">
          <div className="bench-score">
            <span>Usefulness score</span>
            <strong>{activeTrialScore.score}</strong>
            <em>{activeTrialScore.warnings.length ? `${activeTrialScore.warnings.length} warning(s)` : 'clean trial'}</em>
          </div>
          <div className="bench-screen" aria-label="Dashboard trial output">
            <div className="bench-screen-topbar">
              <strong>{activeTrialVariant.title}</strong>
              <span>{activeTrialState} · {formatFrameworkMove(activeFrameworkMove)}</span>
            </div>
            <p className="bench-thesis">{activeTrialVariant.thesis}</p>
            <div className="bench-panels">
              {activeTrialVariant.mockPanels.map((panel) => (
                <section className={`bench-panel role-${panel.role}`} key={`${panel.label}-${panel.value}`}>
                  <span>{panel.label}</span>
                  <strong>{panel.value}</strong>
                </section>
              ))}
            </div>
            <div className="bench-state-strip">
              <span>Current state behavior</span>
              <p>{activeTrialVariant.stateBehavior[activeTrialState]}</p>
            </div>
            <div className="bench-architecture">
              <section>
                <h4>Data shape</h4>
                <ul>{activeTrialVariant.dataShape.map((shape) => <li key={shape}>{shape}</li>)}</ul>
              </section>
              <section>
                <h4>Risks</h4>
                <ul>{activeTrialVariant.risks.map((risk) => <li key={risk}>{risk}</li>)}</ul>
              </section>
            </div>
          </div>
          <div className="bench-handoff">
            <h4>Implementation handoff from this trial</h4>
            <pre>{trialHandoff}</pre>
          </div>
        </article>
      </section>

      <section className="scenario-lab" id="scenario-lab" aria-labelledby="scenario-title">
        <div className="scenario-sidebar">
          <p className="eyebrow">Future UI scenario lab</p>
          <h2 id="scenario-title">Dashboards, charts, tables, and CRUD surfaces as playable specimens.</h2>
          <p>
            This is the strategic shift: mock data is allowed when it is explicitly educational. We use it to visualize
            the next UI pattern, not to pretend the product has live metrics.
          </p>
          <div className="scenario-tabs" aria-label="UI scenarios">
            {uiScenarios.map((scenario) => (
              <button
                type="button"
                key={scenario.id}
                className={scenario.id === activeScenario.id ? 'active' : ''}
                onClick={() => setActiveScenarioId(scenario.id)}
              >
                <span>{scenario.kind}</span>
                {scenario.title}
              </button>
            ))}
          </div>
        </div>

        <article className={`scenario-stage scenario-${activeScenario.kind}`}>
          <div className="scenario-warning">{activeScenario.warning}</div>
          <div className="scenario-stage-header">
            <span>{activeScenario.kind}</span>
            <h3>{activeScenario.title}</h3>
            <p>{activeScenario.userJob}</p>
          </div>

          <div className="mock-surface" aria-label={`${activeScenario.title} mock UI surface`}>
            <div className="mock-toolbar">
              <strong>{activeScenario.title}</strong>
              <button type="button">Revise with AI</button>
            </div>
            <div className="mock-record-grid">
              {activeScenario.mockRecords.map((record) => (
                <div className={`mock-record status-${record.status}`} key={`${record.label}-${record.value}`}>
                  <span>{record.label}</span>
                  <strong>{record.value}</strong>
                </div>
              ))}
            </div>
            <div className="mock-comparison">
              <section>
                <span>Bad generic move</span>
                <p>{activeScenario.badPattern}</p>
              </section>
              <section>
                <span>Future pattern</span>
                <p>{activeScenario.futurePattern}</p>
              </section>
            </div>
          </div>

          <div className="scenario-output-grid">
            <section>
              <h4>UI moves</h4>
              <ul>{activeScenario.uiMoves.map((move) => <li key={move}>{move}</li>)}</ul>
            </section>
            <section>
              <h4>Handoff</h4>
              <pre>{scenarioHandoff}</pre>
            </section>
          </div>
        </article>
      </section>

      <section className="workflow-board" id="workflow" aria-labelledby="workflow-title">
        <div className="workflow-copy">
          <p className="eyebrow">Guided run</p>
          <h2 id="workflow-title">Move through the critique, step by step.</h2>
          <p>This is the product shift: Build Lens should produce decisions and artifacts, not just explain ideas.</p>
        </div>
        <div className="workflow-steps" role="tablist" aria-label="Critique workflow steps">
          {critiqueWorkflowSteps.map((step, index) => (
            <button
              type="button"
              role="tab"
              aria-selected={step.id === activeStep.id}
              className={step.id === activeStep.id ? 'active' : ''}
              key={step.id}
              onClick={() => setActiveStepId(step.id)}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              {step.title}
            </button>
          ))}
        </div>
        <article className="active-work-card">
          <p className="eyebrow">Current action</p>
          <h3>{activeStep.title}</h3>
          <p>{activeStep.userAction}</p>
          <div className="artifact-chip">Produces: {activeStep.outputArtifact}</div>
        </article>
      </section>

      <section className="section-heading" id="taste-deck">
        <p className="eyebrow">Taste Deck</p>
        <h2>Stack judgment cards and watch the review mode change.</h2>
        <p>Select cards that catch product slop. The deck becomes an active critique mode for the microscene below.</p>
      </section>

      <section className="taste-lab" aria-labelledby="deck-mode-title">
        <div className="deck-grid" aria-label="Taste Deck cards">
          {tasteDeckCards.map((card) => (
            <button
              type="button"
              className={`taste-card suit-${card.suit} ${selectedDeckIds.includes(card.id) ? 'selected' : ''}`}
              key={card.id}
              onClick={() => toggleDeckCard(card.id)}
            >
              <span>{card.suit}</span>
              <strong>{card.title}</strong>
              <em>{card.visualCue}</em>
              <small>{card.microcopy}</small>
            </button>
          ))}
        </div>

        <aside className="review-mode-card">
          <p className="eyebrow">Generated review mode</p>
          <h3 id="deck-mode-title">{deckMode.title}</h3>
          <h4>What this deck catches</h4>
          <ul>{deckMode.catches.map((item) => <li key={item}>{item}</li>)}</ul>
          <h4>Deck checklist</h4>
          <ul>{deckMode.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
        </aside>
      </section>

      <section className="microscene-lab" aria-labelledby="microscene-title">
        <div className="microscene-copy">
          <p className="eyebrow">Critique Microscene</p>
          <h2 id="microscene-title">{selectedScene.title}</h2>
          <p>{selectedScene.context}</p>
        </div>
        <div className="microscene-grid">
          <section className="scene-screen bad-screen">
            <span>Bad scene</span>
            <h3>{selectedScene.badScene.title}</h3>
            <p>{selectedScene.badScene.copy}</p>
            <div className="metric-strip">{selectedScene.badScene.metrics.map((metric) => <strong key={metric}>{metric}</strong>)}</div>
            <ul>{selectedScene.badScene.flags.map((flag) => <li key={flag}>{flag}</li>)}</ul>
          </section>
          <section className="scene-screen good-screen">
            <span>Better scene</span>
            <h3>{selectedScene.goodScene.title}</h3>
            <p>{selectedScene.goodScene.copy}</p>
            <div className="action-strip">{selectedScene.goodScene.actions.map((action) => <button type="button" key={action}>{action}</button>)}</div>
            <ul>{selectedScene.goodScene.proof.map((proof) => <li key={proof}>{proof}</li>)}</ul>
          </section>
          <section className="critique-panel">
            <span>Deck critique</span>
            <h3>What the selected cards reveal</h3>
            <ul>{sceneCritique.findings.slice(0, 7).map((finding) => <li key={finding}>{finding}</li>)}</ul>
            <p>{sceneCritique.recommendation}</p>
            <pre>{sceneCritique.nextPrompt}</pre>
          </section>
        </div>
      </section>

      <section className="section-heading" id="atlas">
        <p className="eyebrow">Reference layer</p>
        <h2>The atlas still exists, but it supports the run.</h2>
        <p>Use cards as reference material after the workflow points you to the lens you need.</p>
      </section>

      <section className="atlas-layout compact-atlas">
        <div className="lens-wall" aria-label="Build Lens cards">
          {lenses.map((lens) => (
            <button type="button" className={`lens-card ${activeLens.id === lens.id ? 'active' : ''}`} key={lens.id} onClick={() => setActiveLensId(lens.id)}>
              <span className="category">{categoryLabels[lens.category]}</span>
              <strong>{lens.title}</strong>
              <span>{lens.summary}</span>
              <em>{lens.visual}</em>
            </button>
          ))}
        </div>

        <aside className="detail-panel" aria-labelledby="active-lens-title">
          <span className="category">{categoryLabels[activeLens.category]}</span>
          <h3 id="active-lens-title">{activeLens.title}</h3>
          <p>{activeLens.principle}</p>
          <div className="diagram-line">{activeLens.visual}</div>
          <h4>Checklist</h4>
          <ul>{activeLens.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
          <h4>Related specimens</h4>
          <div className="mini-specimens">
            {relatedSpecimens.map((specimen) => <button type="button" key={specimen.id} onClick={() => setActiveSpecimenId(specimen.id)}>{specimen.title}</button>)}
          </div>
        </aside>
      </section>

      <section className="specimen-studio" aria-labelledby="specimen-title">
        <div className="specimen-tabs" aria-label="Specimen examples">
          {specimens.map((specimen) => <button type="button" key={specimen.id} className={specimen.id === activeSpecimen.id ? 'active' : ''} onClick={() => setActiveSpecimenId(specimen.id)}>{specimen.title}</button>)}
        </div>
        <article className="specimen-detail">
          <div className="specimen-intro">
            <p className="eyebrow">Specimen archive</p>
            <h3 id="specimen-title">{activeSpecimen.title}</h3>
            <p>{activeSpecimen.setup}</p>
          </div>
          <div className="comparison-grid">
            <section className="comparison-card before-card"><span>Before</span><h4>{activeSpecimen.before.title}</h4><p>{activeSpecimen.before.caption}</p><ul>{activeSpecimen.before.bullets.map((item) => <li key={item}>{item}</li>)}</ul></section>
            <section className="comparison-card after-card"><span>After</span><h4>{activeSpecimen.after.title}</h4><p>{activeSpecimen.after.caption}</p><ul>{activeSpecimen.after.bullets.map((item) => <li key={item}>{item}</li>)}</ul></section>
          </div>
          <div className="takeaway-card"><strong>{activeSpecimen.takeaway}</strong><p>{activeSpecimen.exercise}</p></div>
        </article>
      </section>

      <section className="playground" id="playground" aria-labelledby="playground-title">
        <div>
          <p className="eyebrow">Prompt fallback</p>
          <h2 id="playground-title">Generate a classic prompt when you need one.</h2>
          <p>The prompt form stays available, but the primary experience is now the critique run above.</p>
        </div>

        <div className="builder-grid">
          <form className="prompt-form">
            <label>Project<input value={project} onChange={(event) => setProject(event.target.value)} /></label>
            <label>Surface or flow<input value={surface} onChange={(event) => setSurface(event.target.value)} /></label>
            <label>Concern<textarea value={concern} onChange={(event) => setConcern(event.target.value)} /></label>
            <label>Desired outcome<textarea value={desiredOutcome} onChange={(event) => setDesiredOutcome(event.target.value)} /></label>
            <fieldset>
              <legend>Selected lenses</legend>
              {featuredIds.map((id) => {
                const lens = lenses.find((item) => item.id === id)
                if (!lens) return null
                return <label className="check-row" key={id}><input type="checkbox" checked={selectedLensIds.includes(id)} onChange={() => toggleLens(id)} />{lens.title}</label>
              })}
            </fieldset>
          </form>

          <section className="prompt-output" aria-label="Generated prompt">
            <div className="output-header"><span>Generated prompt</span><button type="button" onClick={() => navigator.clipboard?.writeText(generatedPrompt)}>Copy</button></div>
            <pre>{generatedPrompt}</pre>
          </section>
        </div>
      </section>
    </main>
  )
}

export default App
