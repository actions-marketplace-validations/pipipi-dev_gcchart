/**
 * Shared helpers for preview HTML pages used by the CLI and the sample script.
 * Renders each variant in both light and dark, and builds an interactive page
 * with a Light/Dark toggle and copy-pasteable Markdown snippets.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { aggregate, autoGranularity } from "./aggregate.js";
import { renderSVG } from "./svg/index.js";
import type { ContribSeries, RenderOptions } from "./types.js";

/** Variant-specific overrides. `theme` and `user` are intentionally excluded:
 *  the renderer assigns theme per render pass and user comes from the caller,
 *  so allowing them here would cause silent override / confusion. */
export type VariantOpts = Omit<Partial<RenderOptions>, "theme" | "user" | "period">;

export interface Variant {
  /** Slug used as a base for filenames and section headers. */
  name: string;
  /** Human-readable label shown in the section header. */
  label: string;
  period: number;
  /** Query string fragment that produces this variant when used in `outputs:`. */
  query: string;
  opts: VariantOpts;
}

export const VARIANTS: Variant[] = [
  { name: "default",       label: "Default / 1 year, weekly + total",     period: 365,  query: "",                                opts: {} },
  { name: "clean",         label: "Clean style / 1 year, weekly + total", period: 365,  query: "?style=clean",                    opts: { style: "clean" } },
  { name: "90d-daily",     label: "90 days, daily + total",               period: 90,   query: "?period=90&granularity=day",      opts: {} },
  { name: "2y-weekly",     label: "2 years, weekly + total",              period: 730,  query: "?period=730&granularity=week",    opts: {} },
  { name: "all-monthly",   label: "10 years, monthly",                    period: 3650, query: "?period=3650&granularity=month",  opts: { granularity: "month" } },
  { name: "no-cumulative", label: "Bars only (no total line)",            period: 365,  query: "?cumulative=false",               opts: { cumulative: false } },
  { name: "commits-only",  label: "Commits only",                         period: 365,  query: "?types=commit&cumulative=false",  opts: { types: ["commit"], cumulative: false } },
];

/** Render every variant in both light and dark to outDir. */
export async function renderAllVariants(
  series: ContribSeries,
  outDir: string,
  user: string,
): Promise<void> {
  for (const v of VARIANTS) {
    for (const theme of ["light", "dark"] as const) {
      const file = path.join(outDir, `${v.name}-${theme}.svg`);
      const svg = renderVariant(series, v, theme, user);
      await writeFile(file, svg, "utf8");
      console.log(`wrote ${file} (${(svg.length / 1024).toFixed(1)} KB)`);
    }
  }
}

function renderVariant(
  series: ContribSeries,
  v: Variant,
  theme: "light" | "dark" | "auto",
  user: string,
): string {
  const slicedDaily = series.daily.slice(-v.period);
  const sliced = {
    ...series,
    daily: slicedDaily,
    from: slicedDaily[0]?.date ?? series.from,
    to: slicedDaily[slicedDaily.length - 1]?.date ?? series.to,
  };
  const granularity = v.opts.granularity ?? autoGranularity(v.period);
  const types = v.opts.types ?? ["commit", "pr", "issue", "review"];
  const opts: RenderOptions = {
    period: v.period,
    granularity,
    cumulative: v.opts.cumulative ?? true,
    style: v.opts.style ?? "sketchy",
    theme,
    types,
    user,
  };
  const bucketed = aggregate(sliced, granularity, types);
  return renderSVG(bucketed, opts);
}

/**
 * Build the preview page HTML. urlUser is the GitHub username placeholder used
 * in the copy-paste snippets (e.g. "USER" for sample, the real handle for fetch).
 */
export function buildPreviewHtml(title: string, urlUser: string): string {
  const baseUrl = `https://raw.githubusercontent.com/${urlUser}/${urlUser}/output`;
  const sections = VARIANTS.map((v) => {
    const sep = v.query ? "&" : "?";
    const lightSnippet = `![contributions](${baseUrl}/contributions.svg${v.query}${sep}theme=light)`;
    const darkSnippet  = `![contributions](${baseUrl}/contributions.svg${v.query}${sep}theme=dark)`;
    return `
<section class="variant">
  <h2>${escapeHtml(v.label)}</h2>
  <img class="img-light" src="${v.name}-light.svg" alt="${escapeAttr(v.label)} (light)">
  <img class="img-dark"  src="${v.name}-dark.svg"  alt="${escapeAttr(v.label)} (dark)">
  <div class="snippet">
    <pre><code data-light="${escapeAttr(lightSnippet)}" data-dark="${escapeAttr(darkSnippet)}">${escapeHtml(lightSnippet)}</code></pre>
    <button class="copy-md" type="button">Copy</button>
  </div>
</section>`;
  }).join("\n");

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escapeHtml(title)}</title>
<style>
  :root { --bg:#ffffff; --fg:#1f2328; --muted:#656d76; --border:#d0d7de; --card:#f6f8fa; --accent:#2da44e; }
  body[data-theme="dark"] { --bg:#0d1117; --fg:#e6edf3; --muted:#8b949e; --border:#30363d; --card:#161b22; --accent:#3fb950; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: var(--bg); color: var(--fg); }
  .container { max-width: 980px; margin: 0 auto; padding: 24px; }
  header { position: sticky; top: 0; background: var(--bg); padding: 16px 0; border-bottom: 1px solid var(--border); z-index: 10; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .desc { color: var(--muted); font-size: 13px; margin: 0 0 12px; }
  .toggle { display: inline-flex; gap: 0; border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
  .toggle button { background: var(--bg); color: var(--fg); border: 0; padding: 8px 16px; cursor: pointer; font-size: 13px; }
  .toggle button.active { background: var(--accent); color: #fff; }
  .variant { margin-top: 32px; padding: 20px; background: var(--card); border: 1px solid var(--border); border-radius: 8px; }
  .variant h2 { margin: 0 0 12px; font-size: 15px; }
  .variant img { display: block; width: 100%; max-width: 920px; border: 1px solid var(--border); border-radius: 6px; background: #fff; }
  body[data-theme="light"] .img-dark { display: none; }
  body[data-theme="dark"]  .img-light { display: none; }
  body[data-theme="dark"]  .variant img { background: transparent; }
  .snippet { display: flex; gap: 8px; margin-top: 12px; align-items: stretch; }
  .snippet pre { flex: 1; margin: 0; padding: 10px 12px; background: var(--bg); border: 1px solid var(--border); border-radius: 6px; font-size: 12px; line-height: 1.4; white-space: pre-wrap; word-break: break-all; }
  .snippet code { font-family: ui-monospace, SFMono-Regular, "Menlo", monospace; }
  .copy-md { background: var(--bg); color: var(--fg); border: 1px solid var(--border); border-radius: 6px; padding: 0 14px; cursor: pointer; font-size: 13px; }
  .copy-md:hover { background: var(--card); }
</style>
</head><body data-theme="light">
<div class="container">
  <header>
    <h1>${escapeHtml(title)}</h1>
    <p class="desc">Pick a chart for your profile README or SNS sharing!</p>
    <div class="toggle">
      <button data-set-theme="light" class="active">☀ Light</button>
      <button data-set-theme="dark">☾ Dark</button>
    </div>
  </header>
  ${sections}
</div>
<script>
  const body = document.body;
  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.getAttribute('data-set-theme');
      body.setAttribute('data-theme', t);
      document.querySelectorAll('[data-set-theme]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('code[data-light]').forEach((c) => {
        c.textContent = t === 'dark' ? c.getAttribute('data-dark') : c.getAttribute('data-light');
      });
    });
  });
  function flash(btn, msg) {
    const orig = btn.textContent;
    btn.textContent = msg;
    setTimeout(() => (btn.textContent = orig), 1500);
  }
  // Markdown: copy the visible snippet text (light or dark variant).
  document.querySelectorAll('.copy-md').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.parentElement.querySelector('code');
      try {
        await navigator.clipboard.writeText(code.textContent);
        flash(btn, 'Copied!');
      } catch (e) {
        flash(btn, 'Copy failed');
      }
    });
  });
</script>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
}
function escapeAttr(s: string): string {
  return s.replace(/[&<>"]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"));
}
