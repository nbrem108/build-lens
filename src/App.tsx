import { useMemo, useState } from 'react'
import './App.css'
import { buildLensPrompt, getFeaturedLensIds, lenses, type Lens } from './lens'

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
  const featuredIds = useMemo(() => getFeaturedLensIds(), [])
  const generatedPrompt = buildLensPrompt({ project, surface, concern, desiredOutcome, lensIds: selectedLensIds })

  function toggleLens(id: string) {
    setSelectedLensIds((current) =>
      current.includes(id) ? current.filter((lensId) => lensId !== id) : [...current, id],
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
              <a href="#atlas" className="button primary">Explore the atlas</a>
              <a href="#playground" className="button ghost">Try this lens</a>
            </div>
          </div>
          <div className="specimen-stack" aria-label="Example lens cards">
            <div className="specimen-card card-one">Video → principle → prompt</div>
            <div className="specimen-card card-two">Empty state → honest next action</div>
            <div className="specimen-card card-three">Implemented → proof → verdict</div>
          </div>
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
          <h4>Prompt moves</h4>
          <ul>{activeLens.promptMoves.map((item) => <li key={item}>{item}</li>)}</ul>
        </aside>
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
