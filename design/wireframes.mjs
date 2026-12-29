// Low-fidelity wireframes: position, grouping and order only. Drawn as SVG for the report and
// as layers by the Figma plugin. Every frame is 1440 by 900, like the final screens.

const LEFT = 136;
const item = (kind, x, y, w, h, text = "") => ({ kind, x, y, w, h, text });
const text = (x, y, words, w = 300) => item("text", x, y, w, 24, words);
const heading = (x, y, words, w = 400) => item("heading", x, y, w, 32, words);
const panel = (x, y, w, h) => item("panel", x, y, w, h);
const image = (x, y, w, h) => item("image", x, y, w, h);
const input = (x, y, w, words) => item("input", x, y, w, 48, words);
const button = (x, y, w, words) => item("button", x, y, w, 48, words);
const main = (x, y, w, words) => item("main", x, y, w, 48, words);
const tag = (x, y, w, words) => item("tag", x, y, w, 28, words);
const line = (x, y, w) => item("line", x, y, w, 0);

const topBar = (current, last = "Sign in", pharmacist = false) => {
  const items = pharmacist
    ? ["Shop", "Prescription review"]
    : ["Shop", "My orders"];
  return [
    line(0, 72, 1440),
    image(LEFT, 18, 36, 36),
    text(184, 24, "Gentian Pharmacy", 170),
    ...items.map((name, index) =>
      item(
        name === current ? "current" : "tag",
        370 + index * 90,
        12,
        index ? (pharmacist ? 180 : 110) : 80,
        48,
        name,
      ),
    ),
    ...(pharmacist
      ? []
      : [
          item(
            current === "Cart" ? "current" : "tag",
            1090,
            12,
            90,
            48,
            "Cart (2)",
          ),
        ]),
    item(current === last ? "current" : "tag", 1200, 12, 104, 48, last),
  ];
};
const page = (title, trail) => [
  text(LEFT, 104, trail, 700),
  heading(LEFT, 142, title, 700),
];

const shelfItem = (x, y, name) => [
  image(x + 48, y, 128, 100),
  line(x, y + 100, 224),
  text(x + 16, y + 112, name, 200),
  text(x + 16, y + 138, "Form, pack size", 200),
  text(x + 16, y + 164, "Price   Stock", 200),
  tag(x + 16, y + 192, 170, "Prescription needed"),
  main(x + 16, y + 230, 120, "Add to cart"),
];
const NAMES = ["Medicine 1", "Medicine 2", "Medicine 3", "Medicine 4"];

const totals = (x, y, w) => [
  text(x, y, "Medicines"),
  text(x + w - 60, y, "Rs", 60),
  text(x, y + 30, "Delivery"),
  text(x + w - 60, y + 30, "Rs", 60),
  line(x, y + 62, w),
  heading(x, y + 72, "Total", 100),
  heading(x + w - 60, y + 72, "Rs", 60),
];

const cartLine = (y, name) => [
  image(160, y + 16, 104, 80),
  text(290, y + 26, name, 260),
  text(290, y + 54, "Pack size, price each", 260),
  button(566, y + 32, 40, "-"),
  text(624, y + 44, "1", 20),
  button(652, y + 32, 40, "+"),
  text(730, y + 44, "Rs", 40),
  button(790, y + 32, 146, "Remove"),
];

const orderRow = (y, status, h = 126) => [
  panel(LEFT, y, 1168, h),
  text(160, y + 24, "Order number", 120),
  tag(290, y + 22, 150, status),
  text(160, y + 54, "Quantity and medicine"),
  text(160, y + 82, "Date, total"),
  button(970, y + 40, 130, "Details"),
  main(1116, y + 40, 164, "Order again"),
];

export const wireframes = [
  {
    id: "S1",
    name: "Shop",
    items: [
      ...topBar("Shop"),
      panel(0, 72, 1440, 176),
      heading(LEFT, 106, "Find your medicine"),
      input(LEFT, 162, 768, "Search by medicine name"),
      heading(148, 280, "Category", 200),
      item("current", LEFT, 316, 240, 40, "All medicines"),
      ...[
        "Allergy",
        "Antibiotics",
        "Blood pressure and heart",
        "Cough and cold",
        "Diabetes",
        "Pain and fever",
        "Skin care",
      ].map((name, index) => text(148, 364 + index * 40, name, 220)),
      heading(148, 660, "Show only", 200),
      item("check", 148, 700, 220, 24, "In stock"),
      item("check", 148, 740, 220, 24, "No prescription needed"),
      heading(424, 280, "30 medicines", 200),
      ...NAMES.flatMap((name, index) =>
        shelfItem(408 + index * 224, 330, name),
      ),
      ...NAMES.flatMap((_, index) =>
        shelfItem(408 + index * 224, 640, `Medicine ${index + 5}`),
      ),
    ],
  },
  {
    id: "S2",
    name: "Medicine details",
    items: [
      ...topBar("Shop"),
      ...page("Medicine name, strength and form", "Shop > Category > Medicine"),
      panel(LEFT, 206, 568, 354),
      image(260, 240, 320, 290),
      heading(736, 210, "Price", 100),
      text(850, 216, "Stock", 100),
      text(736, 262, "Pack"),
      text(736, 294, "Strength"),
      text(736, 326, "Form"),
      text(736, 358, "Limit per order"),
      tag(736, 398, 180, "Prescription needed"),
      text(736, 434, "What happens with the prescription", 500),
      button(736, 476, 40, "-"),
      text(796, 488, "1", 20),
      button(824, 476, 40, "+"),
      main(880, 476, 132, "Add to cart"),
      text(736, 540, "Read the leaflet or ask a pharmacist", 500),
      heading(LEFT, 608, "Other packs of this medicine", 500),
      panel(LEFT, 650, 1168, 82),
      image(160, 664, 72, 54),
      text(256, 680, "Other strength", 200),
      text(480, 680, "Pack size   Stock", 200),
      text(1230, 680, "Price", 60),
    ],
  },
  {
    id: "S3",
    name: "Cart",
    items: [
      ...topBar("Cart"),
      ...page("Cart", "Shop > Cart"),
      panel(LEFT, 206, 824, 226),
      ...cartLine(206, "Medicine 1"),
      line(LEFT, 319, 824),
      ...cartLine(319, "Medicine 2"),
      panel(984, 206, 320, 380),
      ...totals(1008, 230, 272),
      panel(1008, 352, 272, 72),
      text(1020, 376, "Have your prescription ready", 250),
      main(1008, 440, 272, "Go to checkout"),
      button(1008, 504, 272, "Keep shopping"),
    ],
  },
  {
    id: "S4",
    name: "Checkout",
    items: [
      ...topBar("Cart", "Sign out"),
      ...page("Checkout", "Shop > Cart > Checkout"),
      panel(LEFT, 206, 792, 200),
      heading(160, 230, "Prescription"),
      item(
        "drop",
        160,
        276,
        744,
        80,
        "Choose prescription file: JPG, PNG or PDF, up to 5 MB",
      ),
      panel(LEFT, 430, 792, 264),
      heading(160, 454, "Delivery details"),
      text(160, 494, "Full name"),
      input(160, 518, 364, ""),
      text(540, 494, "Mobile number"),
      input(540, 518, 364, ""),
      text(160, 584, "House and street"),
      input(160, 608, 364, ""),
      text(540, 584, "Area in Lahore"),
      input(540, 608, 364, ""),
      panel(LEFT, 718, 792, 120),
      heading(160, 742, "Payment"),
      text(160, 784, "Cash on delivery"),
      panel(952, 206, 352, 366),
      heading(976, 230, "Your order"),
      text(976, 274, "1 x Medicine"),
      text(1220, 274, "Rs", 60),
      ...totals(976, 312, 304),
      main(976, 436, 304, "Place order"),
      button(976, 500, 304, "Back to cart"),
    ],
  },
  {
    id: "S5",
    name: "My orders",
    items: [
      ...topBar("My orders", "Sign out"),
      ...page("My orders", "Shop > My orders"),
      ...orderRow(206, "Status", 380),
      line(LEFT, 332, 1168),
      ...["Step 1, done", "Step 2, done", "Step 3, next"].map((name, index) =>
        item("check", 160, 360 + index * 52, 260, 24, name),
      ),
      heading(544, 354, "Deliver to", 200),
      text(544, 394, "Name"),
      text(544, 422, "House and street"),
      text(544, 450, "Area"),
      text(544, 478, "Mobile number"),
      ...totals(928, 360, 352),
      ...orderRow(610, "Status"),
      ...orderRow(752, "Status"),
    ],
  },
  {
    id: "S6",
    name: "Sign in / create account",
    items: [
      ...topBar("Sign in"),
      ...page("Sign in", "Shop > Sign in"),
      panel(LEFT, 206, 448, 370),
      item("current", 160, 230, 200, 48, "Sign in"),
      item("tag", 360, 230, 200, 48, "Create account"),
      text(160, 302, "Email"),
      input(160, 326, 400, ""),
      text(160, 390, "Password"),
      input(160, 414, 400, ""),
      main(160, 486, 400, "Sign in"),
    ],
  },
  {
    id: "S7",
    name: "Prescription review",
    items: [
      ...topBar("Prescription review", "Sign out", true),
      ...page("Prescription review", "Shop > Prescription review"),
      item("current", LEFT, 206, 122, 48, "To check (2)"),
      item("tag", 268, 206, 116, 48, "To send (0)"),
      item("tag", 394, 206, 140, 48, "On the way (1)"),
      item("current", LEFT, 278, 256, 100, "Order, customer, time"),
      panel(LEFT, 388, 256, 100),
      text(156, 426, "Order, customer, time", 220),
      panel(416, 278, 888, 540),
      image(440, 302, 484, 460),
      text(620, 780, "Open full size", 150),
      panel(948, 278, 356, 540),
      heading(972, 304, "Order number"),
      text(972, 342, "Customer and mobile number"),
      text(972, 368, "Address"),
      heading(972, 414, "Medicines ordered"),
      text(972, 454, "Medicine 1, packs"),
      tag(972, 484, 170, "Prescription needed"),
      text(972, 526, "Medicine 2, packs"),
      main(972, 600, 306, "Approve order"),
      button(972, 660, 306, "Do not approve"),
    ],
  },
];

const GREY = {
  dark: "#333333",
  mid: "#8a8a8a",
  light: "#d9d9d9",
  pale: "#f0f0f0",
  white: "#ffffff",
};
/** How each kind is drawn: fill, outline, text colour, and whether the text is centred. */
export const LOOKS = {
  text: { color: GREY.dark, size: 16 },
  heading: { color: GREY.dark, size: 22, bold: true },
  panel: { fill: GREY.white, stroke: GREY.mid },
  image: { fill: GREY.pale, stroke: GREY.mid, cross: true },
  input: {
    fill: GREY.white,
    stroke: GREY.dark,
    color: GREY.mid,
    size: 16,
    inset: 16,
  },
  button: {
    fill: GREY.light,
    stroke: GREY.dark,
    color: GREY.dark,
    size: 16,
    center: true,
  },
  main: {
    fill: GREY.dark,
    color: GREY.white,
    size: 16,
    center: true,
    bold: true,
  },
  tag: { fill: GREY.pale, color: GREY.dark, size: 14, center: true },
  current: {
    fill: GREY.light,
    stroke: GREY.dark,
    color: GREY.dark,
    size: 16,
    center: true,
    bold: true,
  },
  drop: {
    fill: GREY.white,
    stroke: GREY.dark,
    color: GREY.dark,
    size: 16,
    center: true,
    dashed: true,
  },
  check: { color: GREY.dark, size: 16, inset: 32, box: 20 },
  line: { stroke: GREY.mid },
};

const escapeXml = (value) =>
  value.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

function drawItem({ kind, x, y, w, h, text: words }) {
  const look = LOOKS[kind];
  const parts = [];
  const stroke = look.stroke
    ? ` stroke="${look.stroke}"${look.dashed ? ' stroke-dasharray="8 6"' : ""}`
    : "";
  if (kind === "line") return `<path d="M${x} ${y}h${w}"${stroke}/>`;
  if (look.fill)
    parts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${look.fill}"${stroke}/>`,
    );
  if (look.cross)
    parts.push(
      `<path d="M${x} ${y}l${w} ${h}M${x + w} ${y}l${-w} ${h}"${stroke}/>`,
    );
  if (look.box)
    parts.push(
      `<rect x="${x}" y="${y + 2}" width="${look.box}" height="${look.box}" fill="none" stroke="${look.color}"/>`,
    );
  if (words) {
    const tx = look.center ? x + w / 2 : x + (look.inset ?? 0);
    parts.push(
      `<text x="${tx}" y="${y + h / 2}" dominant-baseline="central" font-size="${look.size}" fill="${look.color}"${look.center ? ' text-anchor="middle"' : ""}${look.bold ? ' font-weight="700"' : ""}>${escapeXml(words)}</text>`,
    );
  }
  return parts.join("");
}

export const toSvg = ({ items }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900"><rect width="1440" height="900" fill="${GREY.white}"/>${items.map(drawItem).join("")}</svg>`;
