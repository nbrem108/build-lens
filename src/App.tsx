import { useMemo, useState } from 'react'
import './App.css'
import { buildLensPrompt, getFeaturedLensIds, lenses, type Lens } from './lens'
import { getSpecimensForLens, specimens } from './specimens'
import { buildDeckReviewMode, critiqueMicroscene, microscene, tasteDeckCards } from './tasteDeck'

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
  const [selectedDeckIds, setSelectedDeckIds] = useState<string[]>([
    'honest-empty-states',
    'state-ownership',
    'proof-contract',
  ])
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
  const relatedSpecimens = getSpecimensForLens(activeLens.id)
  const featuredIds = useMemo(() => getFeaturedLensIds(), [])
  const generatedPrompt = buildLensPrompt({ project, surface, concern, desiredOutcome, lensIds: selectedLensIds })
  const deckMode = buildDeckReviewMode(selectedDeckIds)
  const selectedScene = microscene[0]
  const sceneCritique = critiqueMicroscene(selectedScene.id, selectedDeckIds)

  function toggleLens(id: string) {
    setSelectedLensIds((current) =>
      current.includes(id) ? current.filter((lensId) => lensId !== id) : [...current, id],
    )
  }

  function toggleDeckCard(id: string) {
    setSelectedDeckIds((current) =>
      current.includes(id) ? current.filter((cardId) => cardId !== id) : [...current, id],
    )
  }

  return (
    <main className="app-shell">
      <section className="hero-panel" aria-labelledby="hero-title">
        <div className="nav-pill">Build Lens · visual atlas MVP</div>
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Prompts, patterns, taste, proof</p>
            <h1 id="hero-title">A visual field guide for product builders.</h1>
            <p className="hero-lede">
              Explore reusable lenses from YouTube learning, frontend system design, UI crispness, agent
              workflows, and product-readiness reviews. Select a few and generate a useful prompt for the
              surface you are building right now.
            </p>
            <div className="hero-actions">
              <a href="#taste-deck" className="button primary">Build a taste deck</a>
              <a href="#specimens" className="button ghost">Study specimens</a>
            </div>
          </div>
          <div className="specimen-stack" aria-label="Example lens cards">
            <div className="specimen-card card-one">Video → principle → prompt</div>
            <div className="specimen-card card-two">Empty state → honest next action</div>
            <div className="specimen-card card-three">Implemented → proof → verdict</div>
          </div>
        </div>
      </section>

      <section className="section-heading" id="taste-deck">
        <p className="eyebrow">Taste Deck</p>
        <h2>Stack judgment cards and watch the review mode change.</h2>
        <p>
          This is the playground move: each card catches a different kind of product slop. Select cards,
          inspect the generated review mode, then apply it to a flawed UI microscene.
        </p>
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
            <div className="metric-strip">
              {selectedScene.badScene.metrics.map((metric) => <strong key={metric}>{metric}</strong>)}
            </div>
            <ul>{selectedScene.badScene.flags.map((flag) => <li key={flag}>{flag}</li>)}</ul>
          </section>
          <section className="scene-screen good-screen">
            <span>Better scene</span>
            <h3>{selectedScene.goodScene.title}</h3>
            <p>{selectedScene.goodScene.copy}</p>
            <div className="action-strip">
              {selectedScene.goodScene.actions.map((action) => <button type="button" key={action}>{action}</button>)}
            </div>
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
        <p className="eyebrow">Atlas wall</p>
        <h2>Reusable lenses, displayed like design specimens.</h2>
        <p>Click a card to inspect the idea, checklist, prompt moves, and where it should be applied.</p>
      </section>

      <section className="atlas-layout">
        <div className="lens-wall" aria-label="Build Lens cards">
          {lenses.map((lens) => (
            <button
              type="button"
              className={`lens-card ${activeLens.id === lens.id ? 'active' : ''}`}
              key={lens.id}
              onClick={() => setActiveLensId(lens.id)}
            >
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
          <h4>Use when</h4>
          <ul>{activeLens.useWhen.map((item) => <li key={item}>{item}</li>)}</ul>
          <h4>Checklist</h4>
          <ul>{activeLens.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
          <h4>Related specimens</h4>
          <div className="mini-specimens">
            {relatedSpecimens.map((specimen) => (
              <button type="button" key={specimen.id} onClick={() => setActiveSpecimenId(specimen.id)}>
                {specimen.title}
              </button>
            ))}
          </div>
        </aside>
      </section>

      <section className="section-heading" id="specimens">
        <p className="eyebrow">Specimen studio</p>
        <h2>Make the knowledge visible with before/after studies.</h2>
        <p>Each specimen turns an abstract prompt lesson into a teachable product judgment exercise.</p>
      </section>

      <section className="specimen-studio" aria-labelledby="specimen-title">
        <div className="specimen-tabs" aria-label="Specimen examples">
          {specimens.map((specimen) => (
            <button
              type="button"
              key={specimen.id}
              className={specimen.id === activeSpecimen.id ? 'active' : ''}
              onClick={() => setActiveSpecimenId(specimen.id)}
            >
              {specimen.title}
            </button>
          ))}
        </div>
        <article className="specimen-detail">
          <div className="specimen-intro">
            <p className="eyebrow">Before / after lens</p>
            <h3 id="specimen-title">{activeSpecimen.title}</h3>
            <p>{activeSpecimen.setup}</p>
          </div>
          <div className="comparison-grid">
            <section className="comparison-card before-card">
              <span>Before</span>
              <h4>{activeSpecimen.before.title}</h4>
              <p>{activeSpecimen.before.caption}</p>
              <ul>{activeSpecimen.before.bullets.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
            <section className="comparison-card after-card">
              <span>After</span>
              <h4>{activeSpecimen.after.title}</h4>
              <p>{activeSpecimen.after.caption}</p>
              <ul>{activeSpecimen.after.bullets.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          </div>
          <div className="takeaway-card">
            <strong>{activeSpecimen.takeaway}</strong>
            <p>{activeSpecimen.exercise}</p>
          </div>
        </article>
      </section>

      <section className="playground" id="playground" aria-labelledby="playground-title">
        <div>
          <p className="eyebrow">Try this lens</p>
          <h2 id="playground-title">Generate a prompt from selected lenses.</h2>
          <p>
            This is intentionally local and lightweight: select lenses, describe the product surface, then
            copy the generated review/build prompt into Cursor, Claude Code, Codex, Hermes, or ChatGPT.
          </p>
        </div>

        <div className="builder-grid">
          <form className="prompt-form">
            <label>
              Project
              <input value={project} onChange={(event) => setProject(event.target.value)} />
            </label>
            <label>
              Surface or flow
              <input value={surface} onChange={(event) => setSurface(event.target.value)} />
            </label>
            <label>
              Concern
              <textarea value={concern} onChange={(event) => setConcern(event.target.value)} />
            </label>
            <label>
              Desired outcome
              <textarea value={desiredOutcome} onChange={(event) => setDesiredOutcome(event.target.value)} />
            </label>
            <fieldset>
              <legend>Selected lenses</legend>
              {featuredIds.map((id) => {
                const lens = lenses.find((item) => item.id === id)
                if (!lens) return null
                return (
                  <label className="check-row" key={id}>
                    <input
                      type="checkbox"
                      checked={selectedLensIds.includes(id)}
                      onChange={() => toggleLens(id)}
                    />
                    {lens.title}
                  </label>
                )
              })}
            </fieldset>
          </form>

          <section className="prompt-output" aria-label="Generated prompt">
            <div className="output-header">
              <span>Generated prompt</span>
              <button type="button" onClick={() => navigator.clipboard?.writeText(generatedPrompt)}>
                Copy
              </button>
            </div>
            <pre>{generatedPrompt}</pre>
          </section>
        </div>
      </section>
    </main>
  )
}

export default App
