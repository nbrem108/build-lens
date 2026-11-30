# Vendored UI gate

These three scripts are **copies**, not originals. They live here so CI and a
fresh agent worktree can run the gate without a Hermes skills directory.

| File | Source skill |
|---|---|
| `ui-score.mjs` | `ui-hill-climbing/scripts/ui-score.mjs` |
| `ui-shape.mjs` | `ui-hill-climbing/scripts/ui-shape.mjs` |
| `ui-gate.mjs` | `orca-ui-gate-bot/scripts/ui-gate.mjs` |

Vendored 2026-11-30. `ui-score.mjs` imports `./ui-shape.mjs?lib=1` at runtime,
so the two must stay side by side.

## Why vendored

The gate needs to run in three places: locally, in GitHub Actions, and inside an
agent worktree. Only the first has `~/.hermes/skills`. Pulling the scripts from a
private repo at CI time would mean a deploy key; pulling them from the public
skill archive would make two of my own repos circularly dependent. A copy is the
boring option that works everywhere.

**The tradeoff is drift.** These will fall behind the skill. Re-copy when the
skill changes:

```bash
cp ~/.hermes/skills/software-development/ui-hill-climbing/scripts/ui-{score,shape}.mjs \
   ~/.hermes/skills/software-development/orca-ui-gate-bot/scripts/ui-gate.mjs \
   scripts/ui-gate/
```

Do not edit these files here. Fix the skill, then re-copy, so every other repo
gets the same fix.

## Running it

```bash
npm run ui-gate                  # build, serve, score, compare to baseline
npm run ui-gate -- --skip-build  # reuse an existing dist/
npm run ui-gate -- --update-baseline
```

Config is `.ui-gate.json` at the repo root. Baseline is `.ui-gate-baseline.json`
and is committed on purpose — it is the contract the gate compares against, so
it cannot be per-machine.

Exit codes: `0` pass, `1` regressed or below floor, `2` the gate could not run
(build broke, server never came up). **Exit 2 is never a pass.**
