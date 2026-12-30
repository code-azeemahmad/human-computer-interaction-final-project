// Small HTML building blocks for the report.

export const escape = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Shows a value from student.json, or a clearly marked blank. */
export const blank = (value, label) =>
  value ? escape(value) : `<mark>[${label}]</mark>`;

const cells = (tag, row) =>
  row.map((cell) => `<${tag}>${cell}</${tag}>`).join("");

export const table = (head, rows, look = "") => `
  <table class="${look}">
    <thead><tr>${cells("th", head)}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${cells("td", row)}</tr>`).join("")}</tbody>
  </table>`;

/** A table of names and values, with the names in the first column. */
export const facts = (rows) => `
  <table class="facts"><tbody>${rows
    .map(
      ([name, value]) =>
        `<tr><th scope="row">${name}</th><td>${value}</td></tr>`,
    )
    .join("")}</tbody></table>`;

export const list = (items, tag = "ul") =>
  `<${tag}>${items.map((item) => `<li>${item}</li>`).join("")}</${tag}>`;

export const figure = (name, caption, look = "") => `
  <figure class="${look}">
    <img src="../images/${name}.png" alt="${escape(caption)}">
    <figcaption>${caption}</figcaption>
  </figure>`;

/** One part of a 1440 by 900 screenshot, enlarged to the width of its column. */
export const crop = (name, [x, y, w, h], alt) => `
  <div class="crop" style="aspect-ratio:${w}/${h}">
    <img src="../images/final/${name}.png" alt="${escape(alt)}"
      style="width:${(1440 / w) * 100}%;left:${(-x / w) * 100}%;top:${(-y / h) * 100}%">
  </div>`;

export const seconds = (value) => `${value.toFixed(2)} s`;

export const REPOSITORY =
  "https://github.com/code-azeemahmad/human-computer-interaction-final-project";
export const PROJECT_PAGE =
  "https://code-azeemahmad.github.io/human-computer-interaction-final-project/";
export const LIVE_SITE = "https://farooqpharmacy.vercel.app";

export const link = (address, words = address) =>
  `<a href="${address}">${words}</a>`;
