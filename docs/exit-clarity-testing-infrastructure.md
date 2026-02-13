# Exit Clarity — Testing Infrastructure & Data Cleanup

> Give this to Claude Code. Goal: eliminate stale data issues, enable systematic testing.

---

## PART 1: Nuclear Cleanup

**Delete all test data and start fresh.**

```sql
-- Run these in order (or create a reset script)
DELETE FROM CategoryDeepDive;
DELETE FROM BuyerCategory;
DELETE FROM IntakeResponse;
DELETE FROM Company;
-- Add any other tables that reference Company
```

Create a script: `scripts/reset-db.ts` that:
1. Deletes all data from all tables (respecting foreign key order)
2. Can be run with `npm run db:reset`
3. Logs what it deleted

---

## PART 2: Prevent Duplicate Company Issues

**Problem:** Multiple companies with same name cause confusion about which one is being displayed.

**Fix 1: Unique constraint on company name per user/session**

If there's a user concept:
```prisma
@@unique([name, userId])
```

If no user concept (anonymous):
```prisma
@@unique([name])
```

**Fix 2: Upsert instead of create**

When processing intake, check if company exists first:
```typescript
// In intake processing
const existing = await prisma.company.findFirst({
  where: { name: companyName }
});

if (existing) {
  // Delete old categories and regenerate
  await prisma.buyerCategory.deleteMany({
    where: { companyId: existing.id }
  });
  await prisma.categoryDeepDive.deleteMany({
    where: { companyId: existing.id }
  });
  // Use existing company ID
  companyId = existing.id;
} else {
  // Create new company
  const company = await prisma.company.create({...});
  companyId = company.id;
}
```

This ensures: same company name = same company record = fresh regeneration.

---

## PART 3: Admin/Debug Tools

**Create an admin page at `/admin` (or `/debug`) with:**

### 3A. Database State View

Show:
- All companies (id, name, created_at)
- For each company: count of buyer categories, count of deep dives
- Button to delete a specific company and all its data

### 3B. Regenerate Button

For each company, a "Regenerate All" button that:
1. Deletes all BuyerCategory and CategoryDeepDive for that company
2. Re-runs Stage 2 with current prompts
3. Shows the raw API response (for debugging)

### 3C. Prompt Tester

A simple form:
- Dropdown: Select stage (Stage 2, 3A, 3B, 4A, 4B)
- Text area: Paste or edit company context
- Button: "Run Prompt"
- Output: Raw API response (JSON)

This lets you test prompts without going through the full UI flow.

### 3D. API Response Logger

Toggle to enable console logging of:
- Full system prompt sent
- Full user prompt sent
- Full API response received
- Parsed JSON result

This should be a debug flag: `DEBUG_AI_CALLS=true` in .env

---

## PART 4: Test Company Fixtures

**Create a fixtures file:** `lib/test-fixtures.ts`

```typescript
export const TEST_COMPANIES = {
  wellx: {
    name: "WellX",
    intake: {
      "company-description": "B2B2C health engagement platform...",
      "financial-profile": "$8M ARR, 42% margins...",
      "geography-and-market": "US, 42-state MGA...",
      "defensibility": "Patent on engagement scoring...",
      "why-exit-now": "5 years in, energy 6/10..."
    }
  },
  
  datapulse: {
    name: "DataPulse Analytics",
    intake: {
      "company-description": "Analytics platform for e-commerce...",
      "financial-profile": "$2.5M ARR, 68% margins...",
      // etc.
    }
  },
  
  // Add 2-3 more diverse test companies
  // Different industries, sizes, geographies
};
```

**Create a seed script:** `scripts/seed-test-company.ts`

```typescript
// Usage: npm run seed -- --company=wellx
// Seeds one test company with intake data and generates buyer categories
```

---

## PART 5: Systematic Test Harness

**Create:** `scripts/test-prompts.ts`

```typescript
// Runs all stages for a test company and validates output quality

async function testCompany(companyKey: string) {
  const company = TEST_COMPANIES[companyKey];
  
  console.log(`\n=== Testing ${company.name} ===\n`);
  
  // Stage 2
  console.log("Running Stage 2: Buyer Categories...");
  const stage2Result = await generateBuyerCategoriesWithAI(
    company.name, 
    company.intake
  );
  
  // Validate Stage 2
  const stage2Checks = {
    categoryCount: stage2Result.length >= 4,
    hasScoreSpread: Math.max(...scores) - Math.min(...scores) >= 15,
    noGenericNames: !stage2Result.some(c => 
      c.name.includes("Strategic Acquirer") || 
      c.name.includes("Financial Buyer")
    ),
    hasExampleBuyers: stage2Result.every(c => c.exampleBuyers?.length >= 2),
  };
  
  console.log("Stage 2 Checks:", stage2Checks);
  
  // Continue with Stage 3A, 3B, 4A, 4B...
  
  // Return summary
  return {
    company: company.name,
    stage2: { result: stage2Result, checks: stage2Checks },
    // etc.
  };
}

// Run all test companies
async function runAllTests() {
  for (const key of Object.keys(TEST_COMPANIES)) {
    await testCompany(key);
  }
}
```

Run with: `npm run test:prompts`

---

## PART 6: Implementation Order

1. **Now:** Create `scripts/reset-db.ts` and run it to get clean slate
2. **Now:** Add upsert logic to prevent duplicate companies
3. **Now:** Add `DEBUG_AI_CALLS=true` logging
4. **Soon:** Create `/admin` page with database view and regenerate buttons
5. **Soon:** Create test fixtures for 3-4 diverse companies
6. **Later:** Create full test harness script

---

## Immediate Actions

After implementing Part 1 and Part 2:

1. Run `npm run db:reset`
2. Go to the app, enter WellX intake data fresh
3. Check Buyer Universe — should show 5 categories with TPAs
4. If still wrong, check the DEBUG logs to see what prompt was sent and what response came back

The debug logs will tell us exactly where the disconnect is.
