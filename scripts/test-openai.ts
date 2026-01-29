import OpenAI from "openai";
import { config } from "dotenv";

config({ path: ".env" });

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function testOpenAI() {
  console.log("Testing OpenAI connection...");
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
    console.error("Full error:", error);
  }
}

testOpenAI();
