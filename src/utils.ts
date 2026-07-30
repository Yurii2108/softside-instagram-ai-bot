import type { Language } from "./types";

const UKRAINIAN_MARKERS = /[іїєґ]/i;
const RUSSIAN_MARKERS = /[ыэъё]/i;

export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/[’'`´]/g, "")
    .replace(/[^\p{L}\p{N}\s_-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectLanguage(text: string, fallback: Language = "uk"): Language {
  if (UKRAINIAN_MARKERS.test(text)) return "uk";
  if (RUSSIAN_MARKERS.test(text)) return "ru";

  const normalized = ` ${normalizeText(text)} `;
  const ukrainianWords = [
    " привіт ",
    " будь ласка ",
    " яка ",
    " який ",
    " скільки ",
    " відправка ",
    " розмір ",
    " товар "
  ];
  const russianWords = [
    " привет ",
    " пожалуйста ",
    " какая ",
    " какой ",
    " сколько ",
    " отправка ",
    " размер ",
    " товар "
  ];

  const ukScore = ukrainianWords.filter((word) => normalized.includes(word)).length;
  const ruScore = russianWords.filter((word) => normalized.includes(word)).length;

  if (ukScore > ruScore) return "uk";
  if (ruScore > ukScore) return "ru";
  return fallback;
}

export function asBoolean(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLocaleLowerCase());
}

export function splitLongMessage(text: string, maxLength = 900): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed ? [trimmed] : [];

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxLength) {
    const candidate = remaining.slice(0, maxLength + 1);
    const splitAt = Math.max(
      candidate.lastIndexOf("\n"),
      candidate.lastIndexOf(". "),
      candidate.lastIndexOf(" ")
    );
    const safeSplit = splitAt >= Math.floor(maxLength * 0.55) ? splitAt + 1 : maxLength;
    chunks.push(remaining.slice(0, safeSplit).trim());
    remaining = remaining.slice(safeSplit).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300"
    }
  });
}

export function safeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
