// Runs the generated plugin against a small stand-in for Figma. Run with: node --test "design/**/*.test.mjs"
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

// Figma refuses a link that has any other key.
const LINK_KEYS = [
  "type",
  "destinationId",
  "navigation",
  "transition",
  "overlayRelativePosition",
  "resetVideoPosition",
  "resetScrollPosition",
  "resetInteractiveComponents",
];

const code = readFileSync(new URL("./code.js", import.meta.url), "utf8");
const { screens: listed } = JSON.parse(
  readFileSync(new URL("../navigation.json", import.meta.url), "utf8"),
);

function fakeFigma() {
  let lastId = 0;
  const make = (type) => ({
    type,
    id: String((lastId += 1)),
    children: [],
    appendChild(child) {
      child.parent = this;
      this.children.push(child);
    },
    resize(width, height) {
      assert.ok(width > 0 && height > 0, `${type} needs a size`);
      Object.assign(this, { width, height });
    },
    async setReactionsAsync(reactions) {
      for (const { actions } of reactions)
        for (const key of Object.keys(actions[0]))
          assert.ok(LINK_KEYS.includes(key), `unknown link key ${key}`);
      this.reactions = reactions;
    },
  });
  const figma = {
    root: { children: [{ name: "Page 1" }] },
    viewport: { scrollAndZoomIntoView() {} },
    listAvailableFontsAsync: async () =>
      ["Regular", "SemiBold", "Bold"].map((style) => ({
        fontName: { family: "Inter", style },
      })),
    loadFontAsync: async () => {},
    setCurrentPageAsync: async () => {},
    createPage() {
      const page = make("PAGE");
      figma.root.children.push(page);
      return page;
    },
    createFrame: () => make("FRAME"),
    createRectangle: () => make("RECTANGLE"),
    createText: () => make("TEXT"),
    createVector: () => make("VECTOR"),
    createPaintStyle: () => ({}),
    createTextStyle: () => ({}),
    createNodeFromSvg(svg) {
      assert.match(svg, /^<svg[^>]* width="[\d.]+"/);
      assert.doesNotMatch(svg, /currentColor|inherit|undefined/);
      return make("FRAME");
    },
    createImage: () => ({ hash: "hash" }),
    base64Decode: (text) => Buffer.from(text, "base64"),
  };
  return figma;
}

async function run(figma) {
  const message = await new Promise((resolve) => {
    vm.runInNewContext(code, {
      figma: { ...figma, closePlugin: resolve },
      console,
      setTimeout,
    });
  });
  return { message, pages: figma.root.children.slice(1) };
}

const first = await run(fakeFigma());
const [, wireframes, screens, goms] = first.pages;
const linksOf = (frame) => frame.children.filter((child) => child.reactions);
const opensOf = (link) => link.reactions[0].actions[0].destinationId;

test("draws every page without an error", () => {
  assert.match(first.message, /^Done/);
  assert.equal(first.pages.length, 4);
});

test("has a wireframe and a final screen for every listed screen", () => {
  for (const { id } of listed) {
    assert.ok(
      wireframes.children.some(({ name }) => name.startsWith(id)),
      `wireframe ${id}`,
    );
    assert.ok(
      screens.children.some(({ name }) => name.startsWith(id)),
      `final screen ${id}`,
    );
  }
});

test("every screen has a way out, and every link opens a frame on the same page", () => {
  const ids = new Set(screens.children.map(({ id }) => id));
  for (const frame of screens.children) {
    assert.ok(linksOf(frame).length > 0, `${frame.name} is a dead end`);
    for (const link of linksOf(frame)) assert.ok(ids.has(opensOf(link)));
  }
});

test("every listed screen can be reached by clicking from the two starting points", () => {
  const byId = new Map(screens.children.map((frame) => [frame.id, frame]));
  const seen = new Set(screens.flowStartingPoints.map(({ nodeId }) => nodeId));
  for (const id of seen)
    linksOf(byId.get(id)).forEach((link) => seen.add(opensOf(link)));
  const reached = [...seen].map((id) => byId.get(id).name);
  for (const { id } of listed)
    assert.ok(
      reached.some((name) => name.startsWith(id)),
      id,
    );
  // States that need a special situation are shown, but no click leads to them.
  const missed = screens.children
    .map(({ name }) => name)
    .filter((name) => !reached.includes(name));
  console.log("Not reached by clicking:", missed.join(", "));
});

test("shows two screens before and after the GOMS evaluation", () => {
  const frames = goms.children.filter(({ type }) => type === "FRAME");
  assert.equal(frames.filter(({ name }) => /before/.test(name)).length, 2);
  assert.equal(frames.filter(({ name }) => /after/.test(name)).length, 2);
});

test("refuses to draw twice in the same file", async () => {
  const figma = fakeFigma();
  await run(figma);
  const { message } = await run(figma);
  assert.match(message, /already in this file/);
});
