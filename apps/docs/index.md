---
layout: home

hero:
  name: DuoScore
  text: One score. Two notations.
  tagline: A source-available TypeScript score editor with native staff and jianpu views, audio-clock playback, drag-to-loop practice, and a one-script embeddable Web Component. Licensed MITNC-1.0 (NO CLAUDE).
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Live demo
      link: https://duoscore.codists.space
    - theme: alt
      text: npm · @duoscore/editor
      link: https://www.npmjs.com/package/@duoscore/editor

features:
  - title: Single data model
    details: Staff and jianpu are two renderers over the same Score object. Transposition, cursor movement and section looping are implemented once.
  - title: Pure SVG rendering
    details: render(score, view) returns an SVG string with no framework dependency — it works in the browser and in SSR.
  - title: Zero-drift playback
    details: Note events are scheduled against AudioContext time with a 200ms lookahead; the highlight cursor reads the same clock.
  - title: Frame any workflow
    details: Keyboard-first jianpu entry, dotted durations, ties, rests, per-note lyrics, undo/redo, copy/paste and loop selection.
  - title: Bilingual and themed
    details: English and Chinese out of the box with browser detection and localStorage memory; light/dark themes driven by CSS variables.
  - title: Embed anywhere
    details: Use @duoscore/editor from npm in React, Vue or vanilla JS, or load @duoscore/embed from a CDN and drop in a custom element.
  - title: MITNC-1.0 · NO CLAUDE
    details: Source-available under the MIT + NO CLAUDE License. MIT-style permissions for everyone except Anthropic, PBC, Claude/Claude Code, and related crawlers, models and training pipelines.
  - title: AI-agent ready
    details: Headless core/io/render APIs, a documented Web Component API, stable data-action selectors and AGENTS.md instructions let coding agents author and automate scores safely.
---
