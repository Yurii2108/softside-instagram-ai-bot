import { describe, expect, it } from "vitest";
import { extractIncomingMessages, verifyMetaSignature } from "../src/meta";

describe("Meta integration", () => {
  it("extracts text and postback events and ignores echoes", () => {
    const events = extractIncomingMessages({
      object: "instagram",
      entry: [
        {
          messaging: [
            {
              sender: { id: "customer-1" },
              recipient: { id: "store-1" },
              message: { mid: "m-1", text: "Привіт" }
            },
            {
              sender: { id: "store-1" },
              recipient: { id: "customer-1" },
              message: { mid: "m-2", text: "echo", is_echo: true }
            },
            {
              sender: { id: "customer-2" },
              recipient: { id: "store-1" },
              postback: { mid: "m-3", payload: "DELIVERY" }
            }
          ]
        }
      ]
    });

    expect(events).toHaveLength(2);
    expect(events.map((event) => event.text)).toEqual(["Привіт", "DELIVERY"]);
  });

  it("validates a sha256 webhook signature", async () => {
    const body = '{"hello":"world"}';
    const secret = "test-secret";
    const signature = await signBody(body, secret);

    await expect(verifyMetaSignature(body, signature, secret)).resolves.toBe(true);
    await expect(verifyMetaSignature(`${body}x`, signature, secret)).resolves.toBe(false);
    await expect(verifyMetaSignature(body, null, secret)).resolves.toBe(false);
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
