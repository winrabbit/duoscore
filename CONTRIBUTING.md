# Contributing to DuoScore

Thanks for taking the time to contribute! DuoScore aims to be a friendly, small, well-tested source-available project. By contributing, you agree that your contributions are licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](https://github.com/the-shop/mitnc).

## Development setup

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

- Run the landing page with `pnpm dev` (Vite, http://localhost:5173).
- Run the documentation site with `pnpm dev:docs` (VitePress, http://localhost:5174/docs/).
- Build packages first before publishing or testing built output (`pnpm build:packages`).

## Project conventions

- **TypeScript strict mode** everywhere; avoid `any` in public APIs.
- **Core stays framework-free and DOM-free** (`core`, `render`, `player` logic, `io` where possible). Framework bindings live in their own packages.
- **Rendering is pure**: `render(score, view)` must return a string and never touch browser globals.
- **Edits go through commands**: new mutations should be `Command` implementations with `do`/`undo` and, where helpful, `mergeWith`/`coalesceKey`.
- **No UI strings in logic**: all user-visible text lives in `packages/editor/src/i18n/en.json` (authoritative) and `zh.json`, or in the landing/docs locale files. Use `t(key, vars?)`.
- **CSS variables**: colours come from `--duoscore-*` tokens; do not hard-code colours in components.
- **No new runtime dependencies** in core/render/player/editor without discussion — the default renderer, synth and i18n are deliberately dependency-free.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(editor): support paste at cursor
fix(player): avoid duplicate loop boundary events
docs(guide): add Vue integration example
test(core): cover tie expansion across measures
```

## Pull requests

1. Fork and branch from `main`.
2. Keep changes focused; add or update tests (Vitest) and documentation when public behaviour changes.
3. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` locally.
4. Fill in the PR template (what/why, screenshots for UI changes, checklist).
5. Add a changeset when touching publishable packages:

```bash
pnpm changeset
```

### Changesets

Every PR that changes a package under `packages/` should include a `.changeset/*.md` file describing the user-facing change. Use `patch` for fixes, `minor` for additive features, `major` for breaking changes (semver pre-1.0 still follows this discipline).

## Good first contributions

- Add a new string or fix a translation in `packages/editor/src/i18n/zh.json`.
- Improve an integration guide example (`apps/docs/integrations/`).
- Add a test case for an edge condition in `packages/*/test/`.
- Add a new language catalogue via `catalogs` and share it with the community.
- Enhance the staff renderer (beams, flag paths, spacing) in `packages/render/src/staff.ts`.

## Language packs and themes

See the dedicated guide: [`apps/docs/contributing/i18n.md`](./apps/docs/contributing/i18n.md) (also rendered on the docs site under _Contributing → Language Packs & Themes_).

## Reporting bugs

Open an issue with:

- a minimal reproduction (JSON score or steps in the live demo),
- expected vs actual behaviour,
- browser/OS and package version.

Security issues: please avoid filing public issues; contact the maintainers privately first.

## Code of conduct

By participating you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
