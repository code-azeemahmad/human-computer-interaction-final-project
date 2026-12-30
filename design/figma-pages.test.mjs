// Checks the HTML pages that become the Figma file. Run with: node --test "design/**/*.test.mjs"
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const MAX_FRAMES_PER_PAGE = 20;

function writePages() {
  const folder = mkdtempSync(join(tmpdir(), "figma-pages-"));
  try {
    const script = fileURLToPath(new URL("figma-pages.mjs", import.meta.url));
    execFileSync(process.execPath, [script, folder]);
    return readdirSync(folder).map((name) => ({
      name,
      html: readFileSync(join(folder, name), "utf8"),
    }));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

const pages = writePages();
const framesIn = ({ html }) =>
  [...html.matchAll(/<section class="frame" aria-label="([^"]+)"/g)].map(
    ([, name]) => name,
  );

test("no page has more frames than Figma accepts", () => {
  for (const page of pages) {
    const count = framesIn(page).length;
    assert.ok(
      count > 0 && count <= MAX_FRAMES_PER_PAGE,
      `${page.name}: ${count}`,
    );
  }
});

test("every click area opens a screen that is in the file", () => {
  const screens = pages.filter(({ name }) => name.startsWith("screens-"));
  const names = new Set(screens.flatMap(framesIn));
  const targets = screens.flatMap(({ html }) =>
    [...html.matchAll(/aria-label="Click: [^"]*, opens ([^"]+)"/g)].map(
      ([, target]) => target,
    ),
  );
  assert.ok(targets.length > 0);
  for (const target of targets) assert.ok(names.has(target), target);
});

test("screens S1 to S7 each have a wireframe and a final screen", () => {
  const all = pages.flatMap(framesIn);
  for (const id of ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]) {
    assert.ok(
      all.some((name) => name.startsWith(`${id} `)),
      `${id} wireframe`,
    );
    assert.ok(
      all.some((name) => name.startsWith(`${id}-`)),
      `${id} screen`,
    );
  }
});
