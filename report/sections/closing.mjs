// Sections 10 and 11: links, work done, sources, tools.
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

export const links = ({ student }) => `
<section id="s10">
  <h2>10. Links to the design file and code</h2>
  ${facts([
    ["Project page", link(PROJECT_PAGE)],
    ["Live website", link(LIVE_SITE)],
    [
      "Design file (Figma)",
      student.figmaLink
        ? link(student.figmaLink)
        : blank("", "Figma view link"),
    ],
    ...(student.prototypeLink
      ? [
          [
            "Clickable screens",
            link(student.prototypeLink, "Start at S1 Shop in Figma"),
          ],
        ]
      : []),
    ["Code", link(REPOSITORY)],
  ])}
  <p>Page 1 of the design file has the site map, user flow, design standards and the GOMS comparison. Page 2 has the wireframes. Page 3 has the final screens, with one starting point for the customer and one for the pharmacist.</p>
  <p>The live website is a demo. New accounts and orders are kept only until its server restarts, and uploads are limited to about 4.5 MB there.</p>
  <h3>Run the website on a computer</h3>
  <p>You need uv (Python) and Node.js 22 or later. Use two terminals in the project folder.</p>
  <pre>cd backend
uv sync
uv run python -m app.seed
uv run uvicorn --factory app.main:create_app</pre>
  <pre>cd frontend
npm install
npm run dev</pre>
  <p>Then open http://localhost:5173. The demo accounts work here and on the live website. The password of both is <code>farooq-demo</code>.</p>
  ${table(
    ["Account", "Email"],
    [
      ["Customer", "ayesha@example.com"],
      ["Pharmacist", "pharmacist@example.com"],
    ],
    "named",
  )}
</section>`;

export const closing = ({ student }) => `
<section id="s11">
  <h2>11. Work done, sources and AI tools</h2>
  <h3>Work done</h3>
  <p>This is the project of one student. ${blank(student.workDone, "Describe your own work: decisions, checks and changes")}</p>
  <h3>AI tools</h3>
  <p><strong>Claude Code</strong> (Anthropic, model Claude Opus 5.6) was used throughout this project. It planned the work, wrote the back end, front end and tests, built the Figma file through Figma's MCP server, drew the wireframes and diagrams, calculated the KLM times and drafted this report. It also wrote the section “Work done” from the student's decisions and requests.</p>
  <h3>Templates, UI kits, icons and fonts</h3>
  ${list([
    "Templates and UI kits: none. All components were made for this project.",
    "Icons: Lucide (ISC licence)",
    "Typefaces: Atkinson Hyperlegible Next, and Public Sans on the project page (SIL Open Font License)",
    "Pictures of medicines, the logo and the sample prescription: drawn for this project",
  ])}
  <h3>Software</h3>
  ${list([
    "Front end: React, React Router, TanStack Query, Tailwind CSS, TypeScript, Vite",
    "Back end: Python, FastAPI, SQLAlchemy, SQLite, argon2-cffi, Uvicorn, uv",
    "Checks: pytest, Ruff, Vitest, Testing Library, Playwright, axe, ESLint, Prettier",
    "Design file: Figma. Hosting: Vercel (website), GitHub Pages (project page)",
  ])}
  <h3>Sources</h3>
  ${list(
    [
      "Mayhew, D. J. (1999). <em>The Usability Engineering Lifecycle</em>. Morgan Kaufmann. Used for the order of the work: user profile, task analysis, usability goals, conceptual model, design standards, evaluation.",
      "Card, S. K., Moran, T. P. and Newell, A. (1983). <em>The Psychology of Human-Computer Interaction</em>. Lawrence Erlbaum. Used for GOMS and the Keystroke-Level Model.",
      "Norman, D. A. (2013). <em>The Design of Everyday Things</em>, revised edition. Basic Books. Used for feedback, visibility and conceptual models.",
      `Nielsen, J. (1994). 10 Usability Heuristics for User Interface Design. ${link("https://www.nngroup.com/articles/ten-usability-heuristics/")}`,
      "Fitts, P. M. (1954). The information capacity of the human motor system in controlling the amplitude of movement. <em>Journal of Experimental Psychology</em>, 47(6), 381–391.",
      `W3C. Web Content Accessibility Guidelines (WCAG) 2.2. ${link("https://www.w3.org/TR/WCAG22/")}`,
      "CS 301 Intro to HCI, UI/UX Design Project Requirements, Fall 2026. Used for the operator times.",
    ],
    "ol",
  )}
</section>`;
