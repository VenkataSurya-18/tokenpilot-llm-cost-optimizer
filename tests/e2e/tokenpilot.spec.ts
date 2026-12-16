import { expect, test } from "@playwright/test";

test.describe("TokenPilot End-to-End Flows", () => {
  test("navigates from landing page to calculator and switches interactive preview", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "Cut Your LLM Bill Without Guesswork.",
      })
    ).toBeVisible();

    // Interactive preview tab switching
    const ragTab = page.getByRole("tab", { name: "Internal RAG Q&A Assistant" });
    await ragTab.click();
    await expect(ragTab).toHaveAttribute("aria-selected", "true");

    // Primary CTA navigates to /calculator
    await page.getByRole("link", { name: "Calculate My Savings" }).first().click();
    await expect(page).toHaveURL(/\/calculator/);
    await expect(
      page.getByRole("heading", {
        name: /Model your LLM workloads/i,
      })
    ).toBeVisible();
  });

  test("calculates multi-workload savings, persists in localStorage, and opens public report", async ({
    page,
  }) => {
    await page.goto("/calculator?preset=support-stack");

    // Add a third workload line
    await page.getByRole("button", { name: /Add Workload Line/i }).click();
    await expect(page.getByText("Workload 3", { exact: true })).toBeVisible();

    // Update name on workload 3 and verify persistence across reload
    const nameInputs = page.getByLabel("Workload name");
    await nameInputs.nth(2).fill("Persisted Summarizer");
    await page.waitForTimeout(150);
    await page.reload();
    // Wait until client hydration restores localStorage when navigating without preset?
    // Note: preset URL param overrides localStorage; test localStorage persistence on /calculator without ?preset
    await page.goto("/calculator");
    const firstName = page.getByLabel("Workload name").first();
    await firstName.fill("Persisted Custom Bot");
    await page.waitForTimeout(200);
    await page.reload();
    await expect(page.getByLabel("Workload name").first()).toHaveValue(
      "Persisted Custom Bot"
    );

    // Run calculation
    await page.getByRole("button", { name: "Calculate Savings" }).click();
    await expect(
      page.getByRole("heading", { name: "Your Deterministic Savings Report" })
    ).toBeVisible();
    await expect(page.getByText("Current Monthly Spend")).toBeVisible();
    await expect(page.getByText("Top Eligible Model Alternatives").first()).toBeVisible();

    // Mock external Resend lead email call while keeping real /api/reports and SSR /report/[id]
    await page.route("**/api/leads", async (route) => {
      const payload = route.request().postDataJSON() as { reportId: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          duplicate: false,
          reportUrl: `/report/${payload.reportId}`,
          emailStatus: "sent",
          message: "Report saved and emailed.",
        }),
      });
    });

    // Save lead / report flow (high savings triggers Meterline consultation CTA)
    await page.getByLabel(/Work or personal email/i).fill("alex@example.com");
    await page.getByLabel(/Company name/i).fill("Hidden Corp Name");
    await page.getByRole("button", { name: /Request Meterline Call|Email Me This Report/i }).click();
    await expect(page.getByText(/Open shareable public report/i)).toBeVisible({
      timeout: 15000,
    });

    // Navigate to public report and verify PII is stripped
    await page.getByRole("link", { name: /Open shareable public report/i }).click();
    await expect(page).toHaveURL(/\/report\/[A-Za-z0-9_-]+/);
    await expect(
      page.getByRole("heading", { name: "Shared LLM Cost Audit" })
    ).toBeVisible();
    const pageContent = await page.content();
    expect(pageContent).not.toContain("alex@example.com");
    expect(pageContent).not.toContain("Hidden Corp Name");
    expect(pageContent).toContain("/api/og?id=");
  });

  test("reviews AI-extracted inferred fields before calculating and handles fallback", async ({
    page,
  }) => {
    await page.goto("/calculator");

    // Mock successful structured AI extraction
    await page.route("**/api/intake", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          assumptionsNote: "Estimated token lengths from description.",
          workloads: [
            {
              id: "ai-1",
              name: "AI Extracted Chatbot",
              providerId: "openai",
              modelId: "gpt-6.3-astra",
              monthlyRequests: 40000,
              avgInputTokens: 3000,
              avgOutputTokens: 450,
              taskType: "chat",
              qualityRequirement: "good_enough",
              repeatedPrefixPct: 60,
              batchEligiblePct: 0,
              inferredFields: { modelId: true, avgInputTokens: true },
            },
          ],
        }),
      });
    });

    await page
      .getByLabel("Plain-English workload description")
      .fill("We run 40k support chats a month on GPT-4-class models.");
    await page.getByRole("button", { name: "Extract Workload Fields" }).click();

    await expect(
      page.getByText(/Review extracted values below before calculating/i)
    ).toBeVisible();
    await expect(page.getByText("Inferred").first()).toBeVisible();
    // Should NOT calculate automatically before user clicks Calculate Savings
    await expect(
      page.getByRole("heading", { name: "Your Deterministic Savings Report" })
    ).toHaveCount(0);

    // Mock fallback failure on second attempt
    await page.unroute("**/api/intake");
    await page.route("**/api/intake", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          fallbackToManual: true,
          message: "AI intake disabled; manual calculator remains available.",
        }),
      });
    });

    await page.getByRole("button", { name: "Extract Workload Fields" }).click();
    await expect(
      page.getByText(/manual calculator remains available/i)
    ).toBeVisible();
  });

  test("renders cleanly without horizontal overflow on mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const landingOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(landingOverflow).toBe(false);

    await page.goto("/calculator?preset=support-stack");
    await page.getByRole("button", { name: "Calculate Savings" }).click();
    await expect(
      page.getByRole("heading", { name: "Your Deterministic Savings Report" })
    ).toBeVisible();
    const calcOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(calcOverflow).toBe(false);
  });

  test("imports sample OpenAI usage CSV and validates uploaded CSV errors", async ({
    page,
  }) => {
    await page.goto("/calculator");
    await page.getByRole("button", { name: "Load sample OpenAI CSV" }).click();
    await expect(page.getByTestId("csv-import-notice")).toBeVisible();
    await expect(page.getByLabel("Workload name").first()).toHaveValue(
      "Imported gpt-4o"
    );

    // Invalid CSV upload displays clear validation error without crashing
    await page
      .getByLabel("Upload OpenAI or Anthropic usage CSV file")
      .setInputFiles({
        name: "bad.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("bad_col1,bad_col2\nfoo,bar"),
      });
    await expect(page.getByTestId("csv-import-error")).toBeVisible();
  });
});
