import { describe, expect, it } from "vitest";
import { extractOpenAIText } from "../src/ai";

describe("OpenAI response parsing", () => {
  it("collects text only from typed output messages", () => {
    const result = extractOpenAIText({
      output: [
        { type: "reasoning", content: [] },
        {
          type: "message",
          content: [
            { type: "output_text", text: "Перша частина. " },
            { type: "output_text", text: "Друга частина." }
          ]
        }
      ]
    });

    expect(result).toBe("Перша частина. Друга частина.");
  });
});
