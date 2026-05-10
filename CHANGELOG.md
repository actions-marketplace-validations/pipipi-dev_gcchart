# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.1] - 2026-05-11

### Fixed
- X share PNG now renders chart labels (titles, axis ticks, legend) instead of
  showing only bars. The previous WASM-based renderer silently dropped text
  because it couldn't decode the embedded WOFF font or apply CSS class
  selectors. Switched to `@resvg/resvg-js` (native binding) and re-pack the
  embedded WOFF as OTF on the fly via `opentype.js` so the hand-drawn xkcd
  font is preserved in PNG exports.

## [1.0.0] - 2026-05-10 - Initial release

- **CLI** (`npx gcchart`) - one-shot SVG generation locally, interactive HTML
  preview with copy-pasteable Markdown, and an optional one-prompt share to X
  (PNG copied to clipboard, post composer pre-filled).
- **GitHub Action** - keeps your profile README continuously up to date by
  force-pushing generated SVGs to a dedicated `output` branch on a daily cron.
- **Stacked bar chart** broken down by Commits / PRs / Issues / Reviews, with
  an optional cumulative total line.
- **Two rendering styles** - hand-drawn (default) and `style=clean` formal
  line-drawing.
- **Per-output customization** via query string: `period`, `granularity`,
  `cumulative`, `style`, `theme`, `types`.
- **Auto Light/Dark** via `prefers-color-scheme` in a single SVG; `theme=light`
  / `theme=dark` to force one.
- **Lightweight & self-contained** - a single SVG file, no JS runtime, no
  external assets.
