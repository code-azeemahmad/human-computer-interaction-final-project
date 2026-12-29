// Section 8: design standards and principles.
import { crop, escape, table } from "../helpers.mjs";

/** Contrast ratio as defined by WCAG 2. */
function contrast(first, second) {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const part = parseInt(hex.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

const PRINCIPLES = [
  [
    "Feedback",
    "S5",
    "S5-placed",
    [120, 196, 600, 360],
    "A new order is confirmed at once with its number, and its first step is ticked.",
  ],
  [
    "Consistency",
    "S3 and S4",
    "S3-cart",
    [970, 395, 350, 210],
    "The main action is always a filled violet button, and the way back is the pale one under it. S4 uses the same panel.",
  ],
  [
    "Error prevention",
    "S3",
    "S3-problem",
    [136, 205, 420, 252],
    "The medicine that ran out is marked before checkout, not after.",
  ],
  [
    "Low memory load",
    "S4",
    "S4-order-again",
    [130, 198, 520, 312],
    "Saved delivery details are shown. Nothing has to be remembered or typed.",
  ],
  [
    "Grouping",
    "S1",
    "S1-shop",
    [400, 345, 520, 312],
    "Everything about one pack stands together on its part of the shelf.",
  ],
  [
    "Fitts’ law",
    "S7",
    "S7-review",
    [930, 480, 400, 240],
    "Large buttons, close to the text the pharmacist has just read.",
  ],
  [
    "User control",
    "S5",
    "S5-cancel-dialog",
    [470, 325, 500, 300],
    "An order can be cancelled until it is sent, and the question can be left without cancelling.",
  ],
  [
    "Help with errors",
    "S4",
    "S4-wrong-file",
    [130, 198, 420, 252],
    "The message stands at the field and says which files work.",
  ],
];

const principle = ([name, screen, shot, area, text]) => `
  <figure class="principle">
    ${crop(shot, area, `${name} on ${screen}`)}
    <figcaption><strong>${name} (${screen}).</strong> ${text}</figcaption>
  </figure>`;

export const standards = ({ tokens }) => {
  const { color, type, spacing, radius, control, textPairs } = tokens;
  const swatch = (hex) =>
    `<span class="swatch" style="background:${hex}"></span>`;
  const colours = Object.entries(color).map(
    ([name, { value, use }]) =>
      `<li>${swatch(value)}<span><strong>${name}</strong> ${value}<br>${escape(use)}</span></li>`,
  );
  const pairs = textPairs.map(([text, background]) => {
    const [front, back] = [color[text].value, color[background].value];
    const ratio = contrast(front, back);
    if (ratio < 4.5)
      throw new Error(`Contrast of ${text} on ${background} is ${ratio}`);
    return {
      sample: `<span class="pair" style="color:${front};background:${back}">${text} on ${background}</span>`,
      ratio,
    };
  });
  const lowest = Math.min(...pairs.map(({ ratio }) => ratio));
  return `
<section id="s8">
  <h2>8. Design standards and principles</h2>
  <p>One file holds all values below. The website and the Figma file are both built from it, so every screen follows the same set.</p>
  <h3>Colours</h3>
  <p>The main colour is the violet of gentian violet, an old antiseptic dye that also gives the pharmacy its name. Amber stands for prescriptions, green for success and red for errors. Colour never carries a meaning alone: a word or an icon is always next to it.</p>
  <ul class="colours">${colours.join("")}</ul>
  <h3>Contrast</h3>
  <p>The brief asks for 4.5:1 or higher. The lowest value of the ${pairs.length} text and background pairs in use is ${lowest.toFixed(2)}:1.</p>
  <ul class="pairs">${pairs.map(({ sample, ratio }) => `<li>${sample} ${ratio.toFixed(2)}:1</li>`).join("")}</ul>
  <h3>Text, spacing and controls</h3>
  <p>The typeface is Atkinson Hyperlegible Next. The Braille Institute designed it for readers with low vision, and look-alike characters such as I, l, 1 and O, 0 have different shapes. That matters for medicine names and strengths.</p>
  <div class="type-samples">${Object.entries(type)
    .map(
      ([name, { size, line, weight }]) =>
        `<p style="font-size:${size * 0.75}pt;line-height:${line * 0.75}pt;font-weight:${weight}">${name}, ${size} px on ${line} px</p>`,
    )
    .join("")}</div>
  ${table(
    ["Item", "Standard"],
    [
      ["Spacing", `${spacing.join(", ")} px`],
      [
        "Buttons",
        `${control.height} px high, ${control.smallHeight} px inside lists, corners ${radius.control} px. Filled violet: main action, one per panel. Pale violet: way back or quiet action. Outline: other actions. Red: cancel or refuse.`,
      ],
      [
        "Input fields",
        `${control.height} px high, label always above the field, error message below it`,
      ],
      ["Panels", `White, corners ${radius.panel} px, thin border`],
      [
        "Icons",
        `Lucide icon set, ${control.iconSize} px in buttons and menus, 16 to 24 px elsewhere, line width 2 px. An icon always stands beside a word, except + and − in the quantity control and × in the search field. Those have a spoken name for screen readers.`,
      ],
      [
        "Keyboard",
        `Every control can be reached with the keyboard and shows a ${control.focusRing} px focus ring`,
      ],
    ],
    "named",
  )}
  <h3>Design principles on the screens</h3>
  <div class="principles">${PRINCIPLES.map(principle).join("")}</div>
</section>`;
};
