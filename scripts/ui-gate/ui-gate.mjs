#!/usr/bin/env node
/**
 * ui-gate.mjs — unattended UI quality gate for an Orca bot.
 *
 * Wraps ui-hill-climbing's ui-score.mjs into something a bot can run with no
 * human in the loop: build the repo, serve it, score every declared route,
 * capture screenshots, compare against a committed baseline, and exit non-zero
 * when the UI regressed or fell below the floor.
 *
 * It deliberately produces TWO things, because a bot's self-report is not
 * evidence:
 *   1. a markdown report with real numbers
 *   2. PNG screenshots on disk, so a human judges the render, not the number
 *
 * Config: .ui-gate.json in the repo root (see --init).
 *
 * Usage:
 *   node ui-gate.mjs --repo /path/to/repo [--out /tmp/ui-gate]
 *                    [--update-baseline] [--skip-build] [--json]
 *   node ui-gate.mjs --repo /path/to/repo --init
 *
 * Exit codes:
 *   0  gate passed
 *   1  gate failed (below floor, or regressed beyond tolerance)
 *   2  harness error (build failed, server never came up, scorer crashed)
 *
 * Exit 2 is distinct on purpose: "the gate could not run" must never be
 * reported as "the UI is fine".
 */

import { spawn, execFileSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));
const EXIT_OK = 0, EXIT_GATE = 1, EXIT_HARNESS = 2;

// ---------------------------------------------------------------- args

function parseArgs(argv) {
  const a = { out: null, repo: process.cwd(), updateBaseline: false, skipBuild: false, json: false, init: false };
  for (let i = 2; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--repo') a.repo = argv[++i];
    else if (t === '--out') a.out = argv[++i];
    else if (t === '--update-baseline') a.updateBaseline = true;
    else if (t === '--skip-build') a.skipBuild = true;
    else if (t === '--json') a.json = true;
    else if (t === '--init') a.init = true;
    else if (t === '--help' || t === '-h') { usage(); process.exit(0); }
  }
  a.repo = resolve(a.repo);
  a.out = a.out ? resolve(a.out) : join(a.repo, '.ui-gate-out');
  return a;
}

function usage() {
  console.log(`ui-gate.mjs --repo <dir> [--out <dir>] [--update-baseline] [--skip-build] [--json] [--init]`);
}

const DEFAULT_CONFIG = {
  build: 'npm run build',
  serve: 'npx vite preview --port {PORT} --strictPort',
  port: 4317,
  baseUrl: 'http://localhost:{PORT}/',
  readyTimeoutMs: 60000,
  viewport: '1440x900',
  // floor = reject anything below this. regressionTolerance = allowed drop vs baseline.
  floor: 7.5,
  regressionTolerance: 0.3,
  // shape: one of time|space|list|graph|form|document, or null to skip the IA gate.
  // A WRONG shape caps the score at 5, so null is safer than a guess.
  routes: [{ name: 'home', path: '', shape: null }],
  baseline: '.ui-gate-baseline.json',
};

// ---------------------------------------------------------------- helpers

function log(...m) { console.error('[ui-gate]', ...m); }

function loadConfig(repo) {
  const p = join(repo, '.ui-gate.json');
  if (!existsSync(p)) {
    throw new Error(`no .ui-gate.json in ${repo} — run with --init to write a starter config`);
  }
  const cfg = { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync(p, 'utf8')) };
  if (!Array.isArray(cfg.routes) || cfg.routes.length === 0) {
    throw new Error('.ui-gate.json: "routes" must be a non-empty array');
  }
  const SHAPES = ['time', 'space', 'list', 'graph', 'form', 'document'];
  for (const r of cfg.routes) {
    if (r.shape != null && !SHAPES.includes(r.shape)) {
      throw new Error(`route "${r.name}": shape "${r.shape}" is not one of ${SHAPES.join('|')}`);
    }
  }
  return cfg;
}

function sub(s, port) { return String(s).replaceAll('{PORT}', String(port)); }

/** Resolve ui-score.mjs: sibling skill checkout, env override, or same tree. */
function resolveScorer() {
  const candidates = [
    process.env.UI_SCORE_PATH,
    join(HERE, '..', '..', 'ui-hill-climbing', 'scripts', 'ui-score.mjs'),
    join(HERE, 'ui-score.mjs'),
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return resolve(c);
  throw new Error(`cannot find ui-score.mjs (looked in: ${candidates.join(', ')}). Set UI_SCORE_PATH.`);
}

async function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status > 0 && res.status < 500) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

// ---------------------------------------------------------------- main

async function main() {
  const args = parseArgs(process.argv);

  if (args.init) {
    const p = join(args.repo, '.ui-gate.json');
    if (existsSync(p)) { log(`${p} already exists, not overwriting`); return EXIT_HARNESS; }
    writeFileSync(p, JSON.stringify(DEFAULT_CONFIG, null, 2) + '\n');
    log(`wrote ${p} — edit routes/floor, then re-run without --init`);
    return EXIT_OK;
  }

  const cfg = loadConfig(args.repo);
  const scorer = resolveScorer();
  mkdirSync(args.out, { recursive: true });
  log(`repo=${args.repo}`);
  log(`scorer=${scorer}`);

  // --- build -----------------------------------------------------------
  if (!args.skipBuild && cfg.build) {
    log(`building: ${cfg.build}`);
    try {
      execFileSync('bash', ['-lc', cfg.build], {
        cwd: args.repo,
        stdio: args.json ? ['ignore', 2, 2] : 'inherit',
      });
    } catch {
      log('BUILD FAILED — gate cannot run');
      return EXIT_HARNESS;
    }
  }

  // --- serve -----------------------------------------------------------
  const port = cfg.port;
  const serveCmd = sub(cfg.serve, port);
  const baseUrl = sub(cfg.baseUrl, port);
  log(`serving: ${serveCmd}`);
  const server = spawn('bash', ['-lc', serveCmd], {
    cwd: args.repo, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });

  const killServer = () => {
    try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ }
  };

  let exitCode = EXIT_OK;
  try {
    const up = await waitForServer(baseUrl, cfg.readyTimeoutMs);
    if (!up) {
      log(`server never answered ${baseUrl} within ${cfg.readyTimeoutMs}ms`);
      log(serverLog.slice(-1500));
      return EXIT_HARNESS;
    }
    log(`server ready at ${baseUrl}`);

    // --- score each route ----------------------------------------------
    const results = [];
    for (const route of cfg.routes) {
      const url = baseUrl.replace(/\/$/, '/') + String(route.path || '').replace(/^\//, '');
      const jsonPath = join(args.out, `${route.name}.json`);
      const shotPath = join(args.out, `${route.name}.png`);
      const argv = [scorer, url, '--viewport', cfg.viewport, '--json', jsonPath, '--screenshot', shotPath];
      if (route.shape) argv.push('--shape', route.shape);
      log(`scoring ${route.name}: ${url}${route.shape ? ` (shape=${route.shape})` : ''}`);
      try {
        // In --json mode the scorer's human-readable output must NOT reach
        // stdout, or the caller cannot parse our JSON. Route it to stderr (fd 2).
        execFileSync('node', argv, {
          cwd: args.repo,
          stdio: args.json ? ['ignore', 2, 2] : 'inherit',
        });
      } catch {
        log(`scorer crashed on route "${route.name}"`);
        return EXIT_HARNESS;
      }
      if (!existsSync(jsonPath)) { log(`scorer produced no JSON for "${route.name}"`); return EXIT_HARNESS; }
      const parsed = JSON.parse(readFileSync(jsonPath, 'utf8'));
      // NOTE: the field is deterministicScore, NOT score. Reading `score`
      // yields undefined and every comparison silently passes.
      const score = parsed.deterministicScore;
      if (typeof score !== 'number') { log(`no deterministicScore for "${route.name}"`); return EXIT_HARNESS; }
      results.push({
        name: route.name, url, shape: route.shape ?? null, score,
        shapeCapped: Boolean(parsed.shapeCapped),
        axes: parsed.axes || {},
        findings: parsed.findings || [],
        screenshot: shotPath, json: jsonPath,
      });
    }

    // --- compare to baseline --------------------------------------------
    const baselinePath = join(args.repo, cfg.baseline);
    const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : null;

    const verdicts = results.map((r) => {
      const prev = baseline?.routes?.[r.name]?.score ?? null;
      const delta = prev == null ? null : Number((r.score - prev).toFixed(2));
      const reasons = [];
      if (r.shapeCapped) reasons.push(`shape gate failed (declared "${r.shape}") — score capped at 5`);
      if (r.score < cfg.floor) reasons.push(`${r.score} below floor ${cfg.floor}`);
      if (delta != null && delta < -cfg.regressionTolerance) {
        reasons.push(`regressed ${delta} vs baseline ${prev} (tolerance -${cfg.regressionTolerance})`);
      }
      return { ...r, previous: prev, delta, pass: reasons.length === 0, reasons };
    });

    const passed = verdicts.every((v) => v.pass);
    exitCode = passed ? EXIT_OK : EXIT_GATE;

    // --- report ----------------------------------------------------------
    const report = renderReport(verdicts, cfg, passed, baseline);
    const reportPath = join(args.out, 'report.md');
    writeFileSync(reportPath, report);

    if (args.updateBaseline) {
      const next = {
        updatedAt: new Date().toISOString(),
        floor: cfg.floor,
        routes: Object.fromEntries(verdicts.map((v) => [v.name, { score: v.score, shape: v.shape }])),
      };
      writeFileSync(baselinePath, JSON.stringify(next, null, 2) + '\n');
      log(`baseline updated: ${baselinePath}`);
    }

    if (args.json) {
      console.log(JSON.stringify({ ok: passed, exitCode, report: reportPath, routes: verdicts.map(
        ({ name, url, score, previous, delta, pass, reasons, screenshot }) =>
          ({ name, url, score, previous, delta, pass, reasons, screenshot }) ) }, null, 2));
    } else {
      console.log(report);
    }
    log(passed ? 'GATE PASS' : 'GATE FAIL');
    log(`report:      ${reportPath}`);
    for (const v of verdicts) log(`screenshot:  ${v.screenshot}`);
    return exitCode;
  } finally {
    killServer();
  }
}

function findingText(f) {
  // ui-score.mjs findings are {axis, severity, msg, detail, count} where detail
  // is an array of objects or primitives. JSON.stringify-ing it wholesale gives
  // "[object Object]" soup, so summarise instead.
  const msg = f.msg || f.message || '(no message)';
  const d = f.detail;
  if (d == null) return msg;
  const items = Array.isArray(d) ? d : [d];
  if (items.length === 0) return msg;
  const sample = items.slice(0, 3).map((it) => {
    if (it == null) return String(it);
    if (typeof it !== 'object') return String(it);
    if (it.text != null && it.ratio != null) return `"${it.text}" ${it.ratio}:1 (needs ${it.need})`;
    if (it.el != null && it.prop != null) return `${it.el} ${it.prop}`;
    const [k, v] = Object.entries(it)[0] ?? [];
    return k == null ? JSON.stringify(it) : `${k}=${v}`;
  });
  const more = items.length > 3 ? ` +${items.length - 3} more` : '';
  return `${msg} — ${sample.join('; ')}${more}`;
}

function renderReport(verdicts, cfg, passed, baseline) {
  const L = [];
  L.push(`# UI gate — ${passed ? 'PASS' : 'FAIL'}`);
  L.push('');
  L.push(`Floor ${cfg.floor} · regression tolerance -${cfg.regressionTolerance} · viewport ${cfg.viewport}`);
  if (baseline?.updatedAt) L.push(`Baseline recorded ${baseline.updatedAt}`);
  L.push('');
  L.push('| Route | Score | Baseline | Delta | Verdict |');
  L.push('|---|---|---|---|---|');
  for (const v of verdicts) {
    const d = v.delta == null ? '—' : (v.delta > 0 ? `+${v.delta}` : `${v.delta}`);
    L.push(`| ${v.name} | ${v.score} | ${v.previous ?? '—'} | ${d} | ${v.pass ? 'pass' : '**fail**'} |`);
  }
  L.push('');
  for (const v of verdicts) {
    L.push(`## ${v.name}`);
    L.push('');
    L.push(`\`${v.url}\``);
    L.push('');
    if (!v.pass) { for (const r of v.reasons) L.push(`- **FAIL:** ${r}`); L.push(''); }
    const axes = Object.entries(v.axes).sort((a, b) => a[1] - b[1]);
    if (axes.length) {
      L.push(`Weakest axes: ${axes.slice(0, 3).map(([k, s]) => `\`${k}\` ${s}`).join(' · ')}`);
      L.push('');
    }
    const blockers = v.findings.filter((f) => f.severity === 'blocker');
    const shoulds = v.findings.filter((f) => f.severity === 'should');
    if (blockers.length) { L.push(`**${blockers.length} blocker(s):**`); for (const f of blockers.slice(0, 6)) L.push(`- \`${f.axis}\` ${findingText(f)}`); L.push(''); }
    if (shoulds.length) { L.push(`**${shoulds.length} should-fix:**`); for (const f of shoulds.slice(0, 6)) L.push(`- \`${f.axis}\` ${findingText(f)}`); L.push(''); }
    L.push(`Screenshot: \`${v.screenshot}\``);
    L.push('');
  }
  L.push('---');
  L.push('');
  L.push('Deterministic axes only. **Look at the screenshots** — a 10/10 deterministic');
  L.push('score with bad composition is a known, expected outcome of this scorer.');
  return L.join('\n');
}

main()
  .then((code) => process.exit(code))
  .catch((err) => { log('HARNESS ERROR:', err.message); process.exit(EXIT_HARNESS); });
