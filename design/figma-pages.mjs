// Writes the design file as HTML pages. Figma's MCP tool `html_to_figma` turns each .frame into
// editable layers, so the file can be built from the Figma website, without the desktop app.
// Usage: node design/figma-pages.mjs <output folder>   (run `npm run figma` in frontend/ first)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const FONTS = new URL(
  "../frontend/node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/",
  import.meta.url,
);
const INK = "#1D1A2B";
const ARROW = "#5A556B";
const MARGIN = 60;
/** The tool accepts 20 frames per page, so the screens are sent in four parts. */
const SCREEN_PARTS = ["S1 S2", "S3 S4", "S5 S6", "S7 page"];

const code = readFileSync(
  new URL("figma-plugin/code.js", import.meta.url),
  "utf8",
);
const data = JSON.parse(
  code
    .split("\n")[1]
    .replace(/^const DATA = /, "")
    .replace(/;$/, ""),
);

const escape = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const at = ({ x, y, w, h }) =>
  `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;

const frame = (name, width, height, background, content) =>
  `<section class="frame" aria-label="${escape(name)}" style="width:${width}px;height:${height}px;background:${background}">${content.join("")}</section>`;

function rect({ fill, stroke, strokeWidth = 1, radius = 0, dashed, ...box }) {
  const line = stroke
    ? `border:${strokeWidth}px ${dashed ? "dashed" : "solid"} ${stroke};`
    : "";
  return `<div style="${at(box)};${line}border-radius:${radius}px;background:${fill ?? "transparent"}"></div>`;
}

function text({
  x,
  y,
  w,
  h,
  text: words,
  size,
  weight = 400,
  color,
  center,
  underline,
  wraps,
}) {
  const lines = String(words).split("\n").length;
  const isBlock = center || wraps;
  const line = isBlock ? Math.round(size * 1.4) : h;
  const top = center ? y + (h - lines * line) / 2 : y;
  const block = isBlock
    ? `width:${w}px;white-space:pre-wrap;${center ? "text-align:center;" : ""}`
    : "white-space:pre;";
  return `<span style="left:${x}px;top:${top}px;${block}font-size:${size}px;line-height:${line}px;font-weight:${weight};color:${color};${underline ? "text-decoration:underline" : ""}">${escape(words)}</span>`;
}

const picture = (image, box) =>
  `<img alt="" style="${at(box)};object-fit:contain" src="data:image/png;base64,${image}">`;

function layer(item) {
  if (item.type === "text") return text(item);
  if (item.type === "image") return picture(data.images[item.image], item);
  if (item.type === "svg")
    return data.svgs[item.svg].replace("<svg ", `<svg style="${at(item)}" `);
  const { stroke } = item;
  return rect({ ...item, stroke: stroke?.color, strokeWidth: stroke?.width });
}

/** An almost invisible button over each control. Its name says which screen the click opens. */
const clickArea = ({ name, opens, ...box }) =>
  `<button aria-label="${escape(`Click: ${name.slice(0, 40)}, opens ${opens}`)}" style="${at(box)};border:0;background:rgba(255,255,255,.001)"></button>`;

// ---------- Site map and user flow ----------

function arrow({ points, label }) {
  const [x, y] = points.at(-1);
  const [fromX, fromY] = points.at(-2);
  const dx = Math.sign(x - fromX);
  const dy = Math.sign(y - fromY);
  const [backX, backY] = [x - dx * 11, y - dy * 11];
  const head = `${x},${y} ${backX - dy * 6},${backY - dx * 6} ${backX + dy * 6},${backY + dx * 6}`;
  const shapes = `<polyline points="${points.join(" ")}" fill="none" stroke="${ARROW}" stroke-width="2"/><polygon points="${head}" fill="${ARROW}"/>`;
  if (!label) return { shapes, words: "" };
  const [[startX, startY], [nextX, nextY]] = points;
  const isSideways = startY === nextY;
  const words = text({
    x: isSideways ? startX + Math.sign(nextX - startX) * 20 - 20 : startX + 8,
    y: isSideways ? startY - 24 : startY + 6,
    w: 40,
    h: 20,
    text: label,
    size: 14,
    weight: 700,
    color: INK,
    center: isSideways,
  });
  return { shapes, words };
}

function diagramNode(node) {
  const look = data.kinds[node.kind];
  const { x, y, w, h } = node;
  const shape = look.diamond
    ? `<svg style="${at(node)}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polygon points="${w / 2},1 ${w - 1},${h / 2} ${w / 2},${h - 1} 1,${h / 2}" fill="${look.fill}" stroke="${look.stroke}" stroke-width="2"/></svg>`
    : rect({
        ...look,
        x,
        y,
        w,
        h,
        radius: look.round ? h / 2 : 8,
        strokeWidth: 2,
      });
  const weight = look.diamond ? 400 : 600;
  return (
    shape + text({ ...node, size: 14, weight, color: look.color, center: true })
  );
}

function diagram({ title, width, height, nodes, edges }) {
  const down = (y) => y + MARGIN;
  const arrows = edges.map((edge) =>
    arrow({ ...edge, points: edge.points.map(([x, y]) => [x, down(y)]) }),
  );
  const full = height + MARGIN;
  return frame(title, width, full, "#FFFFFF", [
    text({
      x: 20,
      y: 14,
      h: 36,
      text: title,
      size: 26,
      weight: 700,
      color: INK,
    }),
    `<svg style="left:0;top:0" width="${width}" height="${full}" viewBox="0 0 ${width} ${full}">${arrows.map(({ shapes }) => shapes).join("")}</svg>`,
    ...nodes.map((node) => diagramNode({ ...node, y: down(node.y) })),
    ...arrows.map(({ words }) => words),
  ]);
}

// ---------- Design standards ----------

function swatches({ color, radius }) {
  return Object.entries(color).map(([name, { value, use }], index) => {
    const x = 40 + (index % 5) * 250;
    const y = 80 + Math.floor(index / 5) * 150;
    const label = `${name}  ${value}`;
    const soft = color["ink-soft"].value;
    return (
      rect({
        x,
        y,
        w: 230,
        h: 64,
        fill: value,
        stroke: color.line.value,
        radius: radius.control,
      }) +
      text({
        x,
        y: y + 70,
        h: 20,
        text: label,
        size: 14,
        weight: 600,
        color: INK,
      }) +
      text({
        x,
        y: y + 92,
        w: 230,
        h: 40,
        text: use,
        size: 13,
        color: soft,
        wraps: true,
      })
    );
  });
}

function typeSamples({ type }) {
  let y = 596;
  return Object.entries(type).map(([name, { size, line, weight }]) => {
    const sample = `${name}: ${size} / ${line}`;
    const shown = text({
      x: 40,
      y,
      h: line,
      text: sample,
      size,
      weight,
      color: INK,
    });
    y += line + 12;
    return shown;
  });
}

function spacingSamples({ spacing, color }) {
  let x = 40;
  return spacing.map((size) => {
    const shown =
      rect({ x, y: 880, w: size, h: size, fill: color.violet.value }) +
      text({ x, y: 952, h: 20, text: size, size: 14, color: INK });
    x += size + 32;
    return shown;
  });
}

function controls({ color, radius }) {
  const buttons = [
    ["Main action", "violet", "surface"],
    ["Quiet action", "violet-tint", "violet"],
    ["Outline action", "surface", "ink", "field-line"],
    ["Cancel or refuse", "danger", "surface"],
    ["Not available", "line", "ink-soft"],
  ];
  const shown = buttons.map(([label, fill, front, stroke], index) => {
    const box = { x: 40 + index * 190, y: 1050, w: 170, h: 48 };
    const look = {
      size: 16,
      weight: 600,
      color: color[front].value,
      center: true,
    };
    return (
      rect({
        ...box,
        fill: color[fill].value,
        stroke: color[stroke]?.value,
        radius: radius.control,
      }) + text({ ...box, ...look, text: label })
    );
  });
  const field = { x: 1000, y: 1050, w: 280, h: 48, fill: color.surface.value };
  return [
    ...shown,
    text({
      x: 1000,
      y: 1022,
      h: 24,
      text: "Mobile number",
      size: 16,
      weight: 600,
      color: INK,
    }),
    rect({
      ...field,
      stroke: color["field-line"].value,
      radius: radius.control,
    }),
    text({
      x: 1016,
      y: 1062,
      h: 24,
      text: "03001234567",
      size: 16,
      color: INK,
    }),
  ];
}

function standards(tokens) {
  const heading = (words, y) =>
    text({ x: 40, y, h: 32, text: words, size: 22, weight: 700, color: INK });
  return frame("Design standards", 1320, 1180, tokens.color.surface.value, [
    heading("Colours", 30),
    ...swatches(tokens),
    heading("Text", 550),
    ...typeSamples(tokens),
    heading("Spacing in pixels", 830),
    ...spacingSamples(tokens),
    heading("Buttons and fields", 980),
    ...controls(tokens),
  ]);
}

// ---------- Wireframes, screens, GOMS ----------

function wireframeItem({ kind, text: words, ...box }) {
  const look = data.looks[kind];
  const { x, y, w, h } = box;
  if (kind === "line") return rect({ x, y, w, h: 1, fill: look.stroke });
  const shapes = look.fill ? rect({ ...look, ...box }) : "";
  const cross = look.cross
    ? `<svg style="${at(box)}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="${look.stroke}"/></svg>`
    : "";
  const tick = look.box
    ? rect({
        x,
        y: y + 2,
        w: look.box,
        h: look.box,
        fill: "#ffffff",
        stroke: look.color,
      })
    : "";
  const inset = look.inset ?? 0;
  const label = words
    ? text({
        ...look,
        x: x + inset,
        y,
        w: w - inset,
        h,
        text: words,
        weight: look.bold ? 700 : 400,
      })
    : "";
  return shapes + cross + tick + label;
}

const wireframe = ({ id, name, items }) =>
  frame(
    `${id} ${name} (wireframe)`,
    1440,
    900,
    "#FFFFFF",
    items.map(wireframeItem),
  );

const screen = ({ name, width, height, background, layers, clicks }) =>
  frame(name, width, height, background, [
    ...layers.map(layer),
    ...clicks.map(clickArea),
  ]);

/** Before and after side by side. Before is a screenshot, because that version is gone. */
function comparison({ title, before, after }) {
  const now = data.screens.find(({ name }) => name === after);
  const right = before.width + MARGIN * 2;
  const move = (item) => ({ ...item, x: item.x + right, y: item.y + MARGIN });
  const heading = (x, words) =>
    text({ x, y: 10, h: 40, text: words, size: 28, weight: 700, color: INK });
  const size = [
    right + now.width,
    Math.max(before.height, now.height) + MARGIN,
  ];
  return frame(`GOMS: ${title.after}`, ...size, "#FFFFFF", [
    heading(0, `Before: ${title.before}`),
    heading(right, `After: ${title.after}`),
    picture(data.images[before.image], {
      x: 0,
      y: MARGIN,
      w: before.width,
      h: before.height,
    }),
    rect({
      x: right,
      y: MARGIN,
      w: now.width,
      h: now.height,
      fill: now.background,
    }),
    ...now.layers.map((item) => layer(move(item))),
  ]);
}

// ---------- Pages ----------

function page(frames) {
  const file = readdirSync(FONTS).find((name) =>
    name.endsWith("latin-wght-normal.woff2"),
  );
  const font = readFileSync(new URL(file, FONTS)).toString("base64");
  const family = data.tokens.font.family;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:200 800}
body{margin:0;font-family:"${family}"}
.frame{position:relative;overflow:hidden;margin-bottom:40px}
.frame>*{position:absolute;box-sizing:border-box;margin:0}
</style></head><body>${frames.join("\n")}</body></html>`;
}

const parts = SCREEN_PARTS.map((ids) =>
  data.screens.filter(({ name }) =>
    ids.split(" ").includes(name.split("-")[0]),
  ),
);
const pages = {
  plan: [diagram(data.siteMap), diagram(data.userFlow), standards(data.tokens)],
  wireframes: data.wireframes.map(wireframe),
  goms: data.comparison.map(comparison),
  ...Object.fromEntries(
    parts.map((part, index) => [`screens-${index + 1}`, part.map(screen)]),
  ),
};

const [folder] = process.argv.slice(2);
if (!folder)
  throw new Error("Usage: node design/figma-pages.mjs <output folder>");
mkdirSync(folder, { recursive: true });
for (const [name, frames] of Object.entries(pages)) {
  writeFileSync(`${folder}/${name}.html`, page(frames));
  console.log(`${name}: ${frames.length} frames`);
}
