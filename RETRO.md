# Retrospective — TokenPilot

> **Draft Status:** Prepared from Day 1 engineering evidence; finalize and personalize all 5 answers (150–400 words each) after completing the 6-day build, user conversations, and live deployment.

## 1. What was the hardest bug you hit, and how did you find it?

_[Placeholder for final Day 6 reflection — candidate Day 1 evidence: the offline `next/font/google` build failure and React 19 `react-hooks/set-state-in-effect` ESLint error discovered when running `npm run lint && npm run build`, plus any deeper integration bugs encountered during Supabase/Vercel/Playwright wiring on Days 2–6.]_

## 2. What decision did you reverse during the week, and what changed your mind?

_[Placeholder for final Day 6 reflection — candidate Day 1 evidence: initially wiring `next/font/google` for Inter and JetBrains Mono, then reversing to a system UI + monospace stack after observing `next build` fail in offline environments and recognizing the mobile Lighthouse performance benefit of eliminating third-party font fetches.]_

## 3. How did your intake prompt evolve?

_[Placeholder for final Day 6 reflection — include a concrete input that broke an early version (e.g. `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets"` collapsing into 1 workload or emitting legacy `"gpt-4o"` instead of catalog IDs) and how injecting the verified `MODEL_CATALOG` list plus multi-job splitting fixed it.]_

## 4. How did you use AI coding tools?

_[Honest disclosure draft — confirm and personalize before submission]_
I used Antigravity (powered by Gemini) as a coding and architecture assistant across scaffolding, TypeScript type design, test generation, and documentation drafting. I did not trust the assistant blindly on model prices, provider discount stacking rules, or build status: I verified December 2026 pricing and caching/batch policies from official provider documentation, caught peer-dependency constraints (`eslint-config-next` requiring `typescript < 6.1.0`), and ran `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` directly after changes. _[Add one specific mistake you personally caught and corrected during code review or testing across Days 2–6.]_

## 5. Self-Ratings (1–10)

- **Discipline:** _[X/10 — one sentence of honest reasoning based on actual 6-day commit cadence and build log]_
- **Code quality:** _[X/10 — one sentence of honest reasoning]_
- **Design sense:** _[X/10 — one sentence of honest reasoning]_
- **Problem-solving:** _[X/10 — one sentence of honest reasoning]_
- **Product thinking:** _[X/10 — one sentence of honest reasoning]_
