import type { Env } from "./types";

export async function notifyManager(
  env: Env,
  customerId: string,
  customerMessage: string,
  reason: string
): Promise<void> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;

  const text = [
    `🔔 ${env.STORE_NAME || "Instagram-магазин"}`,
    `Причина: ${reason}`,
    `Instagram scoped ID: ${customerId}`,
    `Повідомлення: ${customerMessage.slice(0, 1_500)}`
  ].join("\n");

  const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true
    }),
    signal: AbortSignal.timeout(8_000)
  });

  if (!response.ok) {
    console.warn("Telegram manager notification failed", { status: response.status });
  }
}
