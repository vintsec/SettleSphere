# SettleSphere AI

**SettleSphere AI** (`settlesphere`) — Authorized AI debt resolution specialist and amicable WhatsApp desk representing Omkara Assets Reconstruction Pvt. Ltd. / Phoenix ARC for 180+ DPD retail One-Time Settlement (OTS) portfolios.

- **Live Demo:** [https://credsettle.tech](https://credsettle.tech)
- **Repository:** [https://github.com/vintsec/SettleSphere](https://github.com/vintsec/SettleSphere)

---

## Implemented Features

- **6 Ordered Navigation Tabs:** Overview & ROI, How It Works, WhatsApp Agent & Scenarios, Sheet 1 Manager Upload, Sheet 3 Daily Log, and Sheet 2 Master Sync.
- **Interactive Portfolio Economics Simulator:** Models pool face value, cash recovery rates, and agency contingency fees.
- **Interactive Resolution Guide & OTS Offer Ladder:** Explores Anchor, Target, and Hard Floor settlement tiers.
- **Aarav WhatsApp Agent Chat:** Real-time conversational AI grounded in live Firestore borrower rows with model attribution badges, quick action pills, and Hindi/English tone.
- **Hardship Document Upload & Storage:** GCS / Firebase Storage artifact attachment upload for verified medical and job-loss relief.
- **ARC Manager Gating & Approvals:** Human-gated counter-offer sign-off workflow and outreach kill-switch controls.
- **Simulated WhatsApp UPI Settlement:** Payment confirmation workflow generating UTR references, closing accounts, and triggering No-Dues automation.
- **Audit Logs & Backups:** Immutable audit trail table and snapshot backup management.

---

## Tech Stack

- **Frontend:** React (`^19.0.1`), React DOM (`^19.0.1`), Vite (`^8.3.0`, `@vitejs/plugin-react: ^6.1.1`), Tailwind CSS (`^4.3.3`, `@tailwindcss/vite: ^4.3.3`), Lucide React (`^0.546.0`), Motion (`^12.23.24`), Firebase (`^13.5.0`).
- **Backend & Edge:** Express (`^4.21.2`), Dotenv (`^17.2.3`), Cloudflare Workers (`wrangler`, `@cloudflare/workers-types`).
- **AI SDK:** `@google/genai` (`^2.4.0`).
- **Dev Tooling:** TypeScript, `tsx`, `esbuild`, `autoprefixer`, `@types/*`.

---

## Architecture & Folder Structure

- **Frontend SPA (`src/`):** `src/App.tsx`, `src/components/HowItWorksTab.tsx`, `src/lib/firebase.ts`.
- **Local Server (`server.ts`):** Express server on port 3000 with Vite development middleware exposing `/api/negotiate`.
- **Edge Runtime (`worker/`):** Cloudflare Worker (`worker/index.ts`) handling `/api/negotiate` and edge-compatible Firestore REST queries (`worker/firestoreClient.ts`).
- **Wrangler Config (`wrangler.jsonc`):** Binds `ASSETS` (`./dist`, `run_worker_first: ["/api/*"]`), `AI` (Workers AI binding), and non-secret `vars`.
- **Public Assets (`public/assets/aistudio/`):** Three synchronized CSV baseline datasets for manager uploads, master ledgers, and daily logs.

---

## AI & Gateway Architecture

- **Primary (Gemini First):** `@google/genai` invoking `models/gemini-3.5-flash-lite` with compliance and JSON response formatting instructions.
- **Secondary Fallback:** Cloudflare AI Gateway (`custom/my-auto`).
- **Tertiary Fallback:** Cloudflare Workers AI binding (`env.AI.run`) executing `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- **Local Fallback:** Rule-based deterministic fallback if external APIs time out.

---

## Configuration & Required Runtime Secrets (Names Only)

- **Non-secret config / bindings (`wrangler.jsonc`):** 
  - `CF_ACCOUNT_ID`
  - `CF_GATEWAY_ID`
  - `FIREBASE_PROJECT_ID`
  - `FIREBASE_DATABASE_ID`
  - `FIREBASE_AUTH_DOMAIN`
  - `FIREBASE_STORAGE_BUCKET`
  - `ASSETS`
  - `AI`
- **Required runtime secrets / env vars:** 
  - `GEMINI_API_KEY`
  - `VITE_GEMINI_API_KEY`
  - `CF_API_TOKEN`
  - `FIRESTORE_BEARER_TOKEN`
  - `FIREBASE_API_KEY`

---

## Available Scripts (`package.json`)

- `npm run dev` (`tsx server.ts`)
- `npm run build` (`vite build`)
- `npm run preview` (`vite preview`)
- `npm run clean` (`rm -rf dist server.js`)
- `npm run lint` (`tsc --noEmit`)
