// Section 5: site map, user flow, navigation table, navigation type. Section 6: wireframes.
import {
  siteMap,
  toSvg as drawDiagram,
  userFlow,
} from "../../design/diagrams.mjs";
import {
  toSvg as drawWireframe,
  wireframes,
} from "../../design/wireframes.mjs";
import { escape, list, table } from "../helpers.mjs";

const PLACES = { All: "All screens" };

const navigationTable = ({ screens, controls }) => {
  const names = Object.fromEntries(
    screens.map(({ id, name }) => [id, `${id} ${name}`]),
  );
  const nameOf = (place) => names[place] ?? PLACES[place] ?? place;
  const rows = controls.map(({ on, control, type, opens, condition, back }) =>
    [nameOf(on), control, type, nameOf(opens), condition, back].map(escape),
  );
  return table(
    ["On", "Control", "Type", "Opens", "Condition", "Way back"],
    rows,
    "small navigation",
  );
};

export const navigation = ({ navigation: data }) => `
<section id="s5">
  <h2>5. Navigational design</h2>
  <h3>Navigation type</h3>
  <p><strong>A top bar on every screen, with a trail of links under it.</strong> The top bar holds Shop, My orders, Cart and Sign in. Pharmacists see Shop, Prescription review and Sign out. On a phone the same items fold into a Menu button.</p>
  <p>It suits these users for four reasons:</p>
  ${list([
    "There are only three or four places to go, so all of them fit in one visible row. Occasional users do not have to open a menu to find out what exists.",
    "The main tasks are done on a laptop or desktop, where the top of the window is the usual place for navigation.",
    "The Cart item shows the number of packs, so users see at any time that a medicine was added.",
    "Both roles get the same bar with their own items. Pharmacists do not see Cart or My orders, and customers do not see Prescription review.",
  ])}
  <h3>Where am I, and how do I get back?</h3>
  ${table(
    ["Question", "Answer on the screen"],
    [
      [
        "Where am I?",
        "The current item in the top bar is marked. Every screen has one title. S2 to S7 also show a trail, for example Shop, Cart, Checkout.",
      ],
      [
        "How do I get back?",
        "Each earlier step in the trail is a link. The browser’s back button works too, and S4 has a button back to the cart or to My orders.",
      ],
      [
        "Are there dead ends?",
        "No. Empty lists, errors, refused orders and unknown addresses all offer a next step. Every dialog can be closed without doing anything.",
      ],
    ],
  )}
</section>
<section class="wide">
  <h3>Site map</h3>
  <p>Dashed boxes are dialogs and messages. They do not count as screens.</p>
  <div class="diagram map">${drawDiagram(siteMap)}</div>
</section>
<section class="wide">
  <h3>User flow: order a medicine, from start to finish</h3>
  <p>Red boxes are error paths. Each one leads back into the task.</p>
  <div class="diagram flow">${drawDiagram(userFlow)}</div>
</section>
<section class="wide">
  <h3>Navigation table</h3>
  <p>The table covers every link, button, menu item, check box and file field. A control that repeats for each medicine, order or category is listed once, with one example. Automated tests use each of the ${data.controls.length} rows and check what opens.</p>
  ${navigationTable(data)}
</section>`;

const NOTES = {
  S1: "Search comes first, then filters on the left and shelves of packs. Name, price, stock and button stay together under each pack.",
  S2: "The pack stands beside its price and facts. Other packs of the same medicine follow, so strengths can be compared.",
  S3: "Medicines are on the left, the total and the way forward on the right.",
  S4: "Prescription, delivery and payment follow the order of the task. The order summary stays visible beside them.",
  S5: "The newest order is on top. Its progress, address and total open in place.",
  S6: "One narrow form, with a switch between signing in and creating an account.",
  S7: "The queue, the prescription and the order stand side by side, with the decision under the order.",
};

export const wireframeSection = () => `
<section id="s6">
  <h2>6. Wireframes</h2>
  <p>The wireframes show position, grouping and order only. A crossed box marks the place of a picture. All seven are drawn at 1440 by 900 pixels, the same size as the final screens.</p>
  ${wireframes
    .map(
      (wireframe) => `
    <figure class="wireframe">
      ${drawWireframe(wireframe)}
      <figcaption><strong>${wireframe.id} ${escape(wireframe.name)}.</strong> ${NOTES[wireframe.id]}</figcaption>
    </figure>`,
    )
    .join("")}
</section>`;
