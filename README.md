# Farooq Pharmacy

By Muhammad Azeem Ahmad, 2024-CS-63, Section B.

Pharmacy website for the CS 301 Intro to HCI project (UET Lahore, Fall 2026). Customers search for medicines, order them and follow the delivery. A pharmacist checks every prescription before an order is sent.

The pharmacy, prices, people and prescriptions are invented. This is a student project, not a shop.

## Run it

You need [uv](https://docs.astral.sh/uv/) and Node.js 22 or later. Use two terminals.

**1. Back end**

```bash
cd backend
uv sync
uv run python -m app.seed
uv run uvicorn --factory app.main:create_app
```

**2. Front end**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

| Demo account | Email | Password |
|---|---|---|
| Customer | `ayesha@example.com` | `farooq-demo` |
| Pharmacist | `pharmacist@example.com` | `farooq-demo` |

`uv run python -m app.seed --reset` puts the demo data back to its starting point. API documentation is at http://localhost:8000/docs.

## Screens

| ID | Screen | Address | Who |
|---|---|---|---|
| S1 | Shop | `/` | Anyone |
| S2 | Medicine details | `/medicines/:slug` | Anyone |
| S3 | Cart | `/cart` | Anyone |
| S4 | Checkout | `/checkout` | Customer |
| S5 | My orders | `/orders` | Customer |
| S6 | Sign in / create account | `/sign-in` | Anyone |
| S7 | Prescription review | `/review` | Pharmacist |

## Tests

```bash
cd backend && uv run pytest -n 2 --cov        # API
cd frontend && npm run test:coverage          # components
cd frontend && npm run test:e2e               # whole site in a browser
```

The browser tests start their own servers and use a separate database. The first run needs `npx playwright install --with-deps chromium`.

The browser tests take a server that already runs on port 8011 (API) or 4183 (site). On WSL, start both first if the tests seem to wait forever:

```bash
cd backend && export FAROOQ_DATABASE_URL=sqlite:///data/e2e.db FAROOQ_UPLOAD_DIR=data/e2e-prescriptions && uv run python -m app.seed --reset && uv run uvicorn --factory app.main:create_app --port 8011
cd frontend && npm run build && FAROOQ_API=http://127.0.0.1:8011 npx vite preview --port 4183
```

## Figma file

`design/figma-plugin/` holds a small Figma plugin that draws the whole design file: site map, user flow, design standards, wireframes and the clickable final screens.

1. In the Figma desktop app, create a new, empty design file.
2. Open Plugins, Development, Import plugin from manifest, and choose `design/figma-plugin/manifest.json`.
3. Run Plugins, Development, Farooq Pharmacy. It reports how many screens it drew.
4. Select a starting point on page 3 and press Play to click through the design.

After a change to the site, `npm run figma` in `frontend/` updates the plugin, and `npm run capture` takes the screenshots again. Both read the built site at http://localhost:4173, so run `npm run build && npx vite preview` and the back end first.

## Report

1. Copy `report/student.example.json` to `report/student.json` and fill it in. Git ignores this file.
2. Run `node report/build.mjs`. The PDF is saved in `report/build/`, named after the roll number.

Empty values appear in the PDF as yellow blanks. The navigation table, diagrams and KLM tables are printed from `design/`, and `npm run check:navigation` in `frontend/` confirms that no control is missing from the table.

## Folders

| Folder | Contents |
|---|---|
| `backend/` | FastAPI and SQLite |
| `frontend/` | React, TypeScript and Tailwind CSS |
| `design/` | Colours and sizes, navigation and KLM data, shared by the code, the Figma file and the report |
| `report/` | Source of the project report |
