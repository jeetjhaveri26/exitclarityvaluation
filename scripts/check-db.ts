import { prisma } from "../lib/prisma";

async function main() {
  console.log("Checking database...");

  const userCount = await prisma.user.count();
  console.log("Users:", userCount);

  const companyCount = await prisma.company.count();
  console.log("Companies:", companyCount);

  const sessionCount = await prisma.intakeSession.count();
  console.log("IntakeSessions:", sessionCount);

  const responseCount = await prisma.intakeResponse.count();
  console.log("IntakeResponses:", responseCount);

  // Get the latest session details
  const latestSession = await prisma.intakeSession.findFirst({
    orderBy: { createdAt: 'desc' },
    include: {
      company: true,
      responses: true,
    },
  });

  if (latestSession) {
    console.log("\nLatest session:");
    console.log("  ID:", latestSession.id);
    console.log("  Company:", latestSession.company.name);
    console.log("  Responses:", latestSession.responses.length);
    console.log("  Status:", latestSession.status);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

// Test OpenAI connection
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function testOpenAI() {
  console.log("\nTesting OpenAI connection...");
  console.log("API Key prefix:", process.env.OPENAI_API_KEY?.substring(0, 20) + "...");
  
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "user", content: "Say 'hello' and nothing else" }
      ],
      max_tokens: 10,
    });
    console.log("OpenAI response:", response.choices[0].message.content);
    console.log("OpenAI is working!");
  } catch (error: any) {
    console.error("OpenAI error:", error.message);
  }
}

testOpenAI();
