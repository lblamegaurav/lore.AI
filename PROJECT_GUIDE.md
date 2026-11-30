# Lore AI — Project & Architecture Guide

> **Purpose:** A simple reference explaining how **Lore AI** is structured, why each technology is used, where every important file lives, and how security works end to end.

---

## 1. What Lore AI Does (In Simple Words)

Lore AI connects **Clients** and **Lawyers** in two separate portals backed by AI:

1. **Client Portal**: Clients describe their legal issue in plain English, answer AI-generated follow-up questions, upload recommended documents, pick a lawyer (registered or demo profile), track appointments/messages, and ask **Ask Lore AI** general or case-specific questions.
2. **Lawyer Portal**: Lawyers see submitted cases, inspect client Q&A and documents, extract text from uploaded PDFs/DOCX/images, generate AI **Case Overviews**, chat privately with **Ask Lore AI** (invisible to the client), message the client directly, and schedule appointments.

---

## 2. Tech Stack — Why We Use Each Tool & How It Works

| Layer | Technology (Version) | Why We Use It | How It Works Here |
| :--- | :--- | :--- | :--- |
| **Web Framework** | Next.js `16.4.6` (App Router + Turbopack) | One codebase for frontend UI, route protection (`proxy.ts`), and backend APIs (`/api/*`). | Renders pages (`src/app/**/page.tsx`), runs server route handlers (`src/app/api/**/route.ts`), and enables `cacheComponents` & `partialPrefetching` in [next.config.ts](next.config.ts). |
| **UI & Styling** | React `19.3.0`, Tailwind CSS `4.3.3`, TypeScript `^5` | Fast component UI, warm dark-navy/gold styling, and compile-time type safety. | Theme tokens live in [globals.css](src/app/globals.css); lawyer dark-mode toggle uses `localStorage` via [useLawyerTheme.ts](src/lib/useLawyerTheme.ts). |
| **Auth, DB & Storage** | Supabase (`@supabase/ssr` `0.12.7`, `@supabase/supabase-js` `2.119.2`) | Managed email/password Auth, PostgreSQL with Row Level Security (RLS), and private file storage without building custom auth servers. | Browser reads public URL + publishable key; server/API routes read HTTP-only auth cookies via `cookies()` in [server.ts](src/lib/supabase/server.ts). |
| **AI Engine** | Google Gemini (`@google/genai` `3.6.1`, `gemini-3.5-flash-lite`) | Powers dynamic intake questioning, document summaries, lawyer case overviews, image OCR, and client/lawyer Q&A. | Called **only on the server** through [gemini.ts](src/lib/gemini.ts) so `GEMINI_API_KEY` never reaches the browser. |
| **Document Parsing** | `pdf-parse` `2.4.5`, `mammoth` `1.13.0` | Extracts plain text from uploaded legal documents so Gemini can read and cite them. | [documentExtractor.ts](src/lib/documentExtractor.ts) parses `.pdf`, `.docx`, `.txt/.md/.csv`, and uses Gemini Vision for `.jpg/.png/.webp`. |
| **Hosting** | Vercel (`loreai`) | Zero-config Next.js hosting, HTTPS, and encrypted server environment variables. | Production URL: https://loreai-sable.vercel.app (GitHub repo: https://github.com/lblamegaurav/lore.AI). |

---

## 3. System Architecture (How Everything Connects)

```mermaid
flowchart TD
    User["User Browser (Client or Lawyer)"] --> Proxy["src/proxy.ts (Session Gate for /client/* and /lawyer/*)"]
    Proxy --> Pages["Next.js Pages (Login, Client Portal, Lawyer Portal)"]
    Pages -->|"Auth & Data (Publishable Key + Cookie)"| SupabaseAuth["Supabase Auth + Postgres (RLS Enforced)"]
    Pages -->|"File Upload / 60s Signed URL"| SupabaseStorage["Supabase Private Bucket: case-documents"]
    Pages -->|"POST /api/ai/*"| ApiRoutes["Next.js Server API Routes"]
    ApiRoutes -->|"Verify Session & Role via Cookie"| SupabaseAuth
    ApiRoutes -->|"Download & Extract Text"| DocExtractor["documentExtractor.ts (pdf-parse / mammoth)"]
    ApiRoutes -->|"Server-Only GEMINI_API_KEY"| Gemini["Google Gemini API (gemini-3.5-flash-lite)"]
```

### How Key Flows Work Step-by-Step

1. **Signup & Login Flow**
   - User opens `/login?portal=client` or `/login?portal=lawyer` in [src/app/login/page.tsx](src/app/login/page.tsx).
   - Browser calls `supabase.auth.signUp()` (passing `role: portalParam` in user metadata) or `supabase.auth.signInWithPassword()`.
   - Inside PostgreSQL, the trigger `on_auth_user_created` runs `public.handle_new_user()` and automatically creates the user's row in `public.users` with `role = 'client'` or `'lawyer'`.
   - On sign-in, the app checks `public.users.role` so a client cannot sign into the Lawyer Portal (and vice versa), then redirects to `/client/dashboard` or `/lawyer/dashboard`.
   - If email confirmation links or PKCE codes are used, [src/app/auth/callback/route.ts](src/app/auth/callback/route.ts) exchanges the code/token for a session cookie on the server.

2. **Client Case Intake & Submission Flow**
   - Client writes their problem in plain text → `POST /api/ai/intake/next` (`validate_initial`) checks it's a real legal issue, detects the category, and asks the first follow-up question.
   - Each answer goes to `POST /api/ai/intake/next` (`next_question`), then `summarize_and_recommend` builds a structured summary and suggests 2–4 specific documents.
   - Client chooses either a **verified registered lawyer** (fetched from `public.users` where `role = 'lawyer'`) or a **demo profile** ([src/data/demoLawyers.ts](src/data/demoLawyers.ts)).
   - `submitCaseRecord()` in [src/lib/supabase/caseService.ts](src/lib/supabase/caseService.ts) saves the case in `public.cases`, Q&As in `public.case_intake_answers`, files in private bucket `case-documents`, and file metadata in `public.case_documents`. *(If Supabase is unconfigured or user isn't logged in, it falls back to browser `localStorage` via [src/lib/caseStore.ts](src/lib/caseStore.ts).)*

3. **Lawyer Workspace & AI Intelligence Flow**
   - Lawyer opens `/lawyer/cases/[id]` ([src/app/lawyer/cases/[id]/page.tsx](src/app/lawyer/cases/%5Bid%5D/page.tsx)).
   - Right panel automatically generates (or loads cached) a 14-section **Case Overview** via `POST /api/ai/overview`.
   - Clicking **Analyze with AI** on any document calls `POST /api/ai/extract-document`, which downloads the file from private storage, extracts text (`pdf-parse` / `mammoth` / Gemini image OCR), and saves it in `case_documents.extracted_text`.
   - **Ask Lore AI** tab calls `POST /api/ai/query`, answering using ONLY the case record and extracted docs, saving chat history privately in `public.ai_query_messages`.

---

## 4. Location of Every Important File

### Root Configuration & Environment
| File | What It Does |
| :--- | :--- |
| `.env.local` | **Gitignored (local only).** Holds real `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, and `GEMINI_MODEL`. |
| [.env.example](.env.example) | Safe placeholder template committed to GitHub so teammates know which 4 env vars to set. |
| [.gitignore](.gitignore) | Blocks `.env*` (except `!.env.example`), `node_modules`, `.next/`, and `.vercel` from being committed. |
| [next.config.ts](next.config.ts) | Enables `cacheComponents`, `partialPrefetching`, and Turbopack CSS rules. |
| [package.json](package.json) | Declares scripts (`dev`, `build`, `start`, `lint`) and all npm dependencies. |

### Core Auth, Proxy & Supabase Helpers
| File | What It Does |
| :--- | :--- |
| [src/proxy.ts](src/proxy.ts) | Next.js 16 request proxy (replaces deprecated `middleware.ts`). Refreshes session cookies and redirects unauthenticated users away from `/client/*` and `/lawyer/*` to `/login?portal=...`. |
| [src/lib/supabase/config.ts](src/lib/supabase/config.ts) | Centralizes static `process.env.NEXT_PUBLIC_*` reads (required so Next.js inlines them in browser bundles) with `.trim()` and publishable-key fallbacks. |
| [src/lib/supabase/client.ts](src/lib/supabase/client.ts) | Browser-side Supabase client (`createBrowserClient`). |
| [src/lib/supabase/server.ts](src/lib/supabase/server.ts) | Server-side Supabase client (`createServerClient`) wired to Next.js `cookies()`. |
| [src/app/auth/callback/route.ts](src/app/auth/callback/route.ts) | `GET /auth/callback` handler that exchanges PKCE `code` or `token_hash` for a session and safely redirects to the user's portal dashboard. |
| [src/lib/supabase/caseService.ts](src/lib/supabase/caseService.ts) | All client-to-Supabase data helpers: `fetchRegisteredLawyers`, `getDocumentSignedUrl`, `fetchSharedCases`, `submitCaseRecord`, `sendCaseMessage`, `saveCaseAppointment`. |
| [src/lib/supabase/aiCaseContext.ts](src/lib/supabase/aiCaseContext.ts) | Server-side authorization guard (`getAuthorizedLawyerCaseContext`) used by lawyer AI APIs to verify user session + `role === 'lawyer'` + assemble full case text. |

### Frontend Pages & Components
| File | Route / Purpose |
| :--- | :--- |
| [src/app/page.tsx](src/app/page.tsx) | `/` — Landing page with **Client Portal** and **Lawyer Portal** entry cards. |
| [src/app/login/page.tsx](src/app/login/page.tsx) | `/login` — Shared Sign In / Sign Up UI driven by `?portal=client` or `?portal=lawyer`. |
| [src/app/client/dashboard/page.tsx](src/app/client/dashboard/page.tsx) | `/client/dashboard` — Client Home, AI-guided New Case intake wizard, Document collection, 10-Lawyer marketplace, and Old Cases list. |
| [src/app/client/cases/[id]/page.tsx](src/app/client/cases/%5Bid%5D/page.tsx) | `/client/cases/[id]` — 3-column Client Case Workspace (Appointments, Intake + Direct Chat with Lawyer, Resources & Upload). |
| [src/app/client/ask-ai/page.tsx](src/app/client/ask-ai/page.tsx) | `/client/ask-ai` — Client's general/case-contextual AI assistant with saved conversation sidebar. |
| [src/app/lawyer/dashboard/page.tsx](src/app/lawyer/dashboard/page.tsx) | `/lawyer/dashboard` — Lawyer stats (New / Ongoing / Completed) and case cards. |
| [src/app/lawyer/cases/[id]/page.tsx](src/app/lawyer/cases/%5Bid%5D/page.tsx) | `/lawyer/cases/[id]` — 3-column Lawyer Workspace (Client/Lawyer Docs + Extract AI, Client Chat vs Private Ask Lore AI, AI Case Summary + Appointment scheduler). |
| [src/components/Navbar.tsx](src/components/Navbar.tsx) | Shared top navigation bar showing portal badge, logged-in email, theme toggle (lawyer), and logout button. |
| [src/components/StatusBadge.tsx](src/components/StatusBadge.tsx) | Status pill (`new`, `ongoing`, `completed`). |

### AI & Document Libraries + API Endpoints
| File | Endpoint / Role |
| :--- | :--- |
| [src/lib/gemini.ts](src/lib/gemini.ts) | Initializes singleton `GoogleGenAI` with `GEMINI_API_KEY`, sets 25s timeout in `generateGeminiText`, and formats errors safely. |
| [src/lib/documentExtractor.ts](src/lib/documentExtractor.ts) | Extracts text from `.txt/.md/.csv`, `.docx`, `.pdf`, and images (`.jpg/.jpeg/.png/.webp`). |
| [src/app/api/ai/health/route.ts](src/app/api/ai/health/route.ts) | `GET /api/ai/health` — Quick health check verifying Gemini API connectivity. |
| [src/app/api/ai/intake/next/route.ts](src/app/api/ai/intake/next/route.ts) | `POST /api/ai/intake/next` — Validates initial issue, generates dynamic follow-up questions, and produces structured summary + recommended documents. |
| [src/app/api/ai/intake/upload/route.ts](src/app/api/ai/intake/upload/route.ts) | `POST /api/ai/intake/upload` — Client uploads case document to private storage + extracts text immediately. |
| [src/app/api/ai/lawyer/upload/route.ts](src/app/api/ai/lawyer/upload/route.ts) | `POST /api/ai/lawyer/upload` — Lawyer uploads resource document (`requested_doc_type: "Lawyer Resource"`) + extracts text. |
| [src/app/api/ai/extract-document/route.ts](src/app/api/ai/extract-document/route.ts) | `POST /api/ai/extract-document` — Lawyer triggers text extraction on an existing case document (cached once `completed`). |
| [src/app/api/ai/overview/route.ts](src/app/api/ai/overview/route.ts) | `POST /api/ai/overview` — Generates & caches the 14-section lawyer Case Overview in `cases.ai_overview`. |
| [src/app/api/ai/analysis/route.ts](src/app/api/ai/analysis/route.ts) | `POST /api/ai/analysis` — Generates & caches initial AI Case Analysis in `cases.ai_analysis`. |
| [src/app/api/ai/query/route.ts](src/app/api/ai/query/route.ts) | `GET/POST /api/ai/query` — Private Lawyer-only Q&A grounded in case records (`ai_query_messages`). |
| [src/app/api/ai/client-chat/route.ts](src/app/api/ai/client-chat/route.ts) | `GET/POST /api/ai/client-chat` — Client-only **Ask Lore AI** chat (`client_ai_conversations` + `client_ai_messages`). |

### Database Migrations (`supabase/migrations/`)
Applied in chronological order:
1. [20261128000000_init_lore_ai.sql](supabase/migrations/20261128000000_init_lore_ai.sql) — Core 8 tables, indexes, `current_user_role()`, `handle_new_user()` trigger, RLS, and private `case-documents` storage bucket.
2. [20261128000001_allow_portal_role_on_signup.sql](supabase/migrations/20261128000001_allow_portal_role_on_signup.sql) — Lets signup metadata choose `'client'` or `'lawyer'` (safely clamped to those two values).
3. [20261128000002_allow_viewing_lawyers.sql](supabase/migrations/20261128000002_allow_viewing_lawyers.sql) — Lets authenticated clients list registered lawyers from `public.users`.
4. [20261128000003_ai_layer.sql](supabase/migrations/20261128000003_ai_layer.sql) — Adds `extracted_text`/`extraction_status` on `case_documents`, `ai_overview`/`ai_analysis` on `cases`, and `ai_query_messages` table.
5. [20261128000004_client_ai_conversations.sql](supabase/migrations/20261128000004_client_ai_conversations.sql) — Adds `client_ai_conversations` and `client_ai_messages`.
6. [20261128000005_intelligent_intake.sql](supabase/migrations/20261128000005_intelligent_intake.sql) — Adds `cases.structured_summary`, `case_documents.requested_doc_type`, and draft update policy.
7. [20261128000006_demo_lawyer_assignment.sql](supabase/migrations/20261128000006_demo_lawyer_assignment.sql) — Adds `cases.demo_lawyer_name` and `cases.demo_lawyer_meta` so demo lawyer choices never put fake UUIDs into `lawyer_id`.
8. [20261129000000_lawyer_view_all_cases.sql](supabase/migrations/20261129000000_lawyer_view_all_cases.sql) — Allows any authenticated lawyer to view and manage submitted cases (including demo-lawyer cases).
9. [20261129000001_lawyer_ai_query_access.sql](supabase/migrations/20261129000001_lawyer_ai_query_access.sql) — Aligns `ai_query_messages` and `appointments` update RLS with multi-lawyer demo case access.

---

## 5. Database Schema Overview (11 Tables + 1 Bucket)

- **`public.users`**: Mirrors `auth.users` (`id`, `email`, `full_name`, `role` in `'client' | 'lawyer'`).
- **`public.lawyer_profiles`**: Optional extended lawyer profile (`specialty`, `consultation_fee`, `experience`, `bio`, `is_verified`).
- **`public.cases`**: Case records (`client_id`, `lawyer_id`, `demo_lawyer_name`, `demo_lawyer_meta`, `title`, `description`, `category`, `status`, `ai_overview`, `ai_analysis`, `structured_summary`).
- **`public.case_intake_answers`**: Ordered Q&As collected during client intake.
- **`public.case_documents`**: Document metadata, `storage_path`, `requested_doc_type`, and server-extracted text (`extracted_text`, `extraction_status`).
- **`public.case_messages`**: Direct client ↔ lawyer chat messages (`sender_id`, `sender_role`, `content`).
- **`public.appointments`**: Scheduled consultations (`scheduled_date`, `scheduled_time`, `notes`, `status`).
- **`public.case_updates`**: Lawyer-authored case progress notes.
- **`public.ai_query_messages`**: **Lawyer-only** private AI Q&A history per case.
- **`public.client_ai_conversations` & `public.client_ai_messages`**: **Client-only** Ask Lore AI chat threads.
- **`storage.buckets` (`case-documents`)**: Private (`public: false`) object storage bucket for case files.

---

## 6. Security Model — How Your App Is Protected

1. **Secrets Never Reach the Browser**
   - Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (a public publishable key meant for browsers) are bundled into client JavaScript.
   - `GEMINI_API_KEY` has **no** `NEXT_PUBLIC_` prefix, so Next.js keeps it strictly inside server API routes (`src/app/api/**`), and `.gitignore` keeps `.env.local` out of GitHub.

2. **Edge/Proxy Route Protection (`src/proxy.ts`)**
   - Every request to `/client/*` or `/lawyer/*` passes through [src/proxy.ts](src/proxy.ts), which verifies the user with `supabase.auth.getUser()`. Unauthenticated requests get a `307` redirect to `/login?portal=...`.

3. **PostgreSQL Row Level Security (RLS) on Every Table**
   - Even if someone calls the Supabase REST API directly using the public `sb_publishable_...` key, PostgreSQL enforces RLS on **all 11 tables** in `public` plus `storage.objects`:
     - **Clients** can only read/create their own cases, intake answers, documents, appointments, and `client_ai_*` chats (`auth.uid() = client_id`).
     - **Clients cannot see lawyer private AI notes**: `cases` queries for clients do not expose lawyer `ai_query_messages`, and `ai_query_messages` RLS rejects non-lawyers (`current_user_role() = 'lawyer'`).
     - **Anti-role-escalation**: Users cannot change their own `role` via `UPDATE` on `public.users` (`role = public.current_user_role()`), and `case_messages` enforces `sender_role = public.current_user_role()` so a client cannot spoof a lawyer message (or vice versa).
     - **Non-recursive role lookup**: `public.current_user_role()` uses `SECURITY DEFINER` (`set search_path = public`) so RLS policies can check the caller's role without infinite recursion.

4. **Server-Side API Authorization**
   - Every `/api/ai/*` endpoint checks `supabase.auth.getUser()` first (returning `401` if unauthenticated).
   - Lawyer-only endpoints (`/api/ai/overview`, `/api/ai/analysis`, `/api/ai/query`, `/api/ai/extract-document`, `/api/ai/lawyer/upload`) verify `public.users.role === 'lawyer'` (`403` otherwise).
   - Client-only endpoints (`/api/ai/client-chat`, `/api/ai/intake/upload`) verify `role === 'client'` and case/document ownership (`client_id === user.id`).

5. **Private Storage + Expiring Signed URLs**
   - `case-documents` is `public: false`—direct unauthenticated URLs fail.
   - Downloads require either a `storage.objects` RLS check or a **60-second signed URL** generated via `getDocumentSignedUrl()`.

6. **Safe Auth Redirects**
   - [src/app/auth/callback/route.ts](src/app/auth/callback/route.ts) sanitizes the `next` query parameter (`startsWith("/") && !startsWith("//")`) to block open-redirect attacks.

---

## 7. Quick Reference Links

- **Live App**: https://loreai-sable.vercel.app
- **GitHub Repo**: https://github.com/lblamegaurav/lore.AI
- **Supabase Auth Providers**: https://supabase.com/dashboard/project/ecpmmejwsetirrkanudo/auth/providers
- **Supabase URL Config**: https://supabase.com/dashboard/project/ecpmmejwsetirrkanudo/auth/url-configuration
