import { buildSystemPrompt } from "./prompt";
import { fallbackRuleReply, matchRule } from "./rules";
import type { AiProvider, AiReply, Env, ReplyContext } from "./types";

interface OpenAIResponse {
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      refusal?: string;
    }>;
  }>;
  error?: { message?: string };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

export async function generateReply(env: Env, context: ReplyContext): Promise<AiReply> {
  const rule = matchRule(context);
  if (rule.confidence === "high" && rule.text) {
    return { text: rule.text, provider: "rules" };
  }

  const provider = parseProvider(env.AI_PROVIDER);
  if (provider === "rules") {
    return {
      text: fallbackRuleReply(context, rule.intent),
      provider
    };
  }

  if (provider === "openai") return generateOpenAIReply(env, context);
  return generateGeminiReply(env, context);
}

export async function generateOpenAIReply(env: Env, context: ReplyContext): Promise<AiReply> {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("OPENAI_API_KEY is required when AI_PROVIDER=openai");

  const model = env.OPENAI_MODEL?.trim() || "gpt-5-mini";
  const input = [
    ...context.history.map((message) => ({
      role: message.role,
      content: message.content
    })),
    { role: "user" as const, content: context.message }
  ];

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      model,
      store: false,
      instructions: buildSystemPrompt(context),
      input,
      max_output_tokens: 350
    }),
    signal: AbortSignal.timeout(25_000)
  });

  const data = (await response.json()) as OpenAIResponse;
  if (!response.ok) {
    throw new Error(`OpenAI API ${response.status}: ${data.error?.message || "request failed"}`);
  }

  const text = extractOpenAIText(data);
  if (!text) throw new Error("OpenAI returned no text");
  return { text, provider: "openai", model };
}

export async function generateGeminiReply(env: Env, context: ReplyContext): Promise<AiReply> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is required when AI_PROVIDER=gemini");

  const model = env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...context.history.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }]
    })),
    { role: "user", parts: [{ text: context.message }] }
  ];

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(context) }]
      },
      contents,
      generationConfig: {
        maxOutputTokens: 350,
        temperature: 0.2
      }
    }),
    signal: AbortSignal.timeout(25_000)
  });

  const data = (await response.json()) as GeminiResponse;
  if (!response.ok) {
    throw new Error(`Gemini API ${response.status}: ${data.error?.message || "request failed"}`);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini returned no text");
  return { text, provider: "gemini", model };
}

export function extractOpenAIText(response: OpenAIResponse): string {
  return (
    response.output
      ?.filter((item) => item.type === "message")
      .flatMap((item) => item.content ?? [])
      .filter((part) => part.type === "output_text")
      .map((part) => part.text || "")
      .join("")
      .trim() ?? ""
  );
}

function parseProvider(value: string | undefined): AiProvider {
  const normalized = value?.trim().toLocaleLowerCase() || "rules";
  if (normalized === "openai" || normalized === "gemini" || normalized === "rules") {
    return normalized;
  }
  throw new Error(`Unsupported AI_PROVIDER: ${normalized}`);
}
