import Anthropic from "@anthropic-ai/sdk";
import { config } from "dotenv";

config({ path: ".env" });

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

async function testAnthropic() {
  console.log("Testing Anthropic connection...");
  console.log("API Key prefix:", process.env.ANTHROPIC_API_KEY?.substring(0, 20) + "...");

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 50,
      messages: [
        { role: "user", content: "Say 'hello' and nothing else" }
      ],
    });

    const textContent = response.content.find(block => block.type === "text");
    console.log("Claude response:", textContent?.text);
    console.log("Anthropic API is working!");
  } catch (error: any) {
    console.error("Anthropic error:", error.message);
    console.error("Full error:", error);
  }
}

testAnthropic();
