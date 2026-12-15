# Product Metrics — TokenPilot

TokenPilot is an episodic FinOps and lead-generation tool: an engineering lead runs an audit during quarterly budgeting, after an unexpected API bill spike, or before launching a new feature—not every morning. Optimizing for Daily Active Users (DAU) would incentivize noisy spam rather than trust.

## North Star Metric

**Qualified Savings Reports Saved or Shared (`>$500/mo` potential savings)**

*Why it matters:* It captures both halves of the value exchange in one signal. A user only saves or shares a report when (1) they entered a real workload with meaningful spend and (2) they trusted TokenPilot's waterfall math and quality trade-offs enough to email it to themselves or paste `/report/[id]` into a team Slack channel.

## Three Supporting Input Metrics

1. **Calculator Completion Rate** (`Calculate Savings clicked / Calculator page sessions`): Measures whether plain-English intake and the multi-workload form feel fast enough or create friction around token estimates.
2. **Share & Save Rate** (`Public reports created or emailed / Completed calculations`): Measures user trust in the recommendations, chart clarity, and absence of obvious math errors.
3. **High-Intent Consultation Conversion** (`Meterline call requests / Reports with >$1,000/mo savings`): Validates whether Meterline's core ICP responds to the high-savings call-to-action.

## Initial Instrumentation Priorities

Instrument these four server/client events first (privacy-safe, zero PII in event properties):
1. `intake_parsed` (properties: `success`, `fallback_code`, `workload_count`, `inferred_field_count`)
2. `calculation_completed` (properties: `workload_count`, `savings_band`, `has_provider_savings`)
3. `report_saved_or_copied` (properties: `trigger`: `copy_link` | `email_form`)
4. `lead_submitted` (properties: `cta_intent`, `email_delivery_status`)

## Thresholds That Trigger a Strategy Change

- **If Calculator Completion Rate < 25% after 200 sessions:** Users are getting stuck estimating token counts; prioritize shipping Bonus #1 (OpenAI/Anthropic CSV usage import) and simpler token presets.
- **If Share & Save Rate < 10% across 100 completed calculations:** Users do not trust or need the snapshot; run user interviews on why the numbers felt unconvincing (e.g. missing models, unclear quality tiers).
- **If High-Intent Consultation Conversion < 3% on >$1k/mo reports:** High-spend teams want self-serve routing or code snippets rather than a sales call; pivot the CTA from a consultation form to a self-serve gateway proxy trial or Terraform/SDK quickstart.
