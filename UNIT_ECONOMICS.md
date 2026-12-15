# Unit Economics — TokenPilot & Meterline

*Disclosure: Meterline is a fictional company created for the Credex assignment. All customer values, margins, conversion rates, and labor costs below are explicit planning assumptions used to evaluate business viability, clearly separated from verified provider token prices.*

## 1. Value of a Converted Customer (Assumptions)

Assume Meterline targets teams spending **$4,000/month** on LLM APIs who want committed-capacity discounts and managed routing:
- **Gross API spend routed through Meterline:** $4,000/month ($48,000/year)
- **Assumed Meterline blended take-rate / gross margin on committed capacity + gateway routing:** **15%** of managed spend (Meterline buys wholesale committed capacity at ~28–35% off list, passes 20% discount to the customer, and captures ~10–15% gross margin plus a small platform fee).
- **Monthly Gross Profit per Customer:** `$4,000 × 15% = $600/month`
- **Annual Gross Profit (ARR Margin Contribution) per Customer:** `$600 × 12 = $7,200/year`
- **Assumed Average Customer Lifetime (24 months, ~4.2% monthly churn):**
  - **LTV (Gross Profit):** `$600 × 24 = $14,400`
- **Assumed Direct SaaS/Contract Revenue (for ARR math):** If Meterline recognizes the managed platform fee + spread as **$600/month net revenue ($7,200 ARR/customer)** (conservative net-revenue basis rather than gross API pass-through):
  - **1 converted customer = $7,200 ARR** (at ~80% software/routing gross margin after gateway infra, ~$5,760/yr gross profit; LTV ≈ $11,520 over 24 months). Let's use the conservative **$7,200 net ARR / $5,760 annual gross profit** baseline below.

## 2. Customer Acquisition Cost (CAC) by Organic Channel

Even with **$0 paid ad spend**, founder/engineer time has real opportunity cost (assumed at **$60/hour** blended engineering/founder labor):
- **Channel A — Hacker News / Reddit / Discord Technical Launch:**
  - Labor: 12 hours writing, launching, and answering threads = `$720`.
  - Expected signups/leads: 20 qualified leads -> 2 paying customers.
  - **CAC:** `$720 / 2 = $360` per customer.
- **Channel B — Direct Founder Teardowns & Community Audits:**
  - Labor: 15 hours building custom audit links for 25 founders = `$900`.
  - Expected paying customers: 3 paying customers.
  - **CAC:** `$900 / 3 = $300` per customer.
- **Channel C — Viral `/report/[id]` Sharing Loop:**
  - Labor: 5 hours/month maintaining catalog + ~`$2/month` AI intake + Resend free/low tier.
  - Expected paying customers from shared links: 2/month -> **CAC ≈ $155**.
- **Infra cost per 1,000 calculations:** `< $1.00` (AI intake capped at <=$5/day; Supabase + Vercel free/Pro tiers ~$45/mo fixed).
- **Blended Early CAC:** **~$300–$400** (LTV:CAC ratio ≈ `11,520 / 350 ≈ 33:1`, payback < 1 month).

## 3. Required Funnel Conversion Rates & Break-Even

Assume a conservative funnel from completed high-savings reports (`>$1,000/mo` savings):
- **Completed report -> Lead / Call Booked:** **12%** (industry benchmark for high-intent interactive ROI tools: 8–15%)
- **Call Booked -> Paying Customer:** **25%**
- **End-to-End Report -> Paying Customer:** `12% × 25% = 3.0%`
- **Break-even check:** At `$360` CAC and `$480/month` gross profit per customer (`$600 × 80%`), payback is **0.75 months**. Even if end-to-end conversion drops to **1.0%** (requiring 100 completed reports per customer, ~$15/customer in infra + founder triage time if automated), LTV:CAC remains >10:1 as long as sales calls stay focused on teams with `>$1,000/mo` savings.

## 4. Path to $1M ARR in 18 Months (Math & Sensitivity)

To reach **$1,000,000 net ARR** at **$7,200 net ARR/customer**:
- **Customers needed:** `$1,000,000 / $7,200 ≈ 139 active paying customers` (accounting for ~15% annual churn, we must acquire ~160 total customers over 18 months, or **~9 new customers/month**).
- **At 3.0% report-to-customer conversion:** Requires `9 / 0.03 = 300 qualified completed reports/month` (~10/day), or ~900–1,000 calculator visits/month.
- **Sensitivity Analysis:**
  - *Downside case (1.5% conversion, $5,000 net ARR/customer):* Needs 200 active customers (~13/month), requiring ~870 completed reports/month (~2,600 visits/month). Still achievable via organic SEO, pricing-change alerts, and developer content, or by adding a small self-serve routing tier ($99/mo) for sub-$1k/mo teams.
  - *Upside case (4% conversion, $12,000 net ARR/customer from Series B teams):* Needs only ~84 active customers (~5/month, or ~125 reports/month).
