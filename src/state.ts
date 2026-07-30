import type { ChatMessage, Env } from "./types";
import { sha256 } from "./utils";

const HISTORY_TTL_SECONDS = 24 * 60 * 60;
const DEDUPE_TTL_SECONDS = 24 * 60 * 60;
const HANDOFF_TTL_SECONDS = 12 * 60 * 60;
const MAX_HISTORY_MESSAGES = 10;

interface MemoryValue {
  value: string;
  expiresAt: number;
}

const memory = new Map<string, MemoryValue>();

export async function isDuplicate(env: Env, messageId: string): Promise<boolean> {
  const key = await secureKey("event", messageId);
  const existing = await stateGet(env, key);
  if (existing) return true;
  await statePut(env, key, "1", DEDUPE_TTL_SECONDS);
  return false;
}

export async function getHistory(env: Env, senderId: string): Promise<ChatMessage[]> {
  const key = await secureKey("history", senderId);
  const value = await stateGet(env, key);
  if (!value) return [];

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChatMessage =>
          Boolean(
            item &&
              typeof item === "object" &&
              ((item as ChatMessage).role === "user" || (item as ChatMessage).role === "assistant") &&
              typeof (item as ChatMessage).content === "string"
          )
      )
      .slice(-MAX_HISTORY_MESSAGES);
  } catch {
    return [];
  }
}

export async function appendHistory(
  env: Env,
  senderId: string,
  messages: ChatMessage[]
): Promise<void> {
  const current = await getHistory(env, senderId);
  const next = [...current, ...messages].slice(-MAX_HISTORY_MESSAGES);
  const key = await secureKey("history", senderId);
  await statePut(env, key, JSON.stringify(next), HISTORY_TTL_SECONDS);
}

export async function clearCustomerData(env: Env, senderId: string): Promise<void> {
  const historyKey = await secureKey("history", senderId);
  const handoffKey = await secureKey("handoff", senderId);
  await Promise.all([stateDelete(env, historyKey), stateDelete(env, handoffKey)]);
}

export async function enableHandoff(env: Env, senderId: string): Promise<void> {
  const key = await secureKey("handoff", senderId);
  await statePut(env, key, "1", HANDOFF_TTL_SECONDS);
}

export async function disableHandoff(env: Env, senderId: string): Promise<void> {
  const key = await secureKey("handoff", senderId);
  await stateDelete(env, key);
}

export async function isHandoffEnabled(env: Env, senderId: string): Promise<boolean> {
  const key = await secureKey("handoff", senderId);
  return (await stateGet(env, key)) === "1";
}

async function secureKey(prefix: string, rawId: string): Promise<string> {
  return `${prefix}:${await sha256(rawId)}`;
}

async function stateGet(env: Env, key: string): Promise<string | null> {
  if (env.BOT_KV) return env.BOT_KV.get(key);

  const cached = memory.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  return cached.value;
}

async function statePut(env: Env, key: string, value: string, ttlSeconds: number): Promise<void> {
  if (env.BOT_KV) {
    await env.BOT_KV.put(key, value, { expirationTtl: ttlSeconds });
    return;
  }
  memory.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1_000
  });
}

async function stateDelete(env: Env, key: string): Promise<void> {
  if (env.BOT_KV) {
    await env.BOT_KV.delete(key);
    return;
  }
  memory.delete(key);
}
