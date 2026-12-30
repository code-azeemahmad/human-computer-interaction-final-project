// Sections 1 to 4: title page, back end, users and goals, conceptual model.
import {
  LIVE_SITE,
  PROJECT_PAGE,
  REPOSITORY,
  blank,
  facts,
  link,
  list,
  table,
} from "../helpers.mjs";

const CONTENTS = [
  "Title page",
  "Back-end summary and function list",
  "Users, main task and usability goals",
  "Conceptual model",
  "Navigational design",
  "Wireframes",
  "Final screens",
  "Design standards and principles",
  "GOMS evaluation",
  "Links to the design file and code",
  "Work done, sources and AI tools",
];

export const titlePage = ({ student }) => `
<section class="title-page" id="s1">
  <p>University of Engineering and Technology, Lahore<br>Department of Computer Science</p>
  <img class="logo" src="../../frontend/public/icon.svg" alt="">
  <h1>Farooq Pharmacy</h1>
  <p class="subtitle">Front-end design of an online pharmacy</p>
  ${facts([
    ["Course", "CS 301 Intro to HCI, Fall 2026, Session 2024"],
    ["Instructor", "Aliya Farooq"],
    ["Name", blank(student.name, "Name")],
    ["Roll number", blank(student.rollNumber, "Roll number")],
    ["Section", blank(student.section, "Section")],
    [
      "Chosen option",
      "Option B, front-end code. The same screens are also a clickable design (Option A).",
    ],
    ["Tools", "React and Tailwind CSS for the code, Figma for the design file"],
    ["Project page", link(PROJECT_PAGE)],
    ["Live website", link(LIVE_SITE)],
    [
      "Figma design",
      student.figmaLink
        ? link(student.figmaLink)
        : blank("", "Figma view link"),
    ],
    ["Code", link(REPOSITORY)],
  ])}
  <h2 class="plain">Contents</h2>
  <ol class="contents">${CONTENTS.map(
    (name, index) => `<li><a href="#s${index + 1}">${name}</a></li>`,
  ).join("")}</ol>
</section>`;

const FUNCTIONS = [
  [
    "F1",
    "Search and filter medicines",
    "S1",
    "A name or condition, a category, “In stock”, “No prescription needed”",
    "Matching medicines with price, stock and prescription rule",
    "Nothing matches; the list cannot load",
  ],
  [
    "F2",
    "View one medicine",
    "S2",
    "The chosen medicine",
    "Price, pack, strength, form, order limit, stock, other packs of the same medicine",
    "The medicine does not exist; it is out of stock",
  ],
  [
    "F3",
    "Check the cart",
    "S3",
    "Medicines and number of packs",
    "Current prices, delivery fee, total, and whether a prescription is needed",
    "A medicine ran out, has too few packs left, or is over the order limit",
  ],
  [
    "F4",
    "Place an order",
    "S4",
    "Name, mobile number, address, and a prescription file when needed",
    "An order number and status",
    "Missing or wrong details, wrong file type, file over 5 MB, stock ran out",
  ],
  [
    "F5",
    "Follow, cancel and repeat orders",
    "S5",
    "The order to open, cancel or repeat",
    "Progress with times, items, total, and the pharmacist’s reason after a refusal",
    "The order has already been sent and can no longer be cancelled",
  ],
  [
    "F6",
    "Create an account and sign in",
    "S6",
    "Name (new accounts), email, password",
    "A signed-in session, then the page that asked for sign-in",
    "Wrong details, email already used, too many attempts",
  ],
  [
    "F7",
    "Check prescriptions and send orders",
    "S7",
    "Approve, or refuse with a reason; send; mark as delivered",
    "The next waiting order and new counts",
    "No reason written; somebody else already updated the order",
  ],
];

export const backEnd = () => `
<section id="s2">
  <h2>2. Back-end summary and function list</h2>
  <p>Farooq Pharmacy sells everyday and prescription medicines for home delivery in Lahore. Customers search, order and follow the delivery. A pharmacist checks every prescription before the order is sent. The pharmacy, prices, people and prescriptions are invented.</p>
  ${facts([
    ["Language", "Python 3.12, with the FastAPI framework"],
    [
      "Database",
      "SQLite, through SQLAlchemy. Tables: users, sessions, medicines, prescriptions, orders, order items, order events",
    ],
    [
      "User roles",
      "Customer and pharmacist. Visitors can use S1, S2, S3 and S6 without an account.",
    ],
    [
      "Origin",
      "The back end was built for this project. It was not submitted for an earlier course.",
    ],
  ])}
  <h3>Functions covered by the front end</h3>
  ${table(
    [
      "ID",
      "Function",
      "Screen",
      "User enters",
      "System returns",
      "What can go wrong",
    ],
    FUNCTIONS,
    "small functions",
  )}
  <p>An order without prescription medicines starts as confirmed. An order with one waits for the pharmacist. Its status then moves in one direction: confirmed, out for delivery, delivered. Refused and cancelled orders return their packs to stock.</p>
</section>`;

const TASK = [
  [
    "1. Find the medicine",
    "Do 1.1, then 1.2 or 1.3, then 1.4.",
    [
      "1.1 Open the shop (S1)",
      "1.2 Type the name",
      "1.3 Or choose a category",
      "1.4 Compare name, strength and form, and pick the right pack",
    ],
  ],
  [
    "2. Fill the cart",
    "Do 2.1 to 2.4 in order. Repeat step 1 for another medicine.",
    [
      "2.1 Add the pack to the cart (S1 or S2)",
      "2.2 Set the number of packs",
      "2.3 Open the cart (S3)",
      "2.4 Check prices, delivery fee and any marked problem",
    ],
  ],
  [
    "3. Sign in",
    "Only when not signed in. Do 3.1 or 3.2.",
    ["3.1 Enter email and password (S6)", "3.2 Or create an account (S6)"],
  ],
  [
    "4. Place the order",
    "Do 4.1 when a medicine needs a prescription, then 4.2 to 4.4.",
    [
      "4.1 Choose a photo or PDF of the prescription (S4)",
      "4.2 Enter or check the delivery details",
      "4.3 Check the medicines and the total",
      "4.4 Place the order",
    ],
  ],
  [
    "5. Follow the order",
    "Do 5.1 and 5.2. Do 5.3 after a refusal, otherwise 5.4.",
    [
      "5.1 Read the confirmation (S5)",
      "5.2 Look for the pharmacist’s decision",
      "5.3 Read the reason, and order again with a better file",
      "5.4 Receive the order and pay in cash",
    ],
  ],
];

const taskAnalysis = () => `
  <div class="task">
    <p class="task-root"><strong>0. Order a prescription medicine for home delivery</strong><br>Plan: do 1 to 5 in order. Skip 3 when already signed in.</p>
    <div class="task-steps">${TASK.map(
      ([name, plan, steps]) =>
        `<div><h4>${name}</h4><p class="plan">Plan: ${plan}</p>${list(steps)}</div>`,
    ).join("")}</div>
  </div>`;

export const users = () => `
<section id="s3">
  <h2>3. Users, main task and usability goals</h2>
  <h3>User profile</h3>
  <p>The profile and the persona are assumptions made for this design. They are not results of interviews or a survey.</p>
  ${table(
    ["", "Customer", "Pharmacist"],
    [
      ["Age", "18 to 70", "25 to 60"],
      [
        "Computer experience",
        "Low to medium. Uses a phone daily and a laptop now and then.",
        "Medium. Uses the shop’s computer all day.",
      ],
      [
        "Task knowledge",
        "Knows the medicine from the box or prescription. Does not know medical terms.",
        "Expert in medicines and prescriptions. New to this website.",
      ],
      [
        "Frequency of use",
        "One or two orders a month, often the same medicine",
        "Many short checks every working day",
      ],
      [
        "Special needs",
        "Reading glasses, unsteady hands, English as a second language",
        "Interrupted by people at the counter",
      ],
    ],
    "named",
  )}
  <h3>Persona</h3>
  <div class="persona">
    <p><strong>Ayesha Khan, 46, school teacher, Model Town, Lahore.</strong> She orders her mother’s diabetes tablets every month and painkillers for the family when they run out. She does this on the family laptop in the evening, with the empty box beside her.</p>
    <p><strong>She wants</strong> the same pack as last time, delivered to the same address, without typing everything again.</p>
    <p><strong>She worries</strong> about choosing the wrong strength, because boxes and names look alike, and about not knowing whether the pharmacist accepted her prescription.</p>
  </div>
  <h3>Main task: hierarchical task analysis</h3>
  ${taskAnalysis()}
  <h3>Where the task is done</h3>
  ${table(
    ["Situation", "Effect on the design"],
    [
      [
        "At home in the evening, with weak light and reading glasses",
        "Text is 16 px or larger, except supporting text at 14 px. Contrast is at least 6:1. The typeface keeps look-alike letters and digits apart.",
      ],
      [
        "The empty box is in the user’s hand",
        "Every medicine is drawn as a box with a large strength, so the user can compare the two.",
      ],
      [
        "Family members interrupt",
        "The cart is kept on the device. Each step has its own screen, so the user can stop and return.",
      ],
      [
        "The laptop is shared",
        "“Sign out” is on every screen. The prescription opens only for its owner and the pharmacist.",
      ],
      [
        "The internet is sometimes slow",
        "Loading screens show the coming layout. Failed requests explain the problem and offer “Try again”.",
      ],
      [
        "Busy pharmacy counter (S7)",
        "The prescription and the order stand side by side, and the next order opens by itself.",
      ],
    ],
  )}
  <h3>Usability goals</h3>
  <p>The goals were fixed before the evaluation.</p>
  ${table(
    ["", "Who", "Task", "Measure", "Target"],
    [
      [
        "G1",
        "Returning customer who knows the site",
        "Order an everyday medicine again, from S1 to the confirmation on S5",
        "Time",
        "20 seconds or less",
      ],
      [
        "G2",
        "First-time customer",
        "Order a prescription medicine",
        "Orders completed without help",
        "At least 90% of customers",
      ],
      [
        "G3",
        "Pharmacist",
        "Decide about one prescription on S7",
        "Time from opening the order to the decision",
        "60 seconds or less",
      ],
    ],
  )}
  <p>Section 9 evaluates G1 with GOMS and KLM. G2 and G3 need a test with real users, which has not been done.</p>
</section>`;

export const conceptualModel = () => `
<section id="s4">
  <h2>4. Conceptual model</h2>
  ${table(
    ["Object", "What the user sees", "Actions"],
    [
      [
        "Medicine",
        "A box or bottle on a shelf with name, strength, price and stock (S1, S2)",
        "Search, filter, open, add to cart",
      ],
      [
        "Cart",
        "A list of chosen packs with a total (S3), and a count in the top bar",
        "Change the number of packs, remove, go to checkout",
      ],
      [
        "Prescription",
        "A photo or PDF (S4, S5, S7)",
        "Customer: add, replace, view. Pharmacist: view, approve, refuse",
      ],
      [
        "Order",
        "A numbered card with progress (S5) or a row in the queue (S7)",
        "Customer: place, open details, cancel, order again. Pharmacist: send, mark as delivered",
      ],
      [
        "Delivery details",
        "Name, mobile number and address (S4)",
        "Enter, check, change",
      ],
      [
        "Account",
        "The user’s name in the top bar (S6)",
        "Create, sign in, sign out",
      ],
    ],
    "named",
  )}
  <p><strong>The interface is mainly a process.</strong> Users do not create and edit documents. They follow steps that end in a delivered order: find, collect, check out, follow. The cart and the order are the records that travel through these steps.</p>
  <p><strong>Metaphor: a visit to a pharmacy.</strong> Medicines stand on shelves as boxes, the customer puts them in a cart, shows the prescription, and a pharmacist checks it. Two things work differently from a real shop, and the site says so: the pharmacist checks after the order is placed, and payment happens at the door.</p>
</section>`;
