/**
 * SVG → PNG conversion for clipboard / X share.
 *
 * Uses @resvg/resvg-wasm to keep the package portable (pure JS + WASM, no
 * platform-specific native binary downloads at install time).
 */
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

let wasmInitialized = false;

async function ensureWasm(): Promise<void> {
  if (wasmInitialized) return;
  // index_bg.wasm sits next to the package's JS entry inside node_modules.
  // Resolve via require/import.meta.url so it works from both dev and
  // installed-package layouts.
  const here = dirname(fileURLToPath(import.meta.url));
  // From dist/share/png.js → ../../node_modules/@resvg/resvg-wasm/index_bg.wasm
  // From src/share/png.ts via tsx → ../../node_modules/@resvg/resvg-wasm/index_bg.wasm
  // Both layouts have node_modules two levels up.
  const wasmPath = await locateWasm(here);
  const buf = await readFile(wasmPath);
  await initWasm(buf);
  wasmInitialized = true;
}

async function locateWasm(startDir: string): Promise<string> {
  // Walk up looking for node_modules/@resvg/resvg-wasm/index_bg.wasm
  const { existsSync } = await import("node:fs");
  let cur = startDir;
  for (;;) {
    const candidate = join(cur, "node_modules", "@resvg", "resvg-wasm", "index_bg.wasm");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  throw new Error(
    "Could not locate @resvg/resvg-wasm/index_bg.wasm - package may not be installed correctly.",
  );
}

/**
 * Render an SVG string to a PNG Buffer at the given pixel width
 * (height is derived from the SVG's intrinsic aspect ratio).
 */
export async function svgToPng(svg: string, widthPx = 1600): Promise<Buffer> {
  await ensureWasm();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: widthPx },
    background: "white", // ensure transparent dark-mode SVGs paste with a solid bg
  });
  return Buffer.from(resvg.render().asPng());
}
