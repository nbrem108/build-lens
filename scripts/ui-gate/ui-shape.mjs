#!/usr/bin/env node
/**
 * ui-shape.mjs — does the rendered screen have the right SHAPE for the job?
 *
 * Why this exists
 * ---------------
 * ui-score.mjs measures execution quality: contrast, spacing, token sprawl.
 * It scored a dispatch "shift board" 9.4/10 while the screen was actually an
 * inbox — five stacked tables, 22 rows, zero time axis. Polish was perfect and
 * the information architecture was wrong. No deterministic axis noticed,
 * because every axis measured how well the tables were built, not whether
 * tables were the right primitive.
 *
 * The naive version of this check does not work
 * ---------------------------------------------
 * "Does the page contain times?" passes the inbox: its Needs-attention table
 * had a Time column reading 6:15a, 6:40a, 7:00a — aligned AND monotonic.
 * Time-as-a-column is a data attribute. Time-as-an-axis is a shared scale that
 * exists independently of content. Three signals separate them:
 *
 *   1. PARALLEL TRACKS — two or more lanes positioned against one scale.
 *      A board has plant columns; a list has one column of rows.
 *   2. EMPTY SLOTS — an axis renders positions nothing occupies. A list cannot:
 *      every row exists because a record exists. This is the strongest signal.
 *   3. REGULAR INTERVALS — axis ticks are evenly spaced (30min, 30min, 30min).
 *      Record timestamps are irregular (6:15, 6:40, 7:00, 7:20).
 *
 * A `time` shape needs ordered time labels plus >=2 of those 3 signals.
 *
 * Usage
 *   node ui-shape.mjs <url> --shape time [--viewport 1440x900] [--json out.json]
 *   node ui-shape.mjs <url> --shape list --strict     # non-zero exit on fail
 *
 * Shapes: time | space | list | graph | form | document
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);

// Playwright is not a dependency of this skill — resolve it from wherever it
// already exists (CWD repo, a parent dir, the global install) so the script runs
// from any project without a per-repo install and without a hardcoded path.
// Set PLAYWRIGHT_PATH to point at an install explicitly.
async function loadChromium() {
  const cwd = process.cwd();
  const ancestors = [];
  for (let dir = cwd, i = 0; i < 6; i++) {
    ancestors.push(`${dir}/node_modules/playwright`);
    const parent = dir.replace(/\/[^/]+$/, '');
    if (!parent || parent === dir) break;
    dir = parent;
  }
  const globalRoot = (() => {
    try {
      return execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch { return ''; }
  })();
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    ...ancestors,
    ...(globalRoot ? [`${globalRoot}/playwright`] : []),
    'playwright',
  ].filter(Boolean);
  for (const c of candidates) {
    try { return require(c).chromium; } catch { /* try next */ }
  }
  throw new Error('playwright not resolvable; set PLAYWRIGHT_PATH=/abs/path/to/node_modules/playwright');
}

// Importable as a library by ui-score.mjs: `import('./ui-shape.mjs?lib=1')`.
// Without this guard the CLI body would run on import and exit the host process.
const AS_LIB = import.meta.url.includes('lib=1');

const argv = AS_LIB ? [] : process.argv.slice(2);
if (!AS_LIB && (!argv[0] || argv.includes('--help'))) {
  console.log('usage: ui-shape.mjs <url> --shape time|space|list|graph|form|document [--viewport WxH] [--json f] [--strict]');
  process.exit(argv[0] ? 0 : 1);
}
const url = argv[0];
const flag = (n, d) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const has = (n) => argv.includes(`--${n}`);
const shape = (flag('shape', '') || '').toLowerCase();
const [vw, vh] = flag('viewport', '1440x900').split('x').map(Number);
const jsonOut = flag('json', null);
const strict = has('strict');

const SHAPES = ['time', 'space', 'list', 'graph', 'form', 'document'];
if (!AS_LIB && !SHAPES.includes(shape)) {
  console.error(`--shape must be one of: ${SHAPES.join(' | ')}`);
  process.exit(2);
}

/* ─── in-page measurement ─────────────────────────────────────────────── */
export function probe() {
  const TIME_RE = /^\s*(\d{1,2}):(\d{2})\s*(a|p|am|pm)?\s*$/i;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };

  const all = [...document.querySelectorAll('*')].filter(vis);

  // leaf elements whose own text is a bare time token
  const timeEls = [];
  for (const el of all) {
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim();
    if (!own) continue;
    const m = own.match(TIME_RE);
    if (!m) continue;
    let h = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    const ap = (m[3] || '').toLowerCase();
    if (ap.startsWith('p') && h !== 12) h += 12;
    if (ap.startsWith('a') && h === 12) h = 0;
    const r = el.getBoundingClientRect();
    timeEls.push({ text: own, mins: h * 60 + mm, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  }

  // cluster time elements by shared left edge -> candidate vertical axis
  const clusterBy = (items, key, tol) => {
    const out = [];
    for (const it of items) {
      const g = out.find((c) => Math.abs(c.key - it[key]) <= tol);
      if (g) { g.items.push(it); g.key = (g.key * (g.items.length - 1) + it[key]) / g.items.length; }
      else out.push({ key: it[key], items: [it] });
    }
    return out;
  };

  const vClusters = clusterBy(timeEls, 'x', 28)
    .map((c) => ({ ...c, items: c.items.slice().sort((a, b) => a.y - b.y) }))
    .filter((c) => c.items.length >= 4)
    .sort((a, b) => b.items.length - a.items.length);

  const axis = vClusters[0] || null;
  let axisInfo = null;

  if (axis) {
    const seq = axis.items;
    const monotonic = seq.every((p, i) => i === 0 || p.mins >= seq[i - 1].mins);
    const gaps = seq.slice(1).map((p, i) => p.mins - seq[i].mins).filter((g) => g > 0);
    const uniqGaps = [...new Set(gaps)];
    // regular = one dominant interval covering most steps
    const counts = {};
    for (const g of gaps) counts[g] = (counts[g] || 0) + 1;
    const dom = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const regularity = gaps.length ? (dom ? dom[1] / gaps.length : 0) : 0;

    // row bands from the axis ticks; look right of the axis for lanes
    const axisRight = Math.max(...seq.map((p) => p.x + p.w));
    const bandOf = (y) => {
      let best = -1, bd = 1e9;
      seq.forEach((p, i) => { const d = Math.abs(y - p.y); if (d < bd) { bd = d; best = i; } });
      return bd <= 60 ? best : -1;
    };

    // content cells: leaf-ish elements right of the axis with their own text
    const cells = [];
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.left < axisRight + 2) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (!own) continue;
      const b = bandOf(Math.round(r.top));
      if (b < 0) continue;
      cells.push({ x: Math.round(r.left), band: b });
    }
    const laneClusters = clusterBy(cells, 'x', 90).filter((c) => c.items.length >= 2);
    const lanes = laneClusters.length;

    // empty slots: axis ticks with no content cell in any lane
    const occupied = new Set(cells.map((c) => c.band));
    const emptyBands = seq.map((_, i) => i).filter((i) => !occupied.has(i));

    axisInfo = {
      ticks: seq.length,
      first: seq[0].text,
      last: seq[seq.length - 1].text,
      monotonic,
      intervals: uniqGaps,
      regularity: Math.round(regularity * 100) / 100,
      lanes,
      emptySlots: emptyBands.length,
    };
  }

  // other shape primitives
  const rows = document.querySelectorAll('tbody tr, [role="row"], li').length;
  const tables = document.querySelectorAll('table, [role="table"], [role="grid"]').length;
  const inputs = document.querySelectorAll('input, select, textarea').length;
  const labels = document.querySelectorAll('label').length;
  const svgs = document.querySelectorAll('svg').length;
  const svgEdges = document.querySelectorAll('svg line, svg path, svg polyline').length;
  const canvases = document.querySelectorAll('canvas').length;
  const absPos = all.filter((el) => {
    const p = getComputedStyle(el).position;
    return p === 'absolute' || p === 'fixed';
  }).length;
  const paras = [...document.querySelectorAll('p')].filter((p) => p.textContent.trim().split(/\s+/).length > 25).length;
  const headings = document.querySelectorAll('h1,h2,h3,h4').length;

  return {
    nodeCount: all.length,
    timeTokens: timeEls.length,
    axis: axisInfo,
    rows, tables, inputs, labels, svgs, svgEdges, canvases, absPos, paras, headings,
  };
}

/* ─── verdicts ────────────────────────────────────────────────────────── */
export function judge(shape, m) {
  const signals = [];
  const pass = (name, ok, why) => { signals.push({ name, ok, why }); return ok; };

  if (shape === 'time') {
    const a = m.axis;
    if (!a) {
      return {
        ok: false,
        signals: [{ name: 'time axis present', ok: false, why: `no column of 4+ aligned time labels found (${m.timeTokens} time token(s) on the page, none forming an axis)` }],
        summary: 'no time axis at all — this screen cannot express a schedule',
      };
    }
    const ordered  = pass('ordered axis', a.monotonic && a.ticks >= 4, `${a.ticks} ticks ${a.first}→${a.last}, monotonic=${a.monotonic}`);
    const tracks   = pass('parallel tracks', a.lanes >= 2, `${a.lanes} lane(s) sharing the scale`);
    const empties  = pass('empty slots rendered', a.emptySlots >= 1, `${a.emptySlots} tick(s) with no content — an axis shows unoccupied time, a list cannot`);
    const regular  = pass('regular intervals', a.regularity >= 0.6, `dominant interval covers ${Math.round(a.regularity * 100)}% of steps; intervals seen: ${a.intervals.join(',')}min`);
    const strong = [tracks, empties, regular].filter(Boolean).length;
    const ok = ordered && strong >= 2;
    return {
      ok, signals,
      summary: ok
        ? `time is the structural axis (${strong}/3 structural signals)`
        : ordered
          ? `times are a data COLUMN, not an axis — only ${strong}/3 structural signals. This is a list that mentions time.`
          : 'time labels present but not ordered into an axis',
    };
  }

  if (shape === 'space') {
    const ok = pass('positioned canvas/map', m.canvases > 0 || (m.svgs > 0 && m.absPos > 6), `canvases=${m.canvases} svg=${m.svgs} absolutely-positioned=${m.absPos}`);
    return { ok, signals, summary: ok ? 'spatial surface present' : 'no spatial surface — nothing is positioned by location' };
  }
  if (shape === 'graph') {
    const ok = pass('nodes and edges', m.svgEdges >= 3 || m.canvases > 0, `svg edge primitives=${m.svgEdges} canvases=${m.canvases}`);
    return { ok, signals, summary: ok ? 'graph primitives present' : 'no edges drawn — relationships are not visible' };
  }
  if (shape === 'form') {
    const ok1 = pass('inputs present', m.inputs >= 3, `${m.inputs} input(s)`);
    const ok2 = pass('inputs labelled', m.labels >= Math.ceil(m.inputs * 0.8), `${m.labels} label(s) for ${m.inputs} input(s)`);
    return { ok: ok1 && ok2, signals, summary: ok1 && ok2 ? 'labelled form surface' : 'not a usable form' };
  }
  if (shape === 'document') {
    const ok = pass('prose blocks', m.paras >= 3 && m.headings >= 2, `${m.paras} long paragraph(s), ${m.headings} heading(s)`);
    return { ok, signals, summary: ok ? 'document surface' : 'not prose-shaped' };
  }
  // list
  const ok1 = pass('repeated rows', m.rows >= 5, `${m.rows} row(s)`);
  const ok2 = pass('tabular container', m.tables >= 1, `${m.tables} table/grid container(s)`);
  return { ok: ok1 && ok2, signals, summary: ok1 && ok2 ? 'list surface present' : 'no repeated-row structure' };
}

/* ─── run (CLI only) ──────────────────────────────────────────────────── */
if (!AS_LIB) {
const chromium = await loadChromium();
const browser = await chromium.launch();
let report;
try {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 })
    .catch(() => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }));
  await page.waitForTimeout(500);
  const metrics = await page.evaluate(probe);
  const verdict = judge(shape, metrics);
  report = { url, viewport: `${vw}x${vh}`, declaredShape: shape, ok: verdict.ok, summary: verdict.summary, signals: verdict.signals, metrics, scoredAt: new Date().toISOString() };
} finally {
  await browser.close();
}

if (jsonOut) { mkdirSync(dirname(jsonOut), { recursive: true }); writeFileSync(jsonOut, JSON.stringify(report, null, 2)); }

console.log(`\nShape gate — ${url}  [${report.viewport}]`);
console.log('='.repeat(64));
console.log(`Declared shape: ${shape.toUpperCase()}     ${report.ok ? 'PASS' : 'FAIL'}`);
console.log(`${report.summary}\n`);
for (const s of report.signals) console.log(`  [${s.ok ? ' ok ' : 'FAIL'}] ${s.name.padEnd(24)} ${s.why}`);
if (report.metrics.axis) {
  const a = report.metrics.axis;
  console.log(`\n  axis: ${a.ticks} ticks ${a.first}→${a.last} · ${a.lanes} lane(s) · ${a.emptySlots} empty slot(s) · regularity ${a.regularity}`);
} else {
  console.log(`\n  axis: none detected (${report.metrics.timeTokens} loose time token(s))`);
}
console.log(`\n  page: ${report.metrics.rows} rows, ${report.metrics.tables} table(s), ${report.metrics.inputs} input(s), ${report.metrics.svgs} svg(s), ${report.metrics.canvases} canvas(es)`);
if (jsonOut) console.log(`\nJSON: ${jsonOut}`);

if (strict && !report.ok) process.exit(1);
} // end CLI block
