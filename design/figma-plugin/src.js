// Draws the design file from DATA, which `npm run figma` puts in front of this code.
// Pages: 1 site map, user flow and standards. 2 wireframes. 3 clickable final screens.
// 4 the two screens that changed after the GOMS evaluation.

const GAP = 120;
const PAGES = {
  plan: "1 Site map, flow and standards",
  wireframes: "2 Wireframes",
  screens: "3 Final screens (clickable)",
  goms: "4 GOMS before and after",
};
const FAMILIES = [
  "Atkinson Hyperlegible Next",
  "Atkinson Hyperlegible",
  "Inter",
];
const STYLE_NAMES = {
  regular: ["Regular"],
  semibold: ["SemiBold", "Semi Bold", "Bold"],
  bold: ["Bold"],
};

const fonts = {};

async function loadFonts() {
  const available = (await figma.listAvailableFontsAsync()).map(
    (font) => font.fontName,
  );
  const family = FAMILIES.find((name) =>
    available.some((font) => font.family === name),
  );
  if (!family)
    throw new Error("None of the fonts are available: " + FAMILIES.join(", "));
  for (const [weight, names] of Object.entries(STYLE_NAMES)) {
    const style = names.find((name) =>
      available.some((font) => font.family === family && font.style === name),
    );
    fonts[weight] = { family, style: style || "Regular" };
    await figma.loadFontAsync(fonts[weight]);
  }
  return family;
}

function fontFor(weight) {
  if (weight >= 700) return fonts.bold;
  return weight >= 600 ? fonts.semibold : fonts.regular;
}

/** Reads #rrggbb, rgb() and rgba(). */
function toPaint(color) {
  if (color.startsWith("#")) {
    const part = (at) => parseInt(color.slice(at, at + 2), 16) / 255;
    return { type: "SOLID", color: { r: part(1), g: part(3), b: part(5) } };
  }
  const [r, g, b, opacity = 1] = color.match(/[\d.]+/g).map(Number);
  return {
    type: "SOLID",
    color: { r: r / 255, g: g / 255, b: b / 255 },
    opacity,
  };
}

function place(node, parent, x, y, name) {
  parent.appendChild(node);
  node.x = x;
  node.y = y;
  if (name) node.name = name;
  return node;
}

function addFrame(parent, name, x, y, width, height, background) {
  const frame = figma.createFrame();
  frame.resize(width, height);
  frame.fills = [toPaint(background)];
  frame.clipsContent = true;
  return place(frame, parent, x, y, name);
}

function addRect(
  parent,
  { x, y, w, h, fill, stroke, strokeWidth = 1, radius = 0, dashed },
  name,
) {
  const rect = figma.createRectangle();
  rect.resize(Math.max(w, 0.1), Math.max(h, 0.1));
  rect.fills = fill ? [toPaint(fill)] : [];
  if (stroke) {
    rect.strokes = [toPaint(stroke)];
    rect.strokeWeight = strokeWidth;
    rect.strokeAlign = "INSIDE";
    if (dashed) rect.dashPattern = [6, 5];
  }
  rect.cornerRadius = radius;
  return place(rect, parent, x, y, name);
}

/** Text in a box of fixed height, so a small font difference never moves its neighbours. */
function addText(
  parent,
  { x, y, w, h, text, size, weight = 400, color, center, underline, wraps },
) {
  const node = figma.createText();
  node.fontName = fontFor(weight);
  node.fontSize = size;
  node.fills = [toPaint(color)];
  node.characters = text;
  if (underline) node.textDecoration = "UNDERLINE";
  if (center || wraps) {
    node.textAutoResize = "NONE";
    node.resize(w, h);
    if (center) node.textAlignHorizontal = "CENTER";
    if (center) node.textAlignVertical = "CENTER";
  } else {
    node.lineHeight = { unit: "PIXELS", value: h };
  }
  return place(node, parent, x, y, text.slice(0, 40).replace(/\n/g, " "));
}

/** A line or shape from points. Points are made relative, because Figma measures from the node. */
function addPath(parent, points, { stroke, fill, dashed, width = 2 }, name) {
  const left = Math.min(...points.map(([x]) => x));
  const top = Math.min(...points.map(([, y]) => y));
  const path = points
    .map(([x, y], at) => `${at ? "L" : "M"} ${x - left} ${y - top}`)
    .join(" ");
  const vector = figma.createVector();
  vector.vectorPaths = [
    { windingRule: fill ? "NONZERO" : "NONE", data: fill ? path + " Z" : path },
  ];
  vector.fills = fill ? [toPaint(fill)] : [];
  vector.strokes = stroke ? [toPaint(stroke)] : [];
  vector.strokeWeight = width;
  if (dashed) vector.dashPattern = [6, 5];
  return place(vector, parent, left, top, name);
}

// ---------- Page 1: site map, user flow, standards ----------

function drawArrow(frame, { points, label }) {
  const line = "#5A556B";
  addPath(frame, points, { stroke: line }, "Arrow");
  const [x, y] = points[points.length - 1];
  const [fromX, fromY] = points[points.length - 2];
  const dx = Math.sign(x - fromX);
  const dy = Math.sign(y - fromY);
  const back = [x - dx * 11, y - dy * 11];
  const wings = [
    [back[0] - dy * 6, back[1] - dx * 6],
    [back[0] + dy * 6, back[1] + dx * 6],
  ];
  addPath(frame, [[x, y], ...wings], { fill: line }, "Arrow head");
  if (!label) return;
  const [[startX, startY], [nextX, nextY]] = points;
  const isSideways = startY === nextY;
  const labelX = isSideways
    ? startX + Math.sign(nextX - startX) * 20 - 20
    : startX + 8;
  addText(frame, {
    x: labelX,
    y: isSideways ? startY - 24 : startY + 6,
    w: 40,
    h: 20,
    text: label,
    size: 14,
    weight: 700,
    color: "#1D1A2B",
    center: isSideways,
  });
}

function drawDiagram(page, diagram, x, y) {
  const frame = addFrame(
    page,
    diagram.title,
    x,
    y,
    diagram.width,
    diagram.height + 60,
    "#FFFFFF",
  );
  addText(frame, {
    x: 20,
    y: 14,
    w: 900,
    h: 36,
    text: diagram.title,
    size: 26,
    weight: 700,
    color: "#1D1A2B",
  });
  const move = ([px, py]) => [px, py + 60];
  diagram.edges.forEach((edge) =>
    drawArrow(frame, { ...edge, points: edge.points.map(move) }),
  );
  for (const node of diagram.nodes) {
    const look = DATA.kinds[node.kind];
    const top = node.y + 60;
    const { x: left, w, h } = node;
    if (look.diamond) {
      const corners = [
        [left + w / 2, top],
        [left + w, top + h / 2],
        [left + w / 2, top + h],
        [left, top + h / 2],
      ];
      addPath(frame, corners, look, node.text);
    } else {
      const radius = look.round ? h / 2 : 8;
      addRect(
        frame,
        { ...look, x: left, y: top, w, h, radius, strokeWidth: 2 },
        node.text,
      );
    }
    addText(frame, {
      x: left,
      y: top,
      w,
      h,
      text: node.text,
      size: 14,
      weight: look.diamond ? 400 : 600,
      color: look.color,
      center: true,
    });
  }
  return frame;
}

function drawStandards(page, x, y) {
  const { color, type, spacing, radius } = DATA.tokens;
  const ink = color.ink.value;
  const frame = addFrame(
    page,
    "Design standards",
    x,
    y,
    1320,
    1180,
    color.surface.value,
  );
  const heading = (text, top) =>
    addText(frame, {
      x: 40,
      y: top,
      w: 600,
      h: 32,
      text,
      size: 22,
      weight: 700,
      color: ink,
    });

  heading("Colours", 30);
  Object.entries(color).forEach(([name, { value, use }], index) => {
    const left = 40 + (index % 5) * 250;
    const top = 80 + Math.floor(index / 5) * 150;
    addRect(
      frame,
      {
        x: left,
        y: top,
        w: 230,
        h: 64,
        fill: value,
        stroke: color.line.value,
        radius: radius.control,
      },
      name,
    );
    addText(frame, {
      x: left,
      y: top + 70,
      w: 230,
      h: 20,
      text: `${name}  ${value}`,
      size: 14,
      weight: 600,
      color: ink,
    });
    addText(frame, {
      x: left,
      y: top + 90,
      w: 230,
      h: 40,
      text: use,
      size: 13,
      color: color["ink-soft"].value,
      wraps: true,
    });
    const style = figma.createPaintStyle();
    style.name = `Gentian/${name}`;
    style.paints = [toPaint(value)];
  });

  heading("Text", 550);
  let top = 596;
  for (const [name, { size, line, weight }] of Object.entries(type)) {
    addText(frame, {
      x: 40,
      y: top,
      w: 700,
      h: line,
      text: `${name}: ${size} / ${line}`,
      size,
      weight,
      color: ink,
    });
    const style = figma.createTextStyle();
    style.name = `Gentian/${name}`;
    style.fontName = fontFor(weight);
    style.fontSize = size;
    style.lineHeight = { unit: "PIXELS", value: line };
    top += line + 12;
  }

  heading("Spacing in pixels", 830);
  let left = 40;
  for (const size of spacing) {
    addRect(
      frame,
      { x: left, y: 880, w: size, h: size, fill: color.gentian.value },
      `Space ${size}`,
    );
    addText(frame, {
      x: left,
      y: 952,
      w: 40,
      h: 20,
      text: String(size),
      size: 14,
      color: ink,
    });
    left += size + 32;
  }

  heading("Buttons and fields", 1000);
  const buttons = [
    ["Main action", color.gentian.value, color.surface.value, null],
    ["Quiet action", color["gentian-tint"].value, color.gentian.value, null],
    ["Outline action", color.surface.value, ink, color["field-line"].value],
    ["Cancel or refuse", color.danger.value, color.surface.value, null],
    ["Not available", color.line.value, color["ink-soft"].value, null],
  ];
  buttons.forEach(([label, fill, textColor, stroke], index) => {
    const at = { x: 40 + index * 190, y: 1050, w: 170, h: 48 };
    addRect(frame, { ...at, fill, stroke, radius: radius.control }, label);
    addText(frame, {
      ...at,
      text: label,
      size: 16,
      weight: 600,
      color: textColor,
      center: true,
    });
  });
  addText(frame, {
    x: 1000,
    y: 1022,
    w: 260,
    h: 24,
    text: "Mobile number",
    size: 16,
    weight: 600,
    color: ink,
  });
  addRect(
    frame,
    {
      x: 1000,
      y: 1050,
      w: 280,
      h: 48,
      fill: color.surface.value,
      stroke: color["field-line"].value,
      radius: radius.control,
    },
    "Field",
  );
  addText(frame, {
    x: 1016,
    y: 1062,
    w: 240,
    h: 24,
    text: "03001234567",
    size: 16,
    color: ink,
  });
  return frame;
}

// ---------- Page 2: wireframes ----------

function drawWireframe(page, { id, name, items }, x, y) {
  const frame = addFrame(
    page,
    `${id} ${name} (wireframe)`,
    x,
    y,
    1440,
    900,
    "#FFFFFF",
  );
  for (const { kind, x: left, y: top, w, h, text } of items) {
    const look = DATA.looks[kind];
    const line = { stroke: look.stroke, width: 1 };
    if (kind === "line") {
      addPath(
        frame,
        [
          [left, top],
          [left + w, top],
        ],
        line,
        "Line",
      );
      continue;
    }
    if (look.fill)
      addRect(frame, { ...look, x: left, y: top, w, h }, text || kind);
    if (look.cross) {
      addPath(
        frame,
        [
          [left, top],
          [left + w, top + h],
        ],
        line,
        "Picture",
      );
      addPath(
        frame,
        [
          [left + w, top],
          [left, top + h],
        ],
        line,
        "Picture",
      );
    }
    if (look.box)
      addRect(
        frame,
        { x: left, y: top + 2, w: look.box, h: look.box, stroke: look.color },
        "Box",
      );
    if (!text) continue;
    const inset = look.inset || 0;
    const box = { x: left + inset, y: top, w: w - inset, h };
    addText(frame, {
      ...box,
      text,
      size: look.size,
      weight: look.bold ? 700 : 400,
      color: look.color,
      center: look.center,
    });
  }
}

// ---------- Page 3: final screens ----------

function addLayer(frame, layer) {
  if (layer.type === "rect") {
    const { stroke } = layer;
    addRect(
      frame,
      {
        ...layer,
        stroke: stroke && stroke.color,
        strokeWidth: stroke ? stroke.width : 0,
      },
      "Box",
    );
  } else if (layer.type === "text") {
    addText(frame, layer);
  } else if (layer.type === "svg") {
    const drawing = figma.createNodeFromSvg(DATA.svgs[layer.svg]);
    place(drawing, frame, layer.x, layer.y, "Drawing");
  } else {
    const image = figma.createImage(
      figma.base64Decode(DATA.images[layer.image]),
    );
    const rect = addRect(frame, layer, "Picture");
    rect.fills = [{ type: "IMAGE", imageHash: image.hash, scaleMode: "FIT" }];
  }
}

async function addLinks(frame, clicks, frames) {
  for (const { x, y, w, h, name, opens } of clicks) {
    const area = addRect(
      frame,
      { x, y, w, h },
      `Click: ${name.slice(0, 40)}, opens ${opens}`,
    );
    // An empty fill would let the click pass through.
    area.fills = [
      { type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 0.001 },
    ];
    await area.setReactionsAsync([
      {
        trigger: { type: "ON_CLICK" },
        actions: [
          {
            type: "NODE",
            destinationId: frames[opens].id,
            navigation: "NAVIGATE",
            transition: null,
            resetScrollPosition: true,
          },
        ],
      },
    ]);
  }
}

async function drawScreens(page) {
  const frames = {};
  const rows = {};
  for (const screen of DATA.screens) {
    const row = screen.name.split("-")[0];
    rows[row] = rows[row] || [];
    rows[row].push(screen);
  }
  let y = 0;
  for (const screens of Object.values(rows)) {
    let x = 0;
    for (const screen of screens) {
      const frame = addFrame(
        page,
        screen.name,
        x,
        y,
        screen.width,
        screen.height,
        screen.background,
      );
      screen.layers.forEach((layer) => addLayer(frame, layer));
      frames[screen.name] = frame;
      x += screen.width + GAP;
    }
    y += Math.max(...screens.map(({ height }) => height)) + GAP * 2;
    // Lets Figma draw and stay responsive between rows.
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  for (const { name, clicks } of DATA.screens)
    await addLinks(frames[name], clicks, frames);
  page.flowStartingPoints = [
    { nodeId: frames["S1-shop"].id, name: "Customer: start at the shop" },
    { nodeId: frames["S7-review"].id, name: "Pharmacist: start at the review" },
  ];
}

// ---------- Page 4: GOMS before and after ----------

function drawComparison(page) {
  const ink = DATA.tokens.color.ink.value;
  const titleHeight = 120;
  let y = 0;
  for (const { title, before, after } of DATA.comparison) {
    const screen = DATA.screens.find(({ name }) => name === after);
    const height = Math.max(before.height, screen.height);
    const heading = { y, w: 1400, h: 40, size: 28, weight: 700, color: ink };
    addText(page, { ...heading, x: 0, text: `Before: ${title.before}` });
    const afterX = before.width + GAP;
    addText(page, { ...heading, x: afterX, text: `After: ${title.after}` });
    const picture = { type: "image", x: 0, y: 0, w: before.width };
    const old = addFrame(
      page,
      before.name,
      0,
      y + titleHeight / 2,
      before.width,
      before.height,
      screen.background,
    );
    addLayer(old, { ...picture, h: before.height, image: before.image });
    const { width, background, layers } = screen;
    const top = y + titleHeight / 2;
    const now = addFrame(
      page,
      `${after} (after)`,
      afterX,
      top,
      width,
      screen.height,
      background,
    );
    layers.forEach((layer) => addLayer(now, layer));
    y += height + titleHeight + GAP;
  }
}

// ---------- Start ----------

function addPage(name) {
  const page = figma.createPage();
  page.name = name;
  return page;
}

async function main() {
  const existing = figma.root.children.map((page) => page.name);
  if (Object.values(PAGES).some((name) => existing.includes(name))) {
    return "These pages are already in this file. Run the plugin in a new, empty design file.";
  }
  const family = await loadFonts();

  const plan = addPage(PAGES.plan);
  await figma.setCurrentPageAsync(plan);
  drawDiagram(plan, DATA.siteMap, 0, 0);
  drawDiagram(plan, DATA.userFlow, 0, DATA.siteMap.height + 60 + GAP);
  drawStandards(plan, DATA.userFlow.width + GAP, 0);

  const wireframes = addPage(PAGES.wireframes);
  await figma.setCurrentPageAsync(wireframes);
  DATA.wireframes.forEach((wireframe, index) =>
    drawWireframe(
      wireframes,
      wireframe,
      (index % 3) * (1440 + GAP),
      Math.floor(index / 3) * (900 + GAP),
    ),
  );

  const screens = addPage(PAGES.screens);
  await figma.setCurrentPageAsync(screens);
  await drawScreens(screens);
  drawComparison(addPage(PAGES.goms));
  figma.viewport.scrollAndZoomIntoView(screens.children.slice(0, 3));
  return `Done: ${DATA.screens.length} screens with links. Font: ${family}.`;
}

main()
  .then((message) => figma.closePlugin(message))
  .catch((error) => {
    console.error(error);
    figma.closePlugin(`Stopped: ${error.message}`);
  });
