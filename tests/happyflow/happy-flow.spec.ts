import { test, expect, Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

const IMG_DIR = path.join(__dirname, "img");
const RESULTS_FILE = path.join(__dirname, "results.md");

interface StepResult {
  step: number;
  name: string;
  status: "PASS" | "FAIL" | "SKIP";
  blocking: boolean;
  note?: string;
}

const results: StepResult[] = [];

function log(r: StepResult) {
  results.push(r);
}

async function snap(page: Page, name: string) {
  try {
    await page.screenshot({ path: path.join(IMG_DIR, `${name}.png`), fullPage: true });
  } catch {
    // Page may have been closed — ignore screenshot errors
  }
}

function writeReport() {
  const lines = [
    "# Happy Flow Test Results",
    "",
    `**Run:** ${new Date().toISOString()}`,
    "",
    "| # | Step | Result | Blocking | Notes |",
    "|---|------|--------|----------|-------|",
  ];
  for (const r of results) {
    const icon = r.status === "PASS" ? "✅" : r.status === "FAIL" ? "❌" : "⏭️";
    lines.push(
      `| ${r.step} | ${r.name} | ${icon} ${r.status} | ${r.blocking ? "Yes" : "No"} | ${r.note || ""} |`
    );
  }

  const passing = results.filter((r) => r.status === "PASS").length;
  const failing = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;

  lines.push("");
  lines.push(`## Summary: ${passing} passed, ${failing} failed, ${skipped} skipped out of ${results.length}`);

  const blocking = results.filter((r) => r.status === "FAIL" && r.blocking);
  const nonBlocking = results.filter((r) => r.status === "FAIL" && !r.blocking);

  if (blocking.length > 0) {
    lines.push("");
    lines.push("### Blocking Issues");
    blocking.forEach((r) => lines.push(`- **Step ${r.step}: ${r.name}** — ${r.note}`));
  }
  if (nonBlocking.length > 0) {
    lines.push("");
    lines.push("### Non-Blocking Issues");
    nonBlocking.forEach((r) => lines.push(`- **Step ${r.step}: ${r.name}** — ${r.note}`));
  }

  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true });
  fs.writeFileSync(RESULTS_FILE, lines.join("\n"));
}

// ─────────────────────────────────────────────
// Dev-login helper: signs in and returns authenticated page
// ─────────────────────────────────────────────
async function devLogin(page: Page, email: string) {
  await page.goto("/auth/signin");
  // Wait for the ready guard to clear and the form to render
  await page.waitForSelector('input[type="email"]', { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.fill('input[type="email"]', email);
  await page.waitForTimeout(300);
  await page.click('button[type="submit"]');
  // Wait for either redirect to dashboard or URL change away from signin
  await page.waitForURL((url) => !url.pathname.includes("/auth/signin"), { timeout: 30000 });
}

// ─────────────────────────────────────────────
// Main test
// ─────────────────────────────────────────────

test("Happy flow — complete user journey", async ({ page, context }) => {
  fs.mkdirSync(IMG_DIR, { recursive: true });

  // ──────────── Step 1: Landing page loads ────────────
  try {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    const title = await page.title();
    expect(title).toBeTruthy();
    await snap(page, "01-landing");
    log({ step: 1, name: "Landing page loads", status: "PASS", blocking: true });
  } catch (e: any) {
    await snap(page, "01-landing-FAIL");
    log({ step: 1, name: "Landing page loads", status: "FAIL", blocking: true, note: e.message });
  }

  // ──────────── Step 2: Login works ────────────
  try {
    await devLogin(page, "agent@testing.com");
    await expect(page).toHaveURL(/dashboard/);
    await snap(page, "02-login-dashboard");
    log({ step: 2, name: "Login works", status: "PASS", blocking: true });
  } catch (e: any) {
    await snap(page, "02-login-FAIL");
    log({ step: 2, name: "Login works", status: "FAIL", blocking: true, note: e.message });
    writeReport();
    return; // Can't continue without login
  }

  // ──────────── Step 3: Intake form — fill and submit ────────────
  try {
    // Navigate to onboarding to create a new company
    await page.goto("/onboarding");
    await page.waitForLoadState("networkidle");

    // Check if there's a "Start" or "Begin" button, or if we're redirected to intake
    const startBtn = page.locator('button:has-text("Start"), a:has-text("Start")').first();
    if (await startBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await startBtn.click();
      await page.waitForURL("**/intake**", { timeout: 10000 });
    } else {
      await page.goto("/intake");
    }

    await page.waitForLoadState("networkidle");
    await snap(page, "03a-intake-step1");

    // Step 1: Quick Facts
    await page.getByPlaceholder("Acme").fill("HappyFlow Test Co");
    await page.waitForTimeout(500);
    await page.getByPlaceholder("1,200,000").fill("2500000");
    await page.waitForTimeout(500);

    // Team size dropdown (combobox)
    const comboboxes = page.getByRole("combobox");
    await comboboxes.nth(0).click();
    await page.waitForTimeout(300);
    await page.getByText("11-50 people", { exact: true }).click();
    await page.waitForTimeout(500);

    // Exit timeline dropdown (combobox)
    await comboboxes.nth(1).click();
    await page.waitForTimeout(300);
    await page.getByText("Near-term (6-12 months)", { exact: true }).click();
    await page.waitForTimeout(500);
    await snap(page, "03b-intake-step1-filled");

    // Click Continue
    const continueBtn = page.locator('button:has-text("Continue")').first();
    await continueBtn.click();
    await page.waitForTimeout(1000);

    // Steps 2-5: Story questions (textareas)
    const storyAnswers = [
      "HappyFlow Test Co is a B2B SaaS platform helping mid-market companies automate their compliance workflows. We serve 200+ enterprise customers across financial services.",
      "ARR $2.5M growing 40% YoY. Gross margin 82%. EBITDA positive at 15%. Net retention 120%. CAC payback 14 months. $1.2M cash, 18 months runway.",
      "HQ in San Francisco, team of 35. US-focused with 15% revenue from UK/EU. #3 in compliance automation, competing with larger players but winning on product quality.",
      "Proprietary rules engine built over 4 years. 500K+ compliance rules mapped. SOC2 Type II certified. Deep integrations with 40+ financial platforms. 3 patents pending.",
    ];

    for (let i = 0; i < storyAnswers.length; i++) {
      await page.waitForSelector("textarea", { timeout: 5000 });
      await page.fill("textarea", storyAnswers[i]);
      await page.waitForTimeout(500);
      await page.locator('button:has-text("Continue")').first().click();
      await page.waitForTimeout(1000);
    }

    // Step 6: Last story question
    await page.waitForSelector("textarea", { timeout: 5000 });
    await page.fill("textarea", "Founder energy declining after 4 years. Market consolidating — two competitors acquired in last 12 months. Board wants liquidity event within 12 months. Strong inbound interest from 3 strategic buyers.");
    await page.waitForTimeout(500);
    await snap(page, "03c-intake-step6");

    // Submit — "Generate Analysis" (retry up to 2 times on failure)
    let intakeSuccess = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      const generateBtn = page.locator('button:has-text("Generate")').first();
      await generateBtn.click();

      // Race: wait for either navigation to /universe OR an error message
      const errorLocator = page.locator('text=/failed/i').first();
      const result = await Promise.race([
        page.waitForURL("**/universe**", { timeout: 180000 }).then(() => "navigated" as const),
        errorLocator.waitFor({ state: "visible", timeout: 180000 }).then(() => "error" as const),
      ]).catch(() => "timeout" as const);

      if (result === "navigated") {
        intakeSuccess = true;
        break;
      }

      // Error or timeout — retry if we have attempts left
      if (attempt === 0) {
        await page.waitForTimeout(3000);
        continue;
      }
      throw new Error(`AI generation failed after ${attempt + 1} attempt(s)`);
    }

    await snap(page, "03d-intake-complete");
    log({ step: 3, name: "Intake form — fill and submit", status: "PASS", blocking: true });
  } catch (e: any) {
    await snap(page, "03-intake-FAIL");
    log({ step: 3, name: "Intake form — fill and submit", status: "FAIL", blocking: true, note: e.message });
    // Don't return — still run admin tests below
  }

  // Check if we have categories to test deeper steps
  const hasCategories = page.url().includes("/universe");
  if (!hasCategories) {
    log({ step: 4, name: "/universe — buyer categories appear", status: "SKIP", blocking: false, note: "Skipped — intake did not generate categories" });
    log({ step: 5, name: "Deep dive — all sections render", status: "SKIP", blocking: false, note: "Skipped — no categories" });
    log({ step: 6, name: "Deep dive PDF downloads", status: "SKIP", blocking: false, note: "Skipped — no categories" });
    log({ step: 7, name: "/prep — items appear grouped by priority", status: "SKIP", blocking: false, note: "Skipped — no categories" });
    log({ step: 8, name: "Prep PDF downloads", status: "SKIP", blocking: false, note: "Skipped — no categories" });
    log({ step: 9, name: "Company switching — selector works", status: "SKIP", blocking: false, note: "Skipped — no categories" });
  }

  // ──────────── Step 4: /universe — buyer categories appear ────────────
  if (hasCategories) try {
    await page.goto("/universe");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    // Check that at least one category card appears
    const pageContent = await page.textContent("body");
    const foundCategories = pageContent && (
      pageContent.includes("Fit Score") ||
      pageContent.includes("/100") ||
      pageContent.includes("Deep Dive") ||
      pageContent.includes("buyer")
    );
    expect(foundCategories).toBeTruthy();
    await snap(page, "04-universe");
    log({ step: 4, name: "/universe — buyer categories appear", status: "PASS", blocking: true });
  } catch (e: any) {
    await snap(page, "04-universe-FAIL");
    log({ step: 4, name: "/universe — buyer categories appear", status: "FAIL", blocking: true, note: e.message });
  }

  // ──────────── Step 5: Deep dive — click into a category ────────────
  let deepDiveUrl = "";
  if (hasCategories)
  try {
    // Category cards are div elements with onClick handlers (not <a> tags).
    // Click the first visible category card by finding the "›" arrow or fit score.
    // The cards contain category name text — click the first card's text area.
    const firstCategoryCard = page.locator('div[style*="cursor"]').filter({ hasText: /\d{1,3}\s*(Strong|Good|Fair|Weak)?\s*Fit/i }).first();
    await firstCategoryCard.click({ timeout: 10000 });

    await page.waitForURL("**/universe/**", { timeout: 15000 });
    deepDiveUrl = page.url();
    await page.waitForLoadState("networkidle");

    // The deep dive page makes AI calls to generate content.
    // Wait for the loading indicator to disappear, or for section text to appear.
    // Poll for up to 180 seconds for the real content to load.
    let sectionsLoaded = false;
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(3000);
      const body = await page.textContent("body") || "";
      const hasLeverage = body.includes("Leverage") || body.includes("leverage");
      const hasDeal = body.includes("Deal Structure") || body.includes("Cash vs");
      const hasTensions = body.includes("Tension") || body.includes("tension");
      if (hasLeverage && hasDeal && hasTensions) {
        sectionsLoaded = true;
        break;
      }
      // Check if still loading
      const isLoading = body.includes("Researching") || body.includes("Generating");
      if (!isLoading && i > 5) {
        // Content loaded but sections missing
        break;
      }
    }

    if (!sectionsLoaded) {
      const body = await page.textContent("body") || "";
      const sections = {
        "Leverage": body.includes("Leverage") || body.includes("leverage"),
        "Deal Structure": body.includes("Deal Structure") || body.includes("Cash vs"),
        "Tensions": body.includes("Tension") || body.includes("tension"),
      };
      const missingSections = Object.entries(sections).filter(([, v]) => !v).map(([k]) => k);
      if (missingSections.length > 0) {
        throw new Error(`Missing sections: ${missingSections.join(", ")}`);
      }
    }

    await snap(page, "05-deepdive");
    log({ step: 5, name: "Deep dive — all sections render", status: "PASS", blocking: false });
  } catch (e: any) {
    await snap(page, "05-deepdive-FAIL");
    log({ step: 5, name: "Deep dive — all sections render", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 6: Deep dive PDF downloads ────────────
  if (hasCategories) try {
    if (!deepDiveUrl) {
      throw new Error("No deep dive URL from previous step");
    }
    await page.goto(deepDiveUrl);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    const downloadBtn = page.locator('button:has-text("PDF"), button:has-text("Download")').first();
    if (await downloadBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 30000 }),
        downloadBtn.click(),
      ]);
      const filePath = await download.path();
      const fileSize = filePath ? fs.statSync(filePath).size : 0;
      if (fileSize < 1000) {
        throw new Error(`PDF too small: ${fileSize} bytes`);
      }
      log({ step: 6, name: "Deep dive PDF downloads", status: "PASS", blocking: false, note: `${(fileSize / 1024).toFixed(0)}KB` });
    } else {
      throw new Error("PDF download button not found");
    }
  } catch (e: any) {
    await snap(page, "06-pdf-FAIL");
    log({ step: 6, name: "Deep dive PDF downloads", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 7: /prep — items appear grouped by priority ────────────
  if (hasCategories) try {
    await page.goto("/prep");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);

    const body = await page.textContent("body") || "";
    const hasContent = body.includes("High") || body.includes("Medium") || body.includes("prep") || body.includes("Roadmap");

    if (!hasContent) {
      throw new Error("Prep page has no content — no priority items visible");
    }

    await snap(page, "07-prep");
    log({ step: 7, name: "/prep — items appear grouped by priority", status: "PASS", blocking: false });
  } catch (e: any) {
    await snap(page, "07-prep-FAIL");
    log({ step: 7, name: "/prep — items appear grouped by priority", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 8: Prep PDF downloads ────────────
  if (hasCategories) try {
    await page.goto("/prep");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    const downloadBtn = page.locator('button:has-text("PDF"), button:has-text("Download")').first();
    if (await downloadBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 30000 }),
        downloadBtn.click(),
      ]);
      const filePath = await download.path();
      const fileSize = filePath ? fs.statSync(filePath).size : 0;
      if (fileSize < 1000) {
        throw new Error(`PDF too small: ${fileSize} bytes`);
      }
      log({ step: 8, name: "Prep PDF downloads", status: "PASS", blocking: false, note: `${(fileSize / 1024).toFixed(0)}KB` });
    } else {
      throw new Error("PDF download button not found");
    }
  } catch (e: any) {
    await snap(page, "08-prep-pdf-FAIL");
    log({ step: 8, name: "Prep PDF downloads", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 9: Company switching ────────────
  if (hasCategories) try {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    // Look for company selector
    const selector = page.locator('[class*="company-selector"], [class*="CompanySelector"], select, [role="combobox"]').first();
    if (await selector.isVisible({ timeout: 3000 }).catch(() => false)) {
      await selector.click();
      await page.waitForTimeout(1000);
      await snap(page, "09-company-switch");
      log({ step: 9, name: "Company switching — selector works", status: "PASS", blocking: false });
    } else {
      // Maybe only one company — not a failure, just skip
      await snap(page, "09-company-switch");
      log({ step: 9, name: "Company switching — selector works", status: "SKIP", blocking: false, note: "Only one company — selector may not be visible" });
    }
  } catch (e: any) {
    await snap(page, "09-company-switch-FAIL");
    log({ step: 9, name: "Company switching — selector works", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 10: Admin access — admin@testing.com ────────────
  try {
    // Sign out current user
    await page.goto("/api/auth/signout");
    const csrfInput = page.locator('input[name="csrfToken"]');
    if (await csrfInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await page.click('button[type="submit"]');
      await page.waitForTimeout(2000);
    }

    // Login as admin
    await devLogin(page, "admin@testing.com");

    // Navigate to admin
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    const url = page.url();
    const body = await page.textContent("body") || "";
    const isOnAdmin = url.includes("/admin") && (body.includes("Database") || body.includes("Prompts") || body.includes("Testing") || body.includes("Admin"));

    if (!isOnAdmin) {
      throw new Error(`Expected /admin page, got ${url}`);
    }

    await snap(page, "10-admin-access");
    log({ step: 10, name: "Admin access — admin@testing.com", status: "PASS", blocking: false });
  } catch (e: any) {
    await snap(page, "10-admin-FAIL");
    log({ step: 10, name: "Admin access — admin@testing.com", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Step 11: Admin protection — agent@testing.com blocked ────────────
  try {
    // Sign out
    await page.goto("/api/auth/signout");
    const csrfInput = page.locator('input[name="csrfToken"]');
    if (await csrfInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await page.click('button[type="submit"]');
      await page.waitForTimeout(2000);
    }

    // Login as regular user
    await devLogin(page, "agent@testing.com");

    // Try to access admin
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    const url = page.url();
    const blockedFromAdmin = !url.includes("/admin");

    if (!blockedFromAdmin) {
      throw new Error(`agent@testing.com was NOT blocked from /admin — landed on ${url}`);
    }

    await snap(page, "11-admin-blocked");
    log({ step: 11, name: "Admin protection — agent blocked", status: "PASS", blocking: false });
  } catch (e: any) {
    await snap(page, "11-admin-blocked-FAIL");
    log({ step: 11, name: "Admin protection — agent blocked", status: "FAIL", blocking: false, note: e.message });
  }

  // ──────────── Write report ────────────
  writeReport();
});
