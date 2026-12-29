# Gentian Pharmacy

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
| Customer | `ayesha@example.com` | `gentian-demo` |
| Pharmacist | `pharmacist@example.com` | `gentian-demo` |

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

## Folders

| Folder | Contents |
|---|---|
| `backend/` | FastAPI and SQLite |
| `frontend/` | React, TypeScript and Tailwind CSS |
| `design/` | Colours and sizes, navigation and KLM data, shared by the code, the Figma file and the report |
| `report/` | Source of the project report |
