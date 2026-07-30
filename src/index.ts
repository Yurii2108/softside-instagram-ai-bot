import { dataDeletionPage, privacyPage } from "./legal";
import { extractIncomingMessages, verifyMetaSignature, verifyWebhookQuery } from "./meta";
import { processIncomingMessage, simulateReply } from "./processor";
import type { Env, ExecutionContextLike, MetaWebhookPayload } from "./types";
import { jsonResponse, safeErrorMessage } from "./utils";

export default {
  async fetch(request: Request, env: Env, executionContext: ExecutionContext): Promise<Response> {
    return handleRequest(request, env, executionContext);
  }
};

export async function handleRequest(
  request: Request,
  env: Env,
  executionContext: ExecutionContextLike
): Promise<Response> {
  const url = new URL(request.url);

  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
    return jsonResponse({
      ok: true,
      service: "softside-instagram-ai-bot",
      store: env.STORE_NAME || "sof_tside_ua",
      aiProvider: env.AI_PROVIDER || "rules",
      catalog: env.CATALOG_CSV_URL ? "remote-csv" : "bundled-json",
      persistentState: Boolean(env.BOT_KV)
    });
  }

  if (request.method === "GET" && url.pathname === "/privacy") return privacyPage(env);
  if (request.method === "GET" && url.pathname === "/data-deletion") return dataDeletionPage(env);

  if (request.method === "GET" && url.pathname === "/webhook") {
    return verifyWebhookQuery(url, env.META_VERIFY_TOKEN);
  }

  if (request.method === "POST" && url.pathname === "/webhook") {
    return handleMetaWebhook(request, env, executionContext);
  }

  if (request.method === "POST" && url.pathname === "/simulate") {
    return handleSimulator(request, env);
  }

  return jsonResponse({ error: "Not found" }, 404);
}

async function handleMetaWebhook(
  request: Request,
  env: Env,
  executionContext: ExecutionContextLike
): Promise<Response> {
  const rawBody = await request.text();
  const validSignature = await verifyMetaSignature(
    rawBody,
    request.headers.get("x-hub-signature-256"),
    env.META_APP_SECRET
  );
  if (!validSignature) return jsonResponse({ error: "Invalid Meta signature" }, 403);

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const messages = extractIncomingMessages(payload);
  for (const message of messages) {
    executionContext.waitUntil(
      processIncomingMessage(env, message).catch((error) => {
        console.error("Unhandled background error", { error: safeErrorMessage(error) });
      })
    );
  }

  return jsonResponse({ received: true, messages: messages.length });
}

async function handleSimulator(request: Request, env: Env): Promise<Response> {
  const expected = env.SIMULATOR_TOKEN?.trim();
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!expected || supplied !== expected) return jsonResponse({ error: "Unauthorized" }, 401);

  let body: { message?: unknown };
  try {
    body = (await request.json()) as { message?: unknown };
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  if (typeof body.message !== "string" || !body.message.trim() || body.message.length > 4_000) {
    return jsonResponse({ error: "message must be a non-empty string up to 4000 characters" }, 400);
  }

  try {
    return jsonResponse(await simulateReply(env, body.message.trim()));
  } catch (error) {
    return jsonResponse({ error: safeErrorMessage(error) }, 500);
  }
}
