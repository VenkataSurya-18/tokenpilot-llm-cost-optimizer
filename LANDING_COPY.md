# Landing Page Copy — TokenPilot

**Product:** TokenPilot — *Spend less. Build more.*
**Fictional Company Context:** Built by **Meterline** (fictional committed-capacity and routing gateway company created for the Credex Web Development Internship Round 1 Assignment).

## Hero Section

- **Hero Headline (6 words, limit ≤ 10):**
  > Cut Your LLM Bill Without Guesswork.

- **Subheadline (16 words, limit ≤ 25):**
  > Compare AI models, uncover hidden savings, and optimize your API costs with transparent, evidence-backed recommendations.

- **Primary CTA:**
  > Calculate My Savings

- **Secondary CTA:**
  > Try an Example

## Social Proof / Illustrative Scenario Block (Mocked / Illustrative)

> **[Illustrative Scenario — Labeled Mocked for Assignment Context]**
> *Note: TokenPilot has not yet launched publicly; the example below illustrates a realistic workload modeled on published provider pricing rather than a customer testimonial.*
>
> **Example Workload (Illustrative):** A SaaS support team running 40,000 monthly chat conversations (3,000 input / 450 output tokens, 65% repeated system/knowledge prefix) on a flagship model plus a nightly batch job tagging 200,000 support tickets.
> - **Baseline monthly spend:** Calculated deterministically from published per-1M-token rates.
> - **Optimization levers evaluated sequentially:** Quality-filtered model downgrade, prompt caching (with write/read amortization), 24-hour batch API pricing, easy-request routing (30% split), and Meterline's hypothetical 20% committed-capacity discount.
> - **Key design promise:** No email or login required to inspect the full math, model alternatives, or pricing sources.

## Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
Your calculator inputs stay in your browser's `localStorage` so you do not lose work on refresh. If you use the plain-English intake, your description is sent once to our server-side parser to extract structured fields and is not persisted. We only store your workload snapshot (stripped of any contact info on public links) in PostgreSQL if you explicitly choose to save or share a report.

### 2. How accurate is this?
All token prices come directly from official provider pricing pages (checked during submission week and documented in `PRICING_SOURCES.md`), and all math is deterministic code with zero LLM guesswork. Savings from model downgrades, prompt caching, batch APIs, and routing still depend on your real traffic mix and cache hit rates, so you should benchmark any recommended model on representative production prompts before switching.

### 3. Why don't you just stack every discount together?
Stacking incompatible discounts inflates savings estimates and breaks user trust. TokenPilot evaluates downgrade and routing as mutually exclusive model-allocation strategies, applies caching and batch only where the selected model and provider actually support them together, and steps through a sequential waterfall so every lever reconciles to the penny.

### 4. Can I use TokenPilot without signing up or entering an email?
Yes. You can add workloads, run the full optimization engine, inspect alternative models, and view every source link without logging in or sharing an email address. Email is only requested optionally after you see your results if you want a report link emailed to you, price-drop alerts, or a consultation request with Meterline.

### 5. What is Meterline, and what does the 20% committed capacity lever mean?
Meterline is a fictional company created for this internship assignment that sells committed-use LLM API capacity at a discount and operates a quality-aware routing gateway. The 20% committed-capacity lever is explicitly labeled in the dashboard as an assignment assumption layered onto eligible remaining spend, separate from verified public provider discounts.
