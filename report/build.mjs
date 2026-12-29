// Builds the report as a PDF: node report/build.mjs
// Personal details come from report/student.json, which stays out of git. Copy
// student.example.json to start. Empty values are printed as marked blanks.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { closing, links } from "./sections/closing.mjs";
import {
  backEnd,
  conceptualModel,
  titlePage,
  users,
} from "./sections/front.mjs";
import { goms } from "./sections/goms.mjs";
import { navigation, wireframeSection } from "./sections/navigation.mjs";
import { screens } from "./sections/screens.mjs";
import { standards } from "./sections/standards.mjs";

const require = createRequire(
  new URL("../frontend/package.json", import.meta.url),
);
const { chromium } = require("@playwright/test");

const at = (path) => new URL(path, import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(at(path), "utf8"));

const data = {
  student: existsSync(at("student.json")) ? readJson("student.json") : {},
  navigation: readJson("../design/navigation.json"),
  tokens: readJson("../design/tokens.json"),
  klm: readJson("../design/klm.json"),
};
const sections = [
  titlePage,
  backEnd,
  users,
  conceptualModel,
  navigation,
  wireframeSection,
  screens,
  standards,
  goms,
  links,
  closing,
];
const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Gentian Pharmacy: HCI project report</title>
<link rel="stylesheet" href="../styles.css"></head>
<body>${sections.map((section) => section(data)).join("")}</body>
</html>`;

mkdirSync(at("build/"), { recursive: true });
writeFileSync(at("build/report.html"), html);

// The brief asks for this file name. Only letters, digits and dashes are safe in it.
const roll =
  (data.student.rollNumber ?? "").replace(/[^A-Za-z0-9-]/g, "") || "RollNo1";
const target = fileURLToPath(at(`build/${roll}_HCI_Project.pdf`));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(at("build/report.html").href);
  const broken = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((image) => image.decode().catch(() => {})),
    );
    return [...document.images]
      .filter((image) => !image.naturalWidth)
      .map((image) => image.src);
  });
  if (broken.length > 0)
    throw new Error(`Missing pictures: ${broken.join(", ")}`);
  await page.pdf({
    path: target,
    preferCSSPageSize: true,
    printBackground: true,
    outline: true,
    tagged: true,
  });
} finally {
  await browser.close();
}
console.log(`Saved ${target}`);
