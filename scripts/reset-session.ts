import { prisma } from "../lib/prisma";

async function resetSession() {
  console.log("Resetting intake session data...");

  // Get the latest session
  const latestSession = await prisma.intakeSession.findFirst({
    orderBy: { createdAt: 'desc' },
  });

  if (!latestSession) {
    console.log("No session found");
    return;
  }

  console.log("Found session:", latestSession.id);

  // Delete related data in order (to respect foreign keys)
  await prisma.memo.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted memos");

  await prisma.milestone.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted milestones");

  await prisma.buyerIndicator.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted indicators");

  await prisma.acquisitionThesis.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted theses");

  await prisma.archetypeSelection.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted archetype selections");

  await prisma.businessProfile.deleteMany({ where: { sessionId: latestSession.id } });
  console.log("Deleted business profile");

  // Keep the responses so user doesn't have to re-enter intake data
  console.log("\nKept intake responses - you can continue from Complete Intake");
  console.log("Session is ready to process again!");
}

resetSession()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
