# TraceLab

**Full-stack cybersecurity assessment workbench** for HTTP security header analysis, offline URL risk inspection, vulnerability management, VAPT PDF reporting, interactive defensive learning labs, and AI-guided remediation.

## Live Preview

- **Shared App URL:** https://ais-pre-a4olhob3o7u7tpc6ivapab-1040626351055.asia-northeast1.run.app

> *Tip:* Once you publish the app to a permanent public URL, replace the link above with your published URL.

## Core Modules

| Module | Description |
| --- | --- |
| **Dashboard** | Security posture KPIs, severity and remediation status charts, recent assessments, and one-click sample lab data loader. |
| **HTTP Security Header Analyzer** | Evaluates `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, cookie attributes, and disclosure headers using simulated lab targets or pasted raw headers. |
| **URL Security Analyzer** | Static, zero-network URL inspection flagging plaintext HTTP, `@` authority tricks, IP hostnames, punycode/IDN domains, excessive subdomains, suspicious TLDs, shorteners, open-redirect parameters, and double extensions. |
| **Vulnerability Management** | Full CRUD tracking across **Critical**, **High**, **Medium**, and **Low** severities with CVSS scores, CWE references, status transitions, filtering, search, and CSV export. |
| **VAPT Report Generator** | Select tracked findings, draft executive summaries with Gemini, store report metadata in Firestore, and export formatted PDF reports (`jsPDF` + `jspdf-autotable`). |
| **Interactive Learning Lab** | 6 hands-on defensive cybersecurity modules with code/configuration examples and graded quizzes saved to each user's profile. |
| **AI Cybersecurity Assistant** | Server-side Gemini assistant supporting multi-turn guidance, safe markdown rendering, and optional workspace context from your findings and assessments. |
| **Assessment History** | Searchable, filterable history of saved header and URL assessments with detail inspection and remediation handoff. |
| **Authentication & Profile** | Google Sign-In via Firebase Authentication with isolated per-user analyst profiles and workspace data. |

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, `react-markdown`, `jsPDF`
- **Backend:** Node.js, Express, Zod validation
- **Database & Auth:** Firebase Authentication (Google Sign-In) & Cloud Firestore
- **AI Integration:** `@google/genai` (server-side Gemini Interactions API)

## Project Structure

```text
├── server.ts                  # Express server & Vite middleware entry point
├── server/
│   ├── analyzers.ts           # HTTP header & static URL risk analysis engines
│   └── gemini.ts              # Server-side Gemini API helper
├── src/
│   ├── App.tsx                # Auth gate, responsive sidebar shell & routing
│   ├── types.ts               # Shared TypeScript interfaces
│   ├── data/lessons.ts        # Interactive Learning Lab curriculum & quizzes
│   ├── lib/
│   │   ├── firebase.ts        # Firebase SDK initialization & error wrapper
│   │   ├── data.ts            # Firestore CRUD operations & Zod validation
│   │   └── pdf.ts             # VAPT PDF report generator
│   └── components/            # Modular views (Dashboard, Analyzers, Reports, etc.)
├── firestore.rules            # Hardened per-owner Firestore security rules
├── firebase-blueprint.json    # Data model blueprint
├── security_spec.md           # Firestore security invariants & test scenarios
└── .env.example               # Environment variable template (no secrets)
```

## Local Development

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your values:

   ```bash
   cp .env.example .env
   ```

   Required variables:
   - `GEMINI_API_KEY` — Gemini API key (kept strictly server-side)
   - `APP_URL` — Application base URL

3. **Run the development server**

   ```bash
   npm run dev
   ```

   The app runs at `http://localhost:3000`.

4. **Type-check and build**

   ```bash
   npm run lint
   npm run build
   npm start
   ```

## Security & Ethical Use

- **No unauthorized scanning:** TraceLab performs only offline/simulated HTTP header checks and static URL parsing. No outbound network requests are made to inspected hosts.
- **Server-side API keys:** `GEMINI_API_KEY` is accessed exclusively in backend routes (`server/gemini.ts`) and never exposed to client bundles.
- **Strict data isolation:** Firestore security rules enforce per-user ownership, verified accounts, strict key allowlists, and size limits on all collections. Review and customize `firestore.rules` for your deployment before sharing broadly.
- **Secrets excluded:** `.gitignore` ignores `.env*` files so credentials are not committed to GitHub.
