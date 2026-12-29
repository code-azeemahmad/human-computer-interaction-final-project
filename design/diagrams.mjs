// Site map and user flow. Drawn as SVG for the report and as layers by the Figma plugin.
import { readFileSync } from "node:fs";

const { screens } = JSON.parse(
  readFileSync(new URL("./navigation.json", import.meta.url), "utf8"),
);

const node = (id, kind, x, y, text, w = 200, h = 72) => ({
  id,
  kind,
  x,
  y,
  w,
  h,
  text,
});
const edge = (from, to, label = "", sides = "bt") => ({
  from,
  to,
  label,
  sides,
});

/** Screens from navigation.json, placed by hand. A missing place is an error, not a gap. */
const PLACES = {
  S1: [540, 40],
  S2: [20, 200],
  S3: [280, 200],
  S4: [280, 360],
  S5: [540, 200],
  S6: [800, 200],
  S7: [1060, 200],
};
const BOX = 240;

export const siteMap = {
  title: "Site map",
  width: 1320,
  height: 600,
  nodes: [
    ...screens.map(({ id, name, role }) => {
      if (!PLACES[id]) throw new Error(`No place on the site map for ${id}`);
      return node(id, "screen", ...PLACES[id], `${id} ${name}\n${role}`, BOX);
    }),
    node("d1", "dialog", 540, 360, "Cancel order\ndialog", BOX),
    node("d2", "dialog", 1060, 360, "Do not approve\ndialog", BOX),
    node("d3", "dialog", 1060, 40, "Sign out dialog\nfrom any screen", BOX),
    node(
      "nf",
      "dialog",
      20,
      40,
      "Page not found, not allowed\nlink back to S1",
      BOX,
    ),
    node("key1", "screen", 20, 500, "Screen", 140, 48),
    node("key2", "dialog", 180, 500, "Dialog or message", 180, 48),
  ],
  edges: [
    ...screens
      .filter(({ parent }) => parent)
      .map(({ id, parent }) => edge(parent, id)),
    edge("S5", "d1"),
    edge("S7", "d2"),
    edge("S1", "d3", "", "rl"),
    edge("S1", "nf", "", "lr"),
  ],
};

export const userFlow = {
  title: "User flow: order a prescription medicine",
  width: 1500,
  height: 1090,
  nodes: [
    node("start", "end", 40, 40, "Needs a medicine", 180, 64),
    node("search", "screen", 280, 36, "S1 Shop\nSearch and find it"),
    node("stock", "choice", 560, 20, "In stock?", 180, 104),
    node(
      "other",
      "error",
      820,
      36,
      "S2 Medicine details\nOut of stock: pick another pack",
      260,
    ),
    node("cart", "screen", 550, 180, "S3 Cart\nCheck and continue"),
    node("signed", "choice", 560, 300, "Signed in?", 180, 104),
    node("signin", "screen", 820, 316, "S6 Sign in or\ncreate account", 260),
    node("checkout", "screen", 550, 460, "S4 Checkout\nCheck delivery details"),
    node("needs", "choice", 550, 580, "Prescription\nneeded?", 200, 112),
    node(
      "upload",
      "screen",
      820,
      600,
      "S4 Checkout\nChoose prescription file",
      260,
    ),
    node(
      "file",
      "choice",
      860,
      720,
      "File is JPG, PNG\nor PDF, under 5 MB?",
      180,
      128,
    ),
    node(
      "badfile",
      "error",
      1130,
      744,
      "S4 Checkout\nChoose another file",
      180,
      80,
    ),
    node("place", "screen", 550, 748, "S4 Checkout\nPlace order"),
    node("left", "choice", 550, 860, "Still enough\nstock?", 200, 112),
    node("fix", "error", 280, 880, "S3 Cart\nLower or remove", 200),
    node("sent", "screen", 820, 880, "S5 My orders\nFollow the order", 260),
    node(
      "refusal",
      "choice",
      1130,
      864,
      "Prescription\nrefused on S7?",
      180,
      104,
    ),
    node(
      "refused",
      "error",
      1120,
      1006,
      "S5 Reason shown\nOrder again opens S4",
      200,
      72,
    ),
    node("done", "end", 1370, 884, "Delivered", 110, 64),
  ],
  edges: [
    edge("start", "search", "", "rl"),
    edge("search", "stock", "", "rl"),
    edge("stock", "other", "No", "rl"),
    edge("stock", "cart", "Yes"),
    edge("other", "cart", "", "br"),
    edge("cart", "signed"),
    edge("signed", "signin", "No", "rl"),
    edge("signed", "checkout", "Yes"),
    edge("signin", "checkout", "", "br"),
    edge("checkout", "needs"),
    edge("needs", "upload", "Yes", "rl"),
    edge("needs", "place", "No"),
    edge("upload", "file"),
    edge("file", "badfile", "No", "rl"),
    edge("badfile", "upload", "", "tr"),
    edge("file", "place", "Yes", "lr"),
    edge("place", "left"),
    edge("left", "fix", "No", "lr"),
    edge("fix", "cart", "", "tl"),
    edge("left", "sent", "Yes", "rl"),
    edge("sent", "refusal", "", "rl"),
    edge("refusal", "done", "No", "rl"),
    edge("refusal", "refused", "Yes"),
  ],
};

export const KINDS = {
  screen: { fill: "#EDE8F7", stroke: "#4B2A85", color: "#1D1A2B" },
  dialog: {
    fill: "#FFFFFF",
    stroke: "#7D778F",
    color: "#1D1A2B",
    dashed: true,
  },
  choice: {
    fill: "#FCEBD9",
    stroke: "#8A4308",
    color: "#1D1A2B",
    diamond: true,
  },
  error: { fill: "#FCE6E4", stroke: "#A8201A", color: "#1D1A2B" },
  end: { fill: "#1D1A2B", stroke: "#1D1A2B", color: "#FFFFFF", round: true },
};

const SIDES = {
  t: ({ x, y, w }) => [x + w / 2, y],
  b: ({ x, y, w, h }) => [x + w / 2, y + h],
  l: ({ x, y, h }) => [x, y + h / 2],
  r: ({ x, y, w, h }) => [x + w, y + h / 2],
};
const STUB = 20;

/** Points of a line made of straight pieces, leaving and entering through the given sides. */
export function route({ nodes }, { from, to, sides }) {
  const find = (id) => nodes.find((candidate) => candidate.id === id);
  const [out, into] = sides;
  const [x1, y1] = SIDES[out](find(from));
  const [x2, y2] = SIDES[into](find(to));
  const isUpright = (side) => side === "t" || side === "b";
  if (isUpright(out) && isUpright(into)) {
    const middle = (y1 + y2) / 2;
    return x1 === x2
      ? [
          [x1, y1],
          [x2, y2],
        ]
      : [
          [x1, y1],
          [x1, middle],
          [x2, middle],
          [x2, y2],
        ];
  }
  if (isUpright(out))
    return [
      [x1, y1],
      [x1, y2],
      [x2, y2],
    ];
  if (isUpright(into))
    return [
      [x1, y1],
      [x2, y1],
      [x2, y2],
    ];
  if (out === into) {
    const far = out === "r" ? Math.max(x1, x2) + STUB : Math.min(x1, x2) - STUB;
    return [
      [x1, y1],
      [far, y1],
      [far, y2],
      [x2, y2],
    ];
  }
  const middle = (x1 + x2) / 2;
  return y1 === y2
    ? [
        [x1, y1],
        [x2, y2],
      ]
    : [
        [x1, y1],
        [middle, y1],
        [middle, y2],
        [x2, y2],
      ];
}

function drawNode({ kind, x, y, w, h, text }) {
  const { fill, stroke, color, diamond, dashed, round } = KINDS[kind];
  const look = `fill="${fill}" stroke="${stroke}" stroke-width="2"${dashed ? ' stroke-dasharray="6 5"' : ""}`;
  const shape = diamond
    ? `<path d="M${x + w / 2} ${y}l${w / 2} ${h / 2}l${-w / 2} ${h / 2}l${-w / 2} ${-h / 2}z" ${look}/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round ? h / 2 : 8}" ${look}/>`;
  const lines = text.split("\n");
  const size = diamond ? 14 : 15;
  const words = lines.map(
    (words, index) =>
      `<text x="${x + w / 2}" y="${y + h / 2 + (index - (lines.length - 1) / 2) * 20}" dominant-baseline="central" text-anchor="middle" font-size="${size}" fill="${color}"${index === 0 && !diamond ? ' font-weight="700"' : ""}>${words}</text>`,
  );
  return shape + words.join("");
}

function drawEdge(diagram, line) {
  const points = route(diagram, line);
  const [[x, y], [nextX, nextY]] = points;
  const isSideways = y === nextY;
  const label = line.label
    ? `<text x="${isSideways ? x + Math.sign(nextX - x) * 20 : x + 10}" y="${isSideways ? y - 9 : y + 16}" font-size="14" font-weight="700" fill="#1D1A2B"${isSideways ? ' text-anchor="middle"' : ""}>${line.label}</text>`
    : "";
  return `<polyline points="${points.map((point) => point.join(",")).join(" ")}" fill="none" stroke="#5A556B" stroke-width="2" marker-end="url(#arrow)"/>${label}`;
}

export const toSvg = (diagram) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${diagram.width} ${diagram.height}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l10 5-10 5z" fill="#5A556B"/></marker></defs>${diagram.edges.map((line) => drawEdge(diagram, line)).join("")}${diagram.nodes.map(drawNode).join("")}</svg>`;
