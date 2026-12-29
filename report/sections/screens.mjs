// Section 7: the final screens and their states.
import { facts, figure } from "../helpers.mjs";

const SCREENS = [
  {
    id: "S1",
    name: "Shop",
    main: "S1-shop",
    purpose: "Find a medicine and add it to the cart.",
    functions: "F1 Search and filter medicines",
    concept:
      "<strong>Grouping (Gestalt law of proximity).</strong> Picture, name, price, stock and button of one medicine stand close together. Wider gaps and the shelf line separate it from its neighbours, so users link each button to the right pack.",
    states: [
      [
        "S1-added",
        "Feedback: the button turns into a quantity control and the cart count grows",
      ],
      ["S1-empty", "Empty: nothing matches, with a way to see everything"],
      ["S1-loading", "Loading: the coming layout in grey"],
      ["S1-error", "Error: the list cannot load, with “Try again”"],
    ],
    phones: [
      ["S1-phone", "Phone size"],
      [
        "S1-phone-menu",
        "Phone size: the menu and the filters fold into buttons",
      ],
    ],
  },
  {
    id: "S2",
    name: "Medicine details",
    main: "S2-details",
    purpose: "Check that this is the right pack before buying it.",
    functions: "F2 View one medicine",
    concept:
      "<strong>Recognition rather than recall.</strong> The drawn box shows the name and a large strength, like the box at home. Users compare the two and do not have to remember the strength.",
    states: [
      ["S2-added", "After adding: the way to the cart, and a way to undo"],
      [
        "S2-out-of-stock",
        "Out of stock: the button is gone and the reason is shown",
      ],
    ],
  },
  {
    id: "S3",
    name: "Cart",
    main: "S3-cart",
    purpose: "Check medicines, quantities and total before checkout.",
    functions: "F3 Check the cart",
    concept:
      "<strong>Error prevention.</strong> The cart asks for current stock and prices each time it opens. A problem is marked on its own line, and checkout stays off until it is fixed. The note about the prescription comes one step before the file is needed.",
    states: [
      ["S3-problem", "Error: one medicine is out of stock"],
      ["S3-empty", "Empty: two ways to continue"],
    ],
  },
  {
    id: "S4",
    name: "Checkout",
    main: "S4-checkout",
    purpose:
      "Add the prescription, check the delivery details and place the order.",
    functions: "F4 Place an order",
    concept:
      "<strong>Low memory load.</strong> The saved name, number and address are shown, so a returning customer only checks them. The order and its total stay beside the form.",
    states: [
      ["S4-wrong-file", "Error: wrong type of file, with the types that work"],
      [
        "S4-missing-file",
        "Error: no prescription yet, marked at the field and at the button",
      ],
      ["S4-ready", "Prescription added"],
      ["S4-change-details", "Changing the delivery details"],
    ],
  },
  {
    id: "S5",
    name: "My orders",
    main: "S5-sent-to-pharmacist",
    purpose: "See what happens with an order, cancel it, or order it again.",
    functions: "F5 Follow, cancel and repeat orders",
    concept:
      "<strong>Visibility of system status.</strong> A message confirms the new order and says what comes next. The list of steps shows what is done and what is still to come.",
    states: [
      ["S5-orders", "All orders, closed"],
      [
        "S5-cancel-dialog",
        "Dialog: cancelling asks first, and names the result",
      ],
      ["S5-cancelled", "After cancelling"],
      ["S5-empty", "Empty: no orders yet"],
    ],
  },
  {
    id: "S6",
    name: "Sign in / create account",
    main: "S6-sign-in",
    purpose: "Enter the account, or create one.",
    functions: "F6 Create an account and sign in",
    concept:
      "<strong>Simplicity.</strong> The form asks only for what the account needs. The rule for the password is written at the field before the user types. After signing in, users continue where they were stopped.",
    states: [
      ["S6-create-account", "Creating an account"],
      ["S6-error", "Error: wrong email or password"],
      [
        "S1-sign-out-dialog",
        "Dialog: signing out asks first. It opens from every screen",
      ],
      ["page-not-found", "Unknown address on this site: a link back to S1"],
    ],
  },
  {
    id: "S7",
    name: "Prescription review",
    main: "S7-review",
    purpose: "Compare a prescription with its order, and approve or refuse it.",
    functions: "F7 Check prescriptions and send orders",
    concept:
      "<strong>Fitts’ law.</strong> The decision buttons are wide and stand directly under the order, close to where the pharmacist is reading. “Approve order” is the strongest button, and refusing needs a second step.",
    states: [
      [
        "S7-reject-dialog",
        "Dialog: refusing needs a reason. Common reasons take one click",
      ],
      ["S7-approved", "Feedback: the result is named and the next order opens"],
      ["S7-to-send-empty", "Empty: nothing to send"],
      ["S7-on-the-way", "Orders on the way"],
    ],
  },
];

const pictures = (id, list) =>
  list
    .map(([file, caption]) =>
      figure(`final/${file}`, `<strong>${id}.</strong> ${caption}`),
    )
    .join("");

const screen = ({
  id,
  name,
  main,
  purpose,
  functions,
  concept,
  states,
  phones,
}) => `
  <article class="screen${phones ? " two-pages" : states.length > 2 ? " full" : ""}">
    <h3>${id} ${name}</h3>
    ${facts([
      ["Purpose", purpose],
      ["Function", functions],
      ["Course concept", concept],
    ])}
    <img class="main" src="../images/final/${main}.png" alt="${id} ${name}">
    <div class="states">${pictures(id, states)}</div>
    ${phones ? `<div class="phones">${pictures(id, phones)}</div>` : ""}
  </article>`;

export const screens = () => `
<section id="s7">
  <h2>7. Final screens</h2>
  <p>These are screenshots of the running website with its demo data. The main picture of each screen is followed by its empty, loading and error states and its dialogs.</p>
  ${SCREENS.map(screen).join("")}
</section>`;
