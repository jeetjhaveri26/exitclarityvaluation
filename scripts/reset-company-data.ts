// Script to reset company data for a fresh start
// Run with: npx tsx scripts/reset-company-data.ts <email>

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function resetCompanyData(userEmail?: string) {
  console.log("🔄 Resetting company data...\n");

  try {
    if (userEmail) {
      // Reset for specific user
      const user = await prisma.user.findUnique({
        where: { email: userEmail },
        include: { companies: true },
      });

      if (!user) {
        console.log(`❌ No user found with email: ${userEmail}`);
        return;
      }

      if (!user.companies || user.companies.length === 0) {
        console.log(`ℹ️  User ${userEmail} has no company data to reset`);
        return;
      }

      for (const company of user.companies) {
        const companyId = company.id;
        console.log(`Found company: ${company.name} (${companyId})`);

        // Delete in order (respecting foreign keys)
        console.log("  - Deleting memo...");
        await prisma.memo.deleteMany({ where: { companyId } });

        console.log("  - Deleting category deep dives...");
        await prisma.categoryDeepDive.deleteMany({
          where: { category: { companyId } },
        });

        console.log("  - Deleting buyer categories...");
        await prisma.buyerCategory.deleteMany({ where: { companyId } });

        console.log("  - Deleting acquisition rationale...");
        await prisma.acquisitionRationale.deleteMany({ where: { companyId } });

        console.log("  - Deleting founder context...");
        await prisma.founderContext.deleteMany({ where: { companyId } });

        console.log("  - Deleting intake responses...");
        await prisma.intakeResponse.deleteMany({ where: { companyId } });

        console.log("  - Deleting company...");
        await prisma.company.delete({ where: { id: companyId } });
      }

      console.log(`\n✅ Reset complete for ${userEmail}`);
    } else {
      // List all users with companies
      const users = await prisma.user.findMany({
        include: { companies: true },
        where: { companies: { some: {} } },
      });

      console.log("Users with company data:");
      for (const user of users) {
        for (const company of user.companies) {
          console.log(`  - ${user.email}: ${company.name}`);
        }
      }
      console.log("\nTo reset a user's data, run:");
      console.log("  npx tsx scripts/reset-company-data.ts <email>");
    }
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await prisma.$disconnect();
  }
}

// Get email from command line args
const email = process.argv[2];
resetCompanyData(email);
