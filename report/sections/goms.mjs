// Section 9: GOMS evaluation. All times come from design/klm.mjs.
import { calculate } from "../../design/klm.mjs";
import { escape, figure, list, seconds, table } from "../helpers.mjs";

const stepTable = ({ steps, total }) => `
  <table class="small klm">
    <thead><tr><th>Step</th><th>Operators</th><th>Time</th></tr></thead>
    <tbody>${steps
      .map(
        ({ step, label, seconds: time }, index) =>
          `<tr><td>${index + 1}. ${escape(step)}</td><td>${label}</td><td>${seconds(time)}</td></tr>`,
      )
      .join("")}</tbody>
    <tfoot><tr><td colspan="2">Total</td><td>${seconds(total)}</td></tr></tfoot>
  </table>`;

const pair = (first, second) => `
  <div class="pair-of-tables">
    <div><h4>Method 1: ${first.name}</h4>${stepTable(first)}</div>
    <div><h4>Method 2: ${second.name}</h4>${stepTable(second)}</div>
  </div>`;

const waitsOf = (data, method) =>
  method.blocks
    .flatMap((block) => data.blocks[block])
    .flatMap(({ ops }) => ops.split(" "))
    .filter((token) => token.startsWith("R:"))
    .map((token) => data.responses[token.slice(2)].seconds);

const versus = (total, goal) =>
  total > goal
    ? `${seconds(total - goal)} too slow`
    : `Met, with ${seconds(goal - total)} to spare`;

export const goms = ({ klm }) => {
  const methods = Object.fromEntries(
    calculate(klm).map((method) => [method.id, method]),
  );
  const [slow1, slow2] = [methods["M1-before"], methods["M2-before"]];
  const [new1, new2] = [methods["M1-after"], methods["M2-after"]];
  const goal = klm.goalSeconds;
  const waits = waitsOf(klm, new1);
  const waiting = waits.reduce((sum, time) => sum + time, 0);
  const less = (before, after) =>
    `${Math.round((1 - after.total / before.total) * 100)}%`;
  const typing = slow1.total - new1.total;
  return `
<section id="s9">
  <h2>9. GOMS evaluation</h2>
  <p><strong>Task:</strong> ${escape(klm.task)} Customers do this often, and it is the task of usability goal G1.</p>
  <h3>9.1 Goals</h3>
  <p><strong>Main goal:</strong> order the same medicine again. <strong>Sub-goals:</strong></p>
  ${list(
    [
      "Choose the medicine and the number of packs",
      "Give the delivery details",
      "Check and place the order",
      "See that the order was accepted",
    ],
    "ol",
  )}
  <h3>9.2 Operators</h3>
  ${table(
    ["Operator", "Action", "Time"],
    [
      ...Object.entries(klm.operators).map(
        ([key, { action, seconds: time }]) => [
          `<strong>${key}</strong>`,
          action,
          seconds(time),
        ],
      ),
      ["<strong>R</strong>", "Wait for the system", "Measured, see below"],
    ],
    "named small",
  )}
  <p>The times of K, P, B, H and M are the ones in the project brief. R was measured on the running website, as the middle value of seven runs on one computer: ${Object.values(
    klm.responses,
  )
    .map(
      ({ label, seconds: time }) =>
        `${/^S\d/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1)}, ${seconds(time)}`,
    )
    .join("; ")}.</p>
  <p><strong>Assumptions.</strong> ${klm.assumptions.map(escape).join(" ")}</p>
  <h3>9.3 Methods</h3>
  ${list([
    "<strong>Method 1, search on S1.</strong> Search for the medicine, add two packs, open the cart (S3), go to checkout (S4), place the order.",
    "<strong>Method 2, Order again on S5.</strong> Open My orders, find the earlier order, press “Order again”, place the order.",
  ])}
  <h3>9.4 Selection rules</h3>
  ${list([
    "If the medicine is not in an earlier order, or other medicines are needed too, use method 1.",
    "If an earlier order has exactly the medicines that are needed, use method 2.",
    "If the earlier order is far down the list, use method 1, because finding it takes longer than typing four letters.",
  ])}
</section>
<section class="chapter">
  <h3>9.5 Time: first version</h3>
  <p>The first version asked for all delivery details on every order, and “Order again” opened the cart.</p>
  ${pair(slow1, slow2)}
  <h3>9.6 Result</h3>
  ${table(
    ["Method", "Time", `Goal G1: ${goal} s or less`],
    [
      ["Method 1, search", seconds(slow1.total), versus(slow1.total, goal)],
      [
        "Method 2, order again",
        seconds(slow2.total),
        versus(slow2.total, goal),
      ],
    ],
    "named",
  )}
  <p>Method 2 is faster by ${seconds(slow1.total - slow2.total)}, but <strong>both methods miss the goal</strong>. The tables show why. Typing the mobile number and address takes ${seconds(typing)} in both methods. That alone is longer than the goal, for details the system already has. Method 2 also stops at the cart, although there is nothing to change there.</p>
</section>
<section class="chapter">
  <h3>9.7 Improvement</h3>
  ${list([
    "<strong>S4 now shows the delivery details of the last order.</strong> “Change details” opens the fields when something is different.",
    "<strong>“Order again” now opens checkout (S4) directly.</strong> It leaves the cart alone, so medicines already collected there are not mixed in.",
  ])}
  <div class="compare">
    ${figure("before/S4-checkout", `<strong>S4 before.</strong> Four fields on every order. Method 1: ${seconds(slow1.total)}`)}
    ${figure("final/S4-no-prescription", `<strong>S4 after.</strong> Saved details, one button to change them. Method 1: ${seconds(new1.total)}`)}
    ${figure("before/S5-orders", `<strong>S5 before.</strong> “Order again” opens the cart (S3). Method 2: ${seconds(slow2.total)}`)}
    ${figure("final/S4-order-again", `<strong>After.</strong> “Order again” opens S4, ready to place. Method 2: ${seconds(new2.total)}`)}
  </div>
</section>
<section class="chapter">
  <h3>9.8 Time: improved version</h3>
  ${pair(new1, new2)}
  ${table(
    ["Method", "Before", "After", "Saved", `Goal G1: ${goal} s or less`],
    [
      [
        "Method 1, search",
        seconds(slow1.total),
        seconds(new1.total),
        `${seconds(slow1.total - new1.total)} (${less(slow1, new1)})`,
        versus(new1.total, goal),
      ],
      [
        "Method 2, order again",
        seconds(slow2.total),
        seconds(new2.total),
        `${seconds(slow2.total - new2.total)} (${less(slow2, new2)})`,
        versus(new2.total, goal),
      ],
    ],
    "named",
  )}
  <p><strong>Both methods now meet the goal.</strong> Method 2 is the faster one, by ${seconds(new1.total - new2.total)}. It takes about half the time of method 1, so “Order again” is the filled button on every order in S5.</p>
  <h4>Limits of this evaluation</h4>
  ${list([
    "The times are predictions for an expert who makes no mistakes. Real customers will be slower. A test with users is still needed to confirm G1.",
    `R was measured with the website and the back end on the same computer. Method 1 stays within the goal while its ${waits.length} waits take less than ${seconds(goal - new1.total + waiting)} together. They take ${seconds(waiting)} now, so a slow connection could push it over.`,
    "KLM gives times only. It says nothing about errors or how satisfied users are.",
  ])}
</section>`;
};
