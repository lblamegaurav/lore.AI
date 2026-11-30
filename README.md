### Lore AI – Project Overview ( Live Production App: https://loreai-sable.vercel.app )

Lore AI is an AI-powered legal assistance platform that connects people who need legal help with lawyers. Its main aim is to make the process of getting legal assistance simpler, faster, and easier to understand, even for people who don't have much legal knowledge.

A client can create a new case by explaining their legal problem in simple, everyday language. Instead of filling out a long, complicated form, the AI assistant asks relevant follow-up questions to understand what happened, gathers important details, and helps prepare a clear summary of the case. It can also suggest relevant documents that the client may need to provide.

Based on the case category, such as criminal law, property disputes, or employment issues, Lore AI helps clients discover suitable lawyers. Clients can view lawyer profiles, compare their experience and fees, and select a lawyer for their case.

Once a case is submitted, the client and lawyer can communicate through a dedicated chat, share documents, and schedule appointments. Clients can also view their existing cases, check their progress, and access important case-related information in one place.

For lawyers, Lore AI provides a dedicated workspace where they can manage incoming cases, review case details, communicate with clients, organize documents, and manage appointments. It also includes Ask Lore AI, a private AI assistant that helps lawyers understand case information and documents, generate case summaries, and get AI-powered assistance with their work.

Overall, Lore AI brings clients, lawyers, case information, communication, and AI assistance together in one platform. The goal is not to replace lawyers or provide a final legal judgment, but to make legal services more accessible and help both clients and lawyers manage the legal process more efficiently.
# Lore AI

A unified legal intelligence platform built with **Next.js 16 (App Router + Turbopack)**, **Supabase (Auth, Postgres with RLS, Private Storage)**, and **Google Gemini (`@google/genai`)**, connecting clients and lawyers through guided case intake, document extraction, case workspaces, and AI legal assistance.

**Live Production App:** https://loreai-sable.vercel.app  
**Architecture, File Map & Security Guide:** [PROJECT_GUIDE.md](PROJECT_GUIDE.md)

## Local Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` and fill in your Supabase and Gemini credentials:

   ```bash
   cp .env.example .env.local
   ```

   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (legacy anon key or `sb_publishable_...` key)
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)

3. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Supabase Setup

If connecting to a new Supabase project, apply all SQL migrations in `supabase/migrations/` in filename order:

1. `20261128000000_init_lore_ai.sql`
2. `20261128000001_allow_portal_role_on_signup.sql`
3. `20261128000002_allow_viewing_lawyers.sql`
4. `20261128000003_ai_layer.sql`
5. `20261128000004_client_ai_conversations.sql`
6. `20261128000005_intelligent_intake.sql`
7. `20261128000006_demo_lawyer_assignment.sql`
8. `20261129000000_lawyer_view_all_cases.sql`
9. `20261129000001_lawyer_ai_query_access.sql`

In **Supabase Dashboard → Authentication**:
- Under **Providers → Email**, disable **Confirm email** for instant portal signup/login (or keep it enabled with `/auth/callback` configured).
- Under **URL Configuration**, set **Site URL** to your deployed URL (e.g. `https://loreai-sable.vercel.app`) and add `http://localhost:3000/auth/callback`, `http://localhost:3000/**`, and `<your-vercel-url>/auth/callback` to **Redirect URLs**.

## Verification Commands

```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm run build
```
