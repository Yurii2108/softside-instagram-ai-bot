import { afterEach, describe, expect, it, vi } from "vitest";
import { handleRequest } from "../src";
import type { Env, ExecutionContextLike } from "../src/types";

class TestExecutionContext implements ExecutionContextLike {
  private readonly promises: Promise<unknown>[] = [];

  waitUntil(promise: Promise<unknown>): void {
    this.promises.push(promise);
  }

  async flush(): Promise<void> {
    await Promise.all(this.promises);
  }
}

const baseEnv: Env = {
  META_VERIFY_TOKEN: "verify-me",
  META_APP_SECRET: "meta-secret",
  META_ACCESS_TOKEN: "meta-access-token",
  META_SENDER_ID: "store-123",
  META_API_VERSION: "v26.0",
  META_GRAPH_HOST: "graph.instagram.com",
  AI_PROVIDER: "rules",
  STORE_NAME: "sof_tside_ua",
  DEFAULT_LANGUAGE: "uk",
  SEND_TYPING_ACTIONS: "false",
  SIMULATOR_TOKEN: "simulate-me"
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("worker routes", () => {
  it("serves health information", async () => {
    const response = await handleRequest(
      new Request("https://bot.example/health"),
      baseEnv,
      new TestExecutionContext()
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      store: "sof_tside_ua",
      aiProvider: "rules"
    });
  });

  it("verifies the Meta webhook token", async () => {
    const response = await handleRequest(
      new Request(
        "https://bot.example/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc123"
      ),
      baseEnv,
      new TestExecutionContext()
    );
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("abc123");
  });

  it("rejects unsigned webhook payloads", async () => {
    const response = await handleRequest(
      new Request("https://bot.example/webhook", {
        method: "POST",
        body: "{}"
      }),
      baseEnv,
      new TestExecutionContext()
    );
    expect(response.status).toBe(403);
  });

  it("answers an incoming Instagram message and acknowledges Meta immediately", async () => {
    const sentBodies: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      sentBodies.push(JSON.parse(String(init?.body)) as unknown);
      return new Response('{"recipient_id":"customer-42","message_id":"out-1"}', {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    });

    const body = JSON.stringify({
      object: "instagram",
      entry: [
        {
          messaging: [
            {
              sender: { id: "customer-42" },
              recipient: { id: "store-123" },
              message: { mid: `incoming-${crypto.randomUUID()}`, text: "Привіт" }
            }
          ]
        }
      ]
    });
    const signature = await signBody(body, "meta-secret");
    const context = new TestExecutionContext();
    const response = await handleRequest(
      new Request("https://bot.example/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": signature
        },
        body
      }),
      baseEnv,
      context
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ received: true, messages: 1 });
    await context.flush();
    expect(sentBodies).toHaveLength(1);
    expect(sentBodies[0]).toMatchObject({
      recipient: { id: "customer-42" },
      message: { text: expect.stringContaining("sof_tside_ua") }
    });
  });

  it("supports a protected local simulator", async () => {
    const response = await handleRequest(
      new Request("https://bot.example/simulate", {
        method: "POST",
        headers: {
          authorization: "Bearer simulate-me",
          "content-type": "application/json"
        },
        body: JSON.stringify({ message: "Какая у вас доставка?" })
      }),
      baseEnv,
      new TestExecutionContext()
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      provider: "rules",
      language: "ru",
      reply: expect.stringContaining("Украине")
    });
  });
});

async function signBody(body: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const hex = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `sha256=${hex}`;
}
