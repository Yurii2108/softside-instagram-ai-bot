import type { Env, IncomingMessage, MetaWebhookPayload } from "./types";
import { asBoolean } from "./utils";

const ALLOWED_GRAPH_HOSTS = new Set(["graph.instagram.com", "graph.facebook.com"]);

export function extractIncomingMessages(payload: MetaWebhookPayload): IncomingMessage[] {
  if (payload.object !== "instagram") return [];

  const messages: IncomingMessage[] = [];
  for (const entry of payload.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      const senderId = event.sender?.id;
      const recipientId = event.recipient?.id;
      const messageId = event.message?.mid || event.postback?.mid;
      const text = event.message?.text || event.postback?.payload || event.postback?.title;

      if (
        !senderId ||
        !recipientId ||
        !messageId ||
        !text?.trim() ||
        event.message?.is_echo === true
      ) {
        continue;
      }

      messages.push({
        senderId,
        recipientId,
        messageId,
        text: text.trim(),
        timestamp: event.timestamp
      });
    }
  }
  return messages;
}

export async function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string | undefined
): Promise<boolean> {
  if (!appSecret?.trim() || !signatureHeader?.startsWith("sha256=")) return false;

  const supplied = signatureHeader.slice("sha256=".length).toLocaleLowerCase();
  if (!/^[a-f0-9]{64}$/.test(supplied)) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return constantTimeEqual(expected, supplied);
}

export async function sendInstagramText(env: Env, recipientId: string, text: string): Promise<void> {
  const accessToken = required(env.META_ACCESS_TOKEN, "META_ACCESS_TOKEN");
  const senderId = required(env.META_SENDER_ID, "META_SENDER_ID");
  const endpoint = graphEndpoint(env, senderId);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text }
    }),
    signal: AbortSignal.timeout(12_000)
  });

  if (!response.ok) {
    const detail = await safeResponseText(response);
    throw new Error(`Meta send failed with HTTP ${response.status}: ${detail}`);
  }
}

export async function sendSenderAction(
  env: Env,
  recipientId: string,
  action: "mark_seen" | "typing_on" | "typing_off"
): Promise<void> {
  if (!asBoolean(env.SEND_TYPING_ACTIONS)) return;

  const accessToken = required(env.META_ACCESS_TOKEN, "META_ACCESS_TOKEN");
  const senderId = required(env.META_SENDER_ID, "META_SENDER_ID");
  const response = await fetch(graphEndpoint(env, senderId), {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      sender_action: action
    }),
    signal: AbortSignal.timeout(8_000)
  });

  if (!response.ok) {
    console.warn("Meta sender action failed", { status: response.status, action });
  }
}

export function verifyWebhookQuery(url: URL, verifyToken: string | undefined): Response {
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" }
    });
  }
  return new Response("Forbidden", { status: 403 });
}

function graphEndpoint(env: Env, senderId: string): string {
  const host = env.META_GRAPH_HOST?.trim() || "graph.instagram.com";
  if (!ALLOWED_GRAPH_HOSTS.has(host)) {
    throw new Error("META_GRAPH_HOST must be graph.instagram.com or graph.facebook.com");
  }
  const version = env.META_API_VERSION?.trim() || "v26.0";
  if (!/^v\d+\.\d+$/.test(version)) throw new Error("META_API_VERSION has an invalid format");
  return `https://${host}/${version}/${encodeURIComponent(senderId)}/messages`;
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function required(value: string | undefined, name: string): string {
  if (!value?.trim()) throw new Error(`${name} is required`);
  return value.trim();
}

async function safeResponseText(response: Response): Promise<string> {
  const text = await response.text();
  return text.slice(0, 500).replace(/\s+/g, " ");
}
