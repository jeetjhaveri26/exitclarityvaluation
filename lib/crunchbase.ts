// =============================================================================
// CRUNCHBASE API SERVICE FOR M&A VERIFICATION
// =============================================================================
//
// Uses Crunchbase Basic API to verify:
// - Company existence and basic info
// - Acquisition history (as acquirer)
// - Recent funding/M&A activity
// - Company size and category
//
// API Docs: https://data.crunchbase.com/docs
// =============================================================================

const CRUNCHBASE_API_BASE = "https://api.crunchbase.com/api/v4";

// Types
export interface CrunchbaseCompany {
  uuid: string;
  name: string;
  shortDescription?: string;
  foundedOn?: string;
  numEmployeesEnum?: string;
  categories?: string[];
  headquarters?: {
    city?: string;
    region?: string;
    country?: string;
  };
  websiteUrl?: string;
  linkedinUrl?: string;
}

export interface CrunchbaseAcquisition {
  uuid: string;
  acquiredCompanyName: string;
  acquiredCompanyUuid?: string;
  announcedOn: string;
  price?: number;
  priceCurrencyCode?: string;
  acquisitionType?: string;
  dispositionOfAcquired?: string;
}

export interface BuyerMAProfile {
  companyName: string;
  verified: boolean;
  acquisitionCount: number;
  recentAcquisitions: Array<{
    target: string;
    date: string;
    price?: string;
    type?: string;
  }>;
  lastAcquisitionDate?: string;
  activeAcquirer: boolean; // Has acquired in last 2 years
  employeeRange?: string;
  headquarters?: string;
  error?: string;
}

// =============================================================================
// API HELPER
// =============================================================================

async function crunchbaseRequest<T>(
  endpoint: string,
  params: Record<string, string> = {}
): Promise<T | null> {
  const apiKey = process.env.CRUNCHBASE_API_KEY;

  if (!apiKey) {
    console.warn("[Crunchbase] API key not configured - skipping verification");
    return null;
  }

  const url = new URL(`${CRUNCHBASE_API_BASE}${endpoint}`);
  url.searchParams.set("user_key", apiKey);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Crunchbase] API error (${response.status}):`, errorText);
      return null;
    }

    return await response.json() as T;
  } catch (error) {
    console.error("[Crunchbase] Request failed:", error);
    return null;
  }
}

// =============================================================================
// SEARCH FOR COMPANY
// =============================================================================

interface SearchResponse {
  count: number;
  entities: Array<{
    uuid: string;
    properties: {
      identifier: {
        value: string;
        permalink: string;
      };
      short_description?: string;
      founded_on?: string;
      num_employees_enum?: string;
      location_identifiers?: Array<{
        value: string;
        location_type: string;
      }>;
    };
  }>;
}

export async function searchCompany(
  companyName: string
): Promise<CrunchbaseCompany | null> {
  // Use autocomplete endpoint for name search (works with Basic API)
  const response = await crunchbaseRequest<{
    entities: Array<{
      identifier: {
        uuid: string;
        value: string;
        permalink: string;
      };
      short_description?: string;
    }>;
  }>("/autocompletes", {
    query: companyName,
    collection_ids: "organizations",
    limit: "5",
  });

  if (!response?.entities?.length) {
    console.log(`[Crunchbase] No results for "${companyName}"`);
    return null;
  }

  // Find best match (exact or close match)
  const normalizedSearch = companyName.toLowerCase().trim();
  const match = response.entities.find((e) => {
    const name = e.identifier.value.toLowerCase();
    return (
      name === normalizedSearch ||
      name.includes(normalizedSearch) ||
      normalizedSearch.includes(name)
    );
  }) || response.entities[0];

  return {
    uuid: match.identifier.uuid,
    name: match.identifier.value,
    shortDescription: match.short_description,
  };
}

// =============================================================================
// GET COMPANY ACQUISITIONS
// =============================================================================

interface AcquisitionsResponse {
  count: number;
  entities: Array<{
    uuid: string;
    properties: {
      acquiree_identifier?: {
        value: string;
        uuid: string;
      };
      announced_on?: string;
      price?: {
        value: number;
        currency: string;
      };
      acquisition_type?: string;
      disposition_of_acquiree?: string;
    };
  }>;
}

export async function getCompanyAcquisitions(
  companyUuid: string,
  limit: number = 10
): Promise<CrunchbaseAcquisition[]> {
  // Get acquisitions where this company was the acquirer
  const response = await crunchbaseRequest<AcquisitionsResponse>(
    `/entities/organizations/${companyUuid}/cards/acquisitions`,
    { limit: limit.toString() }
  );

  if (!response?.entities?.length) {
    return [];
  }

  return response.entities.map((acq) => ({
    uuid: acq.uuid,
    acquiredCompanyName: acq.properties.acquiree_identifier?.value || "Unknown",
    acquiredCompanyUuid: acq.properties.acquiree_identifier?.uuid,
    announcedOn: acq.properties.announced_on || "Unknown",
    price: acq.properties.price?.value,
    priceCurrencyCode: acq.properties.price?.currency,
    acquisitionType: acq.properties.acquisition_type,
    dispositionOfAcquired: acq.properties.disposition_of_acquiree,
  }));
}

// =============================================================================
// GET BUYER M&A PROFILE
// =============================================================================

export async function getBuyerMAProfile(
  companyName: string
): Promise<BuyerMAProfile> {
  // Default response for when API is not available or company not found
  const defaultProfile: BuyerMAProfile = {
    companyName,
    verified: false,
    acquisitionCount: 0,
    recentAcquisitions: [],
    activeAcquirer: false,
  };

  // Check if API is configured
  if (!process.env.CRUNCHBASE_API_KEY) {
    return {
      ...defaultProfile,
      error: "API not configured",
    };
  }

  // Search for company
  const company = await searchCompany(companyName);
  if (!company) {
    return {
      ...defaultProfile,
      error: "Company not found",
    };
  }

  // Get acquisitions
  const acquisitions = await getCompanyAcquisitions(company.uuid);

  // Calculate if active acquirer (acquired something in last 2 years)
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

  const recentAcquisitions = acquisitions.filter((acq) => {
    if (!acq.announcedOn || acq.announcedOn === "Unknown") return false;
    return new Date(acq.announcedOn) > twoYearsAgo;
  });

  const isActiveAcquirer = recentAcquisitions.length > 0;

  // Format acquisitions for display
  const formattedAcquisitions = acquisitions.slice(0, 5).map((acq) => ({
    target: acq.acquiredCompanyName,
    date: acq.announcedOn,
    price: acq.price
      ? `$${(acq.price / 1_000_000).toFixed(1)}M ${acq.priceCurrencyCode || "USD"}`
      : undefined,
    type: acq.acquisitionType,
  }));

  return {
    companyName: company.name,
    verified: true,
    acquisitionCount: acquisitions.length,
    recentAcquisitions: formattedAcquisitions,
    lastAcquisitionDate: acquisitions[0]?.announcedOn,
    activeAcquirer: isActiveAcquirer,
    employeeRange: company.numEmployeesEnum,
    headquarters: company.headquarters
      ? `${company.headquarters.city || ""}, ${company.headquarters.country || ""}`
      : undefined,
  };
}

// =============================================================================
// BATCH VERIFY BUYERS
// =============================================================================

export async function verifyBuyerList(
  buyerNames: string[]
): Promise<Map<string, BuyerMAProfile>> {
  const results = new Map<string, BuyerMAProfile>();

  // Process in parallel but with rate limiting (max 3 concurrent)
  const batchSize = 3;
  for (let i = 0; i < buyerNames.length; i += batchSize) {
    const batch = buyerNames.slice(i, i + batchSize);
    const profiles = await Promise.all(
      batch.map((name) => getBuyerMAProfile(name))
    );

    batch.forEach((name, idx) => {
      results.set(name, profiles[idx]);
    });

    // Small delay between batches to respect rate limits
    if (i + batchSize < buyerNames.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  return results;
}

// =============================================================================
// FORMAT FOR AI PROMPT CONTEXT
// =============================================================================

export function formatMAProfileForPrompt(profile: BuyerMAProfile): string {
  if (!profile.verified) {
    return `${profile.companyName}: [M&A data not verified]`;
  }

  const lines = [`${profile.companyName}:`];

  if (profile.activeAcquirer) {
    lines.push(`  - ACTIVE ACQUIRER (${profile.acquisitionCount} total acquisitions)`);
  } else if (profile.acquisitionCount > 0) {
    lines.push(`  - Has acquired ${profile.acquisitionCount} companies (not recently active)`);
  } else {
    lines.push(`  - No public acquisition history`);
  }

  if (profile.recentAcquisitions.length > 0) {
    lines.push(`  - Recent deals:`);
    profile.recentAcquisitions.slice(0, 3).forEach((acq) => {
      const priceStr = acq.price ? ` (${acq.price})` : "";
      lines.push(`    * ${acq.target} - ${acq.date}${priceStr}`);
    });
  }

  return lines.join("\n");
}

// =============================================================================
// ENRICHMENT HELPER FOR AI PROMPTS
// =============================================================================

export interface MAEnrichmentData {
  verifiedBuyers: string[];
  unverifiedBuyers: string[];
  activeAcquirers: string[];
  buyerProfiles: Map<string, BuyerMAProfile>;
  enrichmentSummary: string;
}

export async function enrichBuyerListForPrompt(
  buyerNames: string[]
): Promise<MAEnrichmentData> {
  const profiles = await verifyBuyerList(buyerNames);

  const verifiedBuyers: string[] = [];
  const unverifiedBuyers: string[] = [];
  const activeAcquirers: string[] = [];

  profiles.forEach((profile, name) => {
    if (profile.verified) {
      verifiedBuyers.push(name);
      if (profile.activeAcquirer) {
        activeAcquirers.push(name);
      }
    } else {
      unverifiedBuyers.push(name);
    }
  });

  // Build summary for prompt injection
  const summaryLines = [
    `M&A Activity Verification (via Crunchbase):`,
    `- Verified: ${verifiedBuyers.length}/${buyerNames.length} companies`,
    `- Active acquirers (last 2 years): ${activeAcquirers.length}`,
  ];

  if (activeAcquirers.length > 0) {
    summaryLines.push(`- Active: ${activeAcquirers.join(", ")}`);
  }

  if (unverifiedBuyers.length > 0) {
    summaryLines.push(`- Could not verify: ${unverifiedBuyers.join(", ")}`);
  }

  return {
    verifiedBuyers,
    unverifiedBuyers,
    activeAcquirers,
    buyerProfiles: profiles,
    enrichmentSummary: summaryLines.join("\n"),
  };
}

// =============================================================================
// FEATURE FLAG
// =============================================================================

export function isCrunchbaseEnabled(): boolean {
  return !!process.env.CRUNCHBASE_API_KEY;
}
