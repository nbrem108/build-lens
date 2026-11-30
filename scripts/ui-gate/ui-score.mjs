#!/usr/bin/env node
/**
 * ui-score.mjs — deterministic UI/UX scorer.
 *
 * Renders a URL in headless Chromium and measures what can be measured in code:
 * contrast, spacing-scale adherence, type-scale sprawl, palette sprawl, token
 * usage, tap targets, overflow, heading order, a11y labels, and "slop tells"
 * (gradient/blur/shadow density).
 *
 * Zero LLM tokens. Run this BEFORE any vision pass so the model only judges
 * what code genuinely cannot: hierarchy, balance, and whether it looks designed.
 *
 * Usage:
 *   node ui-score.mjs <url> [--viewport 1440x900] [--json out.json]
 *                     [--screenshot shot.png] [--selector "main"]
 *                     [--spacing-base 4] [--full-page]
 *
 * Exit code is always 0 unless the page fails to load — this is a measurement
 * tool, not a gate. The caller decides what score is acceptable.
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { createRequire } from 'module';
import { execSync } from 'child_process';

// Playwright is not a dependency of this skill — resolve it from wherever it
// already exists (CWD repo, a parent dir, the global install, or NODE_PATH).
// This keeps the script runnable from any project without a per-repo install.
// Set PLAYWRIGHT_PATH to point at an install explicitly.
async function loadChromium() {
  const cwd = process.cwd();
  // Walk up from the CWD so a monorepo's hoisted node_modules is found too.
  const ancestors = [];
  for (let dir = cwd, i = 0; i < 6; i++) {
    ancestors.push(`${dir}/node_modules/playwright`);
    const parent = dir.replace(/\/[^/]+$/, '');
    if (!parent || parent === dir) break;
    dir = parent;
  }
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    ...ancestors,
    // Global npm root, so the script works outside any project directory.
    ...(() => {
      try {
        const root = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        return root ? [`${root}/playwright`] : [];
      } catch { return []; }
    })(),
    'playwright',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      const req = createRequire(`${process.cwd()}/`);
      const resolved = c === 'playwright' ? c : req.resolve(c);
      const mod = await import(c === 'playwright' ? 'playwright' : `file://${resolved}`);
      if (mod?.chromium) return mod.chromium;
      if (mod?.default?.chromium) return mod.default.chromium;
    } catch { /* try next */ }
  }
  console.error(
    'ui-score: could not resolve playwright.\n' +
    'Run from a repo that has it installed, or set PLAYWRIGHT_PATH=/abs/path/to/node_modules/playwright'
  );
  process.exit(1);
}

// ── CLI ──────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
  console.log(`Usage: node ui-score.mjs <url> [options]

  --viewport WxH       viewport size (default 1440x900)
  --json PATH          write full JSON report
  --screenshot PATH    save a PNG for the vision pass
  --selector SEL       limit DOM measurement to a subtree (default body)
  --spacing-base N     spacing grid base in px (default 4)
  --full-page          capture full scrollable page in the screenshot
  --timeout MS         navigation timeout (default 30000)
`);
  process.exit(0);
}
const url = argv[0];
const flag = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt;
};
const has = (name) => argv.includes(`--${name}`);

const [vw, vh] = flag('viewport', '1440x900').split('x').map(Number);
const jsonOut = flag('json', null);
const shotOut = flag('screenshot', null);
const selector = flag('selector', 'body');
const spacingBase = Number(flag('spacing-base', '4'));
// Declared information-architecture shape. When set, the shape gate runs and
// becomes a scored blocker axis — a polished screen of the WRONG shape can no
// longer read 10/10. See ui-shape.mjs for why this is not just "has times".
const declaredShape = flag('shape', null);
const timeout = Number(flag('timeout', '30000'));

// ── Measurement, executed in page context ────────────────────────────────────
// Kept as one function so it serializes cleanly into evaluate().
function measure({ rootSel, spacingBase }) {
  const root = document.querySelector(rootSel) || document.body;

  // -- color helpers (sRGB -> relative luminance -> WCAG contrast) --
  const parseColor = (s) => {
    if (!s) return null;
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length < 3 || p.some(Number.isNaN)) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  // Composite a possibly-translucent color over an opaque backdrop.
  const over = (fg, bg) => {
    if (fg.a >= 1) return fg;
    return {
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    };
  };
  // Walk ancestors for the first opaque background — what the eye actually sees.
  // Returns null when an image/gradient backdrop is hit first: contrast against
  // a gradient cannot be computed from computed styles, and an earlier version
  // defaulted to white here, which produced ~139 phantom failures on a dark
  // gradient hero (Linear). Unmeasurable is reported, never scored.
  const effectiveBg = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parseColor(cs.backgroundColor);
      if (c && c.a >= 0.99) return c;
      n = n.parentElement;
    }
    const bodyCs = getComputedStyle(document.body);
    if (bodyCs.backgroundImage && bodyCs.backgroundImage !== 'none') return null;
    const b = parseColor(bodyCs.backgroundColor);
    return b && b.a >= 0.99 ? b : { r: 255, g: 255, b: 255, a: 1 };
  };

  const all = Array.from(root.querySelectorAll('*')).filter((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });

  const findings = [];
  // `count` is the TRUE magnitude; `detail` is truncated for readability, so
  // scoring must not infer extent from detail.length.
  const push = (axis, severity, msg, detail, count) =>
    findings.push({ axis, severity, msg, detail, count: typeof count === 'number' ? count : (Array.isArray(detail) ? detail.length : 1) });

  // ── 1. Contrast (WCAG 2.1 AA: 4.5 normal, 3.0 large) ──
  const contrastFails = [];
  let unmeasurableContrast = 0;
  for (const el of all) {
    const text = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(' ')
      .trim();
    if (!text) continue;
    const cs = getComputedStyle(el);
    const fg = parseColor(cs.color);
    if (!fg) continue;
    const bg = effectiveBg(el);
    if (!bg) { unmeasurableContrast++; continue; }
    const ratio = contrast(over(fg, bg), bg);
    const px = parseFloat(cs.fontSize);
    const bold = Number(cs.fontWeight) >= 700;
    const large = px >= 24 || (px >= 18.66 && bold);
    const need = large ? 3.0 : 4.5;
    if (ratio < need) {
      contrastFails.push({
        text: text.slice(0, 60),
        ratio: Math.round(ratio * 100) / 100,
        need,
        fontSize: px,
        tag: el.tagName.toLowerCase(),
      });
    }
  }
  if (contrastFails.length) {
    const share = contrastFails.length / (all.length || 1);
    push('contrast', share > 0.03 && contrastFails.length > 3 ? 'blocker' : 'should',
      `${contrastFails.length} text node(s) below WCAG AA contrast (${Math.round(share*1000)/10}% of nodes)`,
      contrastFails.slice(0, 12), Math.min(contrastFails.length, 6));
  }

  // ── 2. Spacing-scale adherence ──
  const offScale = {};
  const spacingProps = ['marginTop','marginBottom','marginLeft','marginRight',
                        'paddingTop','paddingBottom','paddingLeft','paddingRight','gap'];
  for (const el of all) {
    const cs = getComputedStyle(el);
    for (const p of spacingProps) {
      const v = parseFloat(cs[p]);
      if (!v || Number.isNaN(v) || v < 2) continue;
      // Sub-pixel layout rounding is not a design decision; ignore near-misses.
      if (Math.abs(v % spacingBase) > 0.5 && Math.abs((v % spacingBase) - spacingBase) > 0.5) {
        offScale[v] = (offScale[v] || 0) + 1;
      }
    }
  }
  const offScaleVals = Object.entries(offScale).sort((a, b) => b[1] - a[1]);
  // A 40-node form and a 2,500-node marketing page cannot share one threshold.
  const spacingBudget = all.length > 800 ? 24 : all.length > 200 ? 14 : 8;
  if (offScaleVals.length > spacingBudget) {
    push('spacing', 'should',
      `${offScaleVals.length} distinct off-grid spacing values (base ${spacingBase}px)`,
      offScaleVals.slice(0, 10).map(([v, c]) => `${v}px ×${c}`), offScaleVals.length - spacingBudget);
  }

  // ── 3. Type-scale sprawl ──
  const sizes = {};
  const families = new Set();
  const weights = new Set();
  for (const el of all) {
    const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const cs = getComputedStyle(el);
    const s = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    sizes[s] = (sizes[s] || 0) + 1;
    families.add(cs.fontFamily.split(',')[0].replace(/["']/g, '').trim());
    weights.add(cs.fontWeight);
  }
  const sizeList = Object.keys(sizes).map(Number).sort((a, b) => a - b);
  const typeBudget = all.length > 800 ? 14 : all.length > 200 ? 10 : 8;
  if (sizeList.length > typeBudget) {
    push('typography', 'should', `${sizeList.length} distinct font sizes (budget ${typeBudget} for this page size)`, sizeList, sizeList.length - typeBudget);
  }
  if (families.size > 2) {
    push('typography', 'should', `${families.size} font families on one screen`, [...families], families.size - 2);
  }

  // ── 4. Palette sprawl ──
  const textColors = {}, bgColors = {};
  for (const el of all) {
    const cs = getComputedStyle(el);
    const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) {
      const c = parseColor(cs.color);
      if (c) { const k = `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`; textColors[k] = (textColors[k] || 0) + 1; }
    }
    const b = parseColor(cs.backgroundColor);
    if (b && b.a > 0.05) { const k = `rgb(${Math.round(b.r)},${Math.round(b.g)},${Math.round(b.b)})`; bgColors[k] = (bgColors[k] || 0) + 1; }
  }
  const colorBudget = all.length > 800 ? 14 : all.length > 200 ? 9 : 6;
  if (Object.keys(textColors).length > colorBudget) {
    push('color', 'should', `${Object.keys(textColors).length} distinct text colors`,
      Object.entries(textColors).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([c,n])=>`${c} ×${n}`),
      Object.keys(textColors).length - colorBudget);
  }
  if (Object.keys(bgColors).length > colorBudget * 2) {
    push('color', 'nit', `${Object.keys(bgColors).length} distinct background colors`, null, 2);
  }

  // ── 5. Slop tells: decoration density ──
  let gradients = 0, blurs = 0, shadows = 0, bigRadius = 0;
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (/gradient/i.test(cs.backgroundImage)) gradients++;
    if (/blur/i.test(cs.backdropFilter) || /blur/i.test(cs.filter)) blurs++;
    if (cs.boxShadow && cs.boxShadow !== 'none') shadows++;
    const r = parseFloat(cs.borderRadius);
    const rect = el.getBoundingClientRect();
    if (r >= 20 && rect.width > 200 && rect.height > 120) bigRadius++;
  }
  // Densities, not counts: Linear/Stripe use 50+ gradients deliberately on large
  // marketing pages. An earlier count-based rule scored both ~2.7/10, i.e. it was
  // measuring page size. Slop is decoration OUT OF PROPORTION to the content.
  const n = all.length || 1;
  const gradDensity = gradients / n;
  const blurDensity = blurs / n;
  const shadowDensity = shadows / n;
  const radiusDensity = bigRadius / n;
  // Each tell is only interesting when it dominates a meaningful share of nodes.
  const tells = [];
  if (gradDensity > 0.06 && gradients > 3) tells.push(`gradients ${Math.round(gradDensity*100)}% of nodes`);
  if (blurDensity > 0.04 && blurs > 2) tells.push(`backdrop-blur ${Math.round(blurDensity*100)}% of nodes`);
  if (shadowDensity > 0.22 && shadows > 8) tells.push(`shadows ${Math.round(shadowDensity*100)}% of nodes`);
  if (radiusDensity > 0.10 && bigRadius > 4) tells.push(`large rounded panels ${Math.round(radiusDensity*100)}% of nodes`);
  if (tells.length >= 2) {
    push('slop', 'should', `decoration density high on ${tells.length} axes`, tells, tells.length);
  } else if (tells.length === 1) {
    push('slop', 'nit', `decoration density high: ${tells[0]}`, tells, 1);
  }

  // ── 6. Tap targets (44px per Apple HIG / 48 per Material) ──
  const smallTargets = [];
  // An inline link inside prose is text, not a control: holding <a> inside a
  // <p>/<li>/<span> to 32px flagged 111 legitimate links on Linear's own site.
  const isInlineInProse = (el) => {
    if (el.tagName !== 'A') return false;
    const cs = getComputedStyle(el);
    if (cs.display !== 'inline' && cs.display !== 'inline-block') return false;
    const p = el.parentElement;
    if (!p) return false;
    if (!/^(P|LI|SPAN|SMALL|TD|DD|DT|FIGCAPTION|BLOCKQUOTE|LABEL|EM|STRONG)$/.test(p.tagName)) return false;
    // Parent carries sibling text around the link -> it reads as prose.
    return (p.innerText || '').trim().length > (el.innerText || '').trim().length;
  };
  for (const el of root.querySelectorAll('a,button,[role="button"],input,select,textarea,[onclick]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (isInlineInProse(el)) continue;
    // A wide-but-short element is a TEXT LINK, not a tap target: Stripe's nav
    // links measure 447x20 and an `||` rule flagged 303 of them. The real
    // fat-finger risk is a control small in BOTH axes (icon buttons), or a
    // genuine <button> that is vertically cramped.
    const bothSmall = r.height < 32 && r.width < 32;
    const crampedButton = el.tagName === 'BUTTON' && r.height < 24;
    if (bothSmall || crampedButton) {
      smallTargets.push({
        tag: el.tagName.toLowerCase(),
        label: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('name') || '').trim().slice(0, 32),
        w: Math.round(r.width), h: Math.round(r.height),
      });
    }
  }
  if (smallTargets.length) {
    push('interaction', smallTargets.length > 4 ? 'should' : 'nit',
      `${smallTargets.length} standalone control(s) under 32px`, smallTargets.slice(0, 10), Math.min(smallTargets.length, 6));
  }

  // ── 7. Heading order ──
  const heads = Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6'))
    .map((h) => ({ level: Number(h.tagName[1]), text: h.innerText.trim().slice(0, 48) }));
  const skips = [];
  for (let i = 1; i < heads.length; i++) {
    if (heads[i].level - heads[i - 1].level > 1) {
      skips.push(`h${heads[i-1].level} -> h${heads[i].level} ("${heads[i].text}")`);
    }
  }
  const h1s = heads.filter((h) => h.level === 1).length;
  if (skips.length) push('hierarchy', 'should', `${skips.length} heading-level skip(s)`, skips, skips.length);
  if (h1s === 0 && heads.length) push('hierarchy', 'should', 'no h1 on the screen', null);
  if (h1s > 1) push('hierarchy', 'nit', `${h1s} h1 elements (one per page is the convention)`, null, 2);

  // ── 8. A11y labels ──
  const a11y = [];
  for (const img of root.querySelectorAll('img')) {
    if (!img.hasAttribute('alt')) a11y.push(`img without alt: ${(img.getAttribute('src')||'').slice(0,48)}`);
  }
  for (const el of root.querySelectorAll('button,a[href]')) {
    const name = (el.innerText || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title');
    if (!name) a11y.push(`${el.tagName.toLowerCase()} with no accessible name`);
  }
  for (const el of root.querySelectorAll('input,select,textarea')) {
    if (el.type === 'hidden') continue;
    const id = el.getAttribute('id');
    const labelled = (id && root.querySelector(`label[for="${id}"]`)) ||
      el.closest('label') || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
    if (!labelled) a11y.push(`unlabeled ${el.tagName.toLowerCase()}${el.getAttribute('name') ? ` [${el.getAttribute('name')}]` : ''}`);
  }
  if (a11y.length) {
    push('a11y', a11y.length > 3 ? 'blocker' : 'should', `${a11y.length} accessibility gap(s)`, a11y.slice(0, 12), Math.min(a11y.length, 6));
  }

  // ── 9. Overflow / layout integrity ──
  const docW = document.documentElement.clientWidth;
  const overflowing = [];
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > docW + 2 || r.right > docW + 8) {
      overflowing.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), w: Math.round(r.width) });
    }
  }
  const hScroll = document.documentElement.scrollWidth > docW + 2;
  if (hScroll) {
    push('layout', 'blocker', `horizontal scroll at ${docW}px (content ${document.documentElement.scrollWidth}px)`,
      overflowing.slice(0, 6), 1);
  }

  // ── 10. Token adherence (hardcoded colors in inline styles) ──
  const inlineColor = [];
  for (const el of root.querySelectorAll('[style]')) {
    const s = el.getAttribute('style') || '';
    if (/#[0-9a-f]{3,8}\b|rgba?\(/i.test(s)) {
      inlineColor.push(`${el.tagName.toLowerCase()}: ${s.slice(0, 56)}`);
    }
  }
  // Animation libraries legitimately write inline colors; judge the share, not
  // the count (61 inline colors on a 2.4k-node page is 2.5%, which is noise).
  const inlineDensity = inlineColor.length / (all.length || 1);
  if (inlineDensity > 0.08 && inlineColor.length > 4) {
    push('tokens', 'should', `${inlineColor.length} inline hardcoded colors (${Math.round(inlineDensity*100)}% of nodes)`,
      inlineColor.slice(0, 8), 3);
  } else if (inlineColor.length > 4) {
    push('tokens', 'nit', `${inlineColor.length} element(s) with hardcoded inline colors`, inlineColor.slice(0, 6), 1);
  }

  return {
    nodeCount: all.length,
    metrics: {
      contrastFailures: contrastFails.length,
      contrastUnmeasurable: unmeasurableContrast,
      offScaleSpacingValues: offScaleVals.length,
      fontSizes: sizeList.length,
      fontFamilies: families.size,
      fontWeights: weights.size,
      textColors: Object.keys(textColors).length,
      bgColors: Object.keys(bgColors).length,
      gradients, blurs, shadows,
      shadowDensity: Math.round(shadowDensity * 1000) / 1000,
      gradientDensity: Math.round(gradDensity * 1000) / 1000,
      largeRadiusPanels: bigRadius,
      smallTapTargets: smallTargets.length,
      headingSkips: skips.length,
      h1Count: h1s,
      a11yGaps: a11y.length,
      horizontalScroll: hScroll,
      inlineHardcodedColors: inlineColor.length,
    },
    findings,
  };
}

// ── Motion measurement ───────────────────────────────────────────────────────
// Runs in the page. Separate from measure() because motion is only meaningful
// when something actually animates: a static page returns present:false and the
// axis is excluded from the average rather than scored 10. Scoring an absent
// axis as perfect would inflate every static page's score and silently break
// the existing calibration (clean 10.0 / Vercel 8.2 / Stripe 6.8 / sloppy 5.1).
//
// Thresholds are Emil Kowalski's (emilkowalski/skills, MIT), not invented here:
// transform+opacity by default, 80-300ms for UI transitions, ease-out for
// enter/exit, and no animation on actions repeated many times a day.
function measureMotion() {
  // Properties whose animation forces layout or paint on every frame.
  const LAYOUT_PROPS = /^(width|height|top|left|right|bottom|margin|padding|border-width|font-size|line-height|flex|grid-template)/;
  const PAINT_PROPS = /^(box-shadow|filter|background-position|border-radius)/;
  const CHEAP = /^(transform|opacity|offset|translate|rotate|scale)/;

  const findings = [];
  const push = (severity, msg, detail, count) =>
    findings.push({ axis: 'motion', severity, msg, detail, count: count ?? (Array.isArray(detail) ? detail.length : 1) });

  // Which properties do named @keyframes actually touch? Cross-origin sheets
  // throw on .cssRules; that is reported as unmeasurable, never scored.
  const keyframeProps = {};
  let reducedMotionHandled = false;
  let unreadableSheets = 0;
  const walk = (rules) => {
    for (const r of rules) {
      try {
        if (r.type === CSSRule.KEYFRAMES_RULE || r.constructor.name === 'CSSKeyframesRule') {
          const props = new Set();
          for (const kf of r.cssRules) {
            for (const p of kf.style) props.add(p);
          }
          keyframeProps[r.name] = [...props];
        } else if (r.media && /prefers-reduced-motion/.test(r.conditionText || r.media.mediaText || '')) {
          reducedMotionHandled = true;
          if (r.cssRules) walk(r.cssRules);
        } else if (r.cssRules) {
          walk(r.cssRules);
        }
      } catch { /* individual rule unreadable */ }
    }
  };
  for (const sheet of document.styleSheets) {
    try { walk(sheet.cssRules); } catch { unreadableSheets++; }
  }

  const animated = [];
  const expensive = [];
  const slow = [];
  const wrongEase = [];
  const infinite = [];
  const seen = new Set();

  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const s = getComputedStyle(el);
    const label = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''}`;

    const durs = (t) => (t || '').split(',').map((x) => {
      const v = x.trim();
      return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : 0;
    });

    // --- transitions ---
    const tProps = (s.transitionProperty || '').split(',').map((x) => x.trim()).filter(Boolean);
    const tDurs = durs(s.transitionDuration);
    const tEase = (s.transitionTimingFunction || '').split(',').map((x) => x.trim());
    tProps.forEach((p, i) => {
      const d = tDurs[i] ?? tDurs[0] ?? 0;
      if (d <= 0 || p === 'none') return;
      animated.push({ el: label, prop: p, ms: Math.round(d), kind: 'transition' });
      const key = `${label}|${p}`;
      if (p === 'all') {
        if (!seen.has(key)) { seen.add(key); expensive.push({ el: label, prop: 'all', ms: Math.round(d), why: 'transition:all animates layout props too' }); }
      } else if (LAYOUT_PROPS.test(p)) {
        if (!seen.has(key)) { seen.add(key); expensive.push({ el: label, prop: p, ms: Math.round(d), why: 'forces layout each frame' }); }
      } else if (PAINT_PROPS.test(p) && d > 0) {
        if (!seen.has(key)) { seen.add(key); expensive.push({ el: label, prop: p, ms: Math.round(d), why: 'repaints each frame' }); }
      }
      if (d > 300) slow.push({ el: label, prop: p, ms: Math.round(d) });
      const ez = tEase[i] ?? tEase[0] ?? '';
      if (/^ease-in$|^linear$/.test(ez) && CHEAP.test(p)) wrongEase.push({ el: label, prop: p, easing: ez });
    });

    // --- keyframe animations ---
    const names = (s.animationName || '').split(',').map((x) => x.trim()).filter((n) => n && n !== 'none');
    const aDurs = durs(s.animationDuration);
    const iters = (s.animationIterationCount || '').split(',').map((x) => x.trim());
    names.forEach((n, i) => {
      const d = aDurs[i] ?? aDurs[0] ?? 0;
      const props = keyframeProps[n] || [];
      for (const p of props) {
        animated.push({ el: label, prop: p, ms: Math.round(d), kind: `@keyframes ${n}` });
        const key = `kf|${label}|${p}`;
        if (LAYOUT_PROPS.test(p) && !seen.has(key)) {
          seen.add(key);
          expensive.push({ el: label, prop: p, ms: Math.round(d), why: `@keyframes ${n} forces layout each frame` });
        }
      }
      if ((iters[i] ?? iters[0]) === 'infinite') infinite.push({ el: label, anim: n });
    });
  }

  const present = animated.length > 0;
  // Density, not raw count. A real app declares hundreds of transitions; Vercel
  // has 6 expensive ones out of 1228 (0.5%) and measures 0 layouts, yet a
  // count-based rule scored it 0/10. Same mistake the slop axis already
  // documents: absolute counts punish big pages for being big.
  const expDensity = animated.length ? expensive.length / animated.length : 0;
  const slowDensity = animated.length ? slow.length / animated.length : 0;
  if (present) {
    if (expensive.length && expDensity > 0.08) {
      push(expDensity > 0.25 ? 'blocker' : 'should',
        `${expensive.length} of ${animated.length} animated declarations (${Math.round(expDensity*100)}%) use layout/paint-triggering properties`,
        expensive.slice(0, 8), Math.min(expensive.length, 8));
    } else if (expensive.length) {
      push('nit', `${expensive.length} of ${animated.length} animated declarations (${Math.round(expDensity*100)}%) use layout/paint-triggering properties`,
        expensive.slice(0, 5), 1);
    }
    if (slow.length && slowDensity > 0.15) {
      push('should', `${slow.length} of ${animated.length} transition(s) longer than 300ms`, slow.slice(0, 6), Math.min(slow.length, 6));
    } else if (slow.length) {
      push('nit', `${slow.length} transition(s) longer than 300ms`, slow.slice(0, 5), 1);
    }
    if (wrongEase.length) {
      push('nit', `${wrongEase.length} enter/exit transition(s) using ease-in or linear (ease-out reads as responsive)`,
        wrongEase.slice(0, 6), Math.min(wrongEase.length, 4));
    }
    if (!reducedMotionHandled) {
      push(unreadableSheets > 0 ? 'nit' : 'should',
        unreadableSheets > 0
          ? `no prefers-reduced-motion found, but ${unreadableSheets} stylesheet(s) were unreadable (cross-origin) so this may be a false positive`
          : 'animations present but no prefers-reduced-motion block in any readable stylesheet',
        null, 2);
    }
    if (infinite.length > 2) {
      push('nit', `${infinite.length} element(s) animating infinitely`, infinite.slice(0, 5), Math.min(infinite.length, 4));
    }
  }

  return {
    present,
    reducedMotionHandled,
    unreadableSheets,
    animatedCount: animated.length,
    expensiveCount: expensive.length,
    slowCount: slow.length,
    infiniteCount: infinite.length,
    samples: animated.slice(0, 12),
    findings,
  };
}

// ── Scoring: findings -> per-axis 0-10 ───────────────────────────────────────
// Magnitude-aware on purpose. An earlier version subtracted a flat amount per
// finding, which scored a deliberately terrible test page at 7/10: one axis
// emits one finding however bad it is, so "3 contrast failures" and "40
// contrast failures" cost the same. Penalty now scales with the evidence count
// carried on each finding, so the score tracks severity AND extent.
const AXES = ['contrast','spacing','typography','color','slop','interaction','hierarchy','a11y','layout','tokens'];
// Scored only when the page actually animates — see measureMotion().
const OPTIONAL_AXES = ['motion', 'shape'];
const BASE = { blocker: 5, should: 2.5, nit: 0.5 };
// Each additional unit of evidence past the first costs this much more.
const PER_UNIT = { blocker: 1.2, should: 0.5, nit: 0.1 };

function scoreAxes(findings, extraAxes = []) {
  const out = {};
  // Optional axes must be seeded too. Seeding only AXES meant a page with
  // *clean* motion (findings: none) left out.motion undefined, and averaging it
  // produced NaN — a perfect score crashing the scorer.
  for (const a of [...AXES, ...extraAxes]) out[a] = 10;
  for (const f of findings) {
    if (!(f.axis in out)) out[f.axis] = 10;
    // Pull the magnitude out of the finding: explicit count, else detail length.
    const n = typeof f.count === 'number'
      ? f.count
      : Array.isArray(f.detail) ? f.detail.length : 1;
    const penalty = (BASE[f.severity] ?? 1) + Math.max(0, n - 1) * (PER_UNIT[f.severity] ?? 0.3);
    out[f.axis] = Math.max(0, Math.round((out[f.axis] - penalty) * 10) / 10);
  }
  return out;
}

(async () => {
  const chromium = await loadChromium();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
  let report;
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout }).catch(async () => {
      // networkidle can hang on pages with long-lived connections; domcontentloaded is enough to measure.
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    });
    await page.waitForTimeout(600); // let fonts/transitions settle

    const raw = await page.evaluate(measure, { rootSel: selector, spacingBase });
    const motion = await page.evaluate(measureMotion);

    // Empirical cost: if anything animates, sample real layout/style work over a
    // 1.5s window via CDP. Static CSS inspection says what *should* be cheap;
    // this says what the browser actually did. transform/opacity animation
    // yields 0 layouts, animating `left` on 60 nodes yields ~120.
    if (motion.present) {
      try {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        const get = (m, n) => (m.metrics.find((x) => x.name === n) || {}).value || 0;
        const before = await cdp.send('Performance.getMetrics');
        await page.waitForTimeout(1500);
        const after = await cdp.send('Performance.getMetrics');
        motion.measured = {
          windowMs: 1500,
          layouts: Math.round(get(after, 'LayoutCount') - get(before, 'LayoutCount')),
          styleRecalcs: Math.round(get(after, 'RecalcStyleCount') - get(before, 'RecalcStyleCount')),
          layoutMs: Math.round((get(after, 'LayoutDuration') - get(before, 'LayoutDuration')) * 1000 * 10) / 10,
          styleMs: Math.round((get(after, 'RecalcStyleDuration') - get(before, 'RecalcStyleDuration')) * 1000 * 10) / 10,
        };
        // Sustained layout during idle animation is the thing Emil's rule exists
        // to prevent. Thresholded well above incidental reflow so a single
        // settling layout does not register.
        const m = motion.measured;
        // The browser is the authority. If almost no layout happened, drop any
        // static "expensive property" finding to a nit: those declarations
        // exist but never actually run (hover-only, hidden, or never triggered).
        if (m.layouts <= 5) {
          for (const f of motion.findings) {
            if (f.severity !== 'nit' && /layout\/paint-triggering/.test(f.msg)) {
              f.severity = 'nit';
              f.count = 1;
              f.msg += ` — but measured only ${m.layouts} layouts in ${m.windowMs}ms, so these are declared and not exercised`;
            }
          }
        }
        if (m.layouts > 20) {
          motion.findings.push({
            axis: 'motion', severity: m.layouts > 60 ? 'blocker' : 'should',
            msg: `${m.layouts} layouts in ${m.windowMs}ms of idle animation (${m.layoutMs + m.styleMs}ms of style+layout work)`,
            detail: m, count: Math.min(Math.ceil(m.layouts / 20), 6),
          });
        }
      } catch (e) {
        motion.measured = { error: e.message };
      }
    }

    // ── shape gate ──────────────────────────────────────────────────────
    // Execution quality and information architecture are different failures.
    // This scorer once rated a dispatch board 10/10 while it was structurally
    // an inbox. Only runs when --shape is declared: an undeclared shape is
    // unknowable, and guessing it would be worse than silence.
    let shapeReport = { declared: null, present: false, findings: [] };
    if (declaredShape) {
      try {
        const { probe, judge } = await import('./ui-shape.mjs?lib=1');
        const sm = await page.evaluate(probe);
        const v = judge(declaredShape, sm);
        shapeReport = { declared: declaredShape, present: true, ok: v.ok, summary: v.summary, signals: v.signals, metrics: sm, findings: [] };
        if (!v.ok) {
          const failed = v.signals.filter((s) => !s.ok);
          shapeReport.findings.push({
            axis: 'shape', severity: 'blocker',
            msg: `declared shape "${declaredShape}" not satisfied — ${v.summary}`,
            detail: failed.map((s) => `${s.name}: ${s.why}`),
            count: Math.max(1, failed.length),
          });
        }
      } catch (e) {
        shapeReport = { declared: declaredShape, present: false, error: e.message, findings: [] };
      }
    }

    const findings = [...raw.findings, ...motion.findings, ...shapeReport.findings];
    // Only average axes that were actually applicable. motion is absent on a
    // static page; scoring it 10 would inflate the total and break calibration.
    const optional = OPTIONAL_AXES.filter((a) => (a === 'motion' ? motion.present : shapeReport.present));
    const scoredAxes = [...AXES, ...optional];
    const axes = scoreAxes(findings, optional);
    const vals = scoredAxes.map((a) => axes[a]);
    let deterministic = Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10;
    // A failed shape gate CAPS the headline score instead of being averaged away.
    // Averaging let a structurally-wrong screen read 9.4/10 — eleven axes diluted
    // the one blocker that mattered. Wrong IA is not a 6% defect; it means the
    // screen is the wrong screen, however well it is built.
    let shapeCapped = false;
    if (shapeReport.present && shapeReport.ok === false) {
      const capped = Math.min(deterministic, 5);
      if (capped < deterministic) { deterministic = capped; shapeCapped = true; }
    }

    report = {
      url,
      viewport: `${vw}x${vh}`,
      scoredAt: new Date().toISOString(),
      deterministicScore: deterministic,
      shapeCapped,
      axes,
      scoredAxes,
      metrics: raw.metrics,
      motion,
      shape: shapeReport,
      nodeCount: raw.nodeCount,
      findings,
      note: 'Deterministic only. Hierarchy/balance/craft still need a vision pass on the screenshot.',
    };

    if (shotOut) {
      await page.screenshot({ path: shotOut, fullPage: has('full-page') });
      report.screenshot = shotOut;
    }
  } finally {
    await browser.close();
  }

  if (jsonOut) {
    // --json may point into a directory that does not exist yet (a per-round
    // climb dir). Create it rather than throwing ENOENT mid-loop.
    mkdirSync(dirname(jsonOut), { recursive: true });
    writeFileSync(jsonOut, JSON.stringify(report, null, 2));
  }

  // Human-readable summary
  console.log(`\nUI Score — ${url}  [${report.viewport}]`);
  console.log('='.repeat(64));
  console.log(`Deterministic score: ${report.deterministicScore}/10   (${report.nodeCount} visible nodes)` + (report.shapeCapped ? `  [CAPPED at 5 — shape gate failed; axis mean was ${Math.round((report.scoredAxes.reduce((s,a)=>s+report.axes[a],0)/report.scoredAxes.length)*10)/10}]` : '') + '\n');
  for (const a of report.scoredAxes) {
    const s = report.axes[a];
    const bar = '#'.repeat(Math.round(s)) + '.'.repeat(10 - Math.round(s));
    console.log(`  ${a.padEnd(12)} ${String(s).padStart(4)}/10  ${bar}`);
  }
  if (report.shape.present) {
    console.log(`\n  shape: declared ${report.shape.declared.toUpperCase()} — ${report.shape.ok ? 'PASS' : 'FAIL'} — ${report.shape.summary}`);
    for (const s of report.shape.signals) console.log(`    [${s.ok ? ' ok ' : 'FAIL'}] ${s.name}: ${s.why}`);
  } else if (report.shape.declared) {
    console.log(`\n  shape: gate could not run (${report.shape.error}) — axis not scored`);
  } else {
    console.log('\n  shape: no --shape declared (axis not scored; IA is unverified)');
  }
  if (report.motion.present) {
    const m = report.motion;
    const meas = m.measured && !m.measured.error
      ? `  measured: ${m.measured.layouts} layouts / ${m.measured.layoutMs + m.measured.styleMs}ms style+layout per ${m.measured.windowMs}ms`
      : '';
    console.log(`\n  motion: ${m.animatedCount} animated declaration(s), ${m.expensiveCount} on expensive properties, reduced-motion ${m.reducedMotionHandled ? 'handled' : 'MISSING'}${meas}`);
  } else {
    console.log('\n  motion: nothing animates on this screen (axis not scored)');
  }

  const order = { blocker: 0, should: 1, nit: 2 };
  const sorted = [...report.findings].sort((a, b) => order[a.severity] - order[b.severity]);
  if (sorted.length) {
    console.log('\nFindings:');
    for (const f of sorted) {
      console.log(`  [${f.severity}] (${f.axis}) ${f.msg}`);
      if (f.detail) {
        const d = Array.isArray(f.detail) ? f.detail : [f.detail];
        for (const x of d.slice(0, 5)) console.log(`      - ${typeof x === 'object' ? JSON.stringify(x) : x}`);
      }
    }
  } else {
    console.log('\nNo deterministic findings.');
  }
  if (jsonOut) console.log(`\nJSON: ${jsonOut}`);
  if (report.screenshot) console.log(`Screenshot: ${report.screenshot}`);
})().catch((e) => {
  console.error('ui-score failed:', e.message);
  process.exit(1);
});
