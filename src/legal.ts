import type { Env } from "./types";
import { escapeHtml, htmlResponse } from "./utils";

export function privacyPage(env: Env): Response {
  const store = escapeHtml(env.STORE_NAME || "sof_tside_ua");
  const contact = escapeHtml(env.PRIVACY_CONTACT || "контакт не вказано");
  return htmlResponse(`<!doctype html>
<html lang="uk">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Політика конфіденційності — ${store}</title></head>
<body style="font-family:system-ui;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.55">
  <h1>Політика конфіденційності ${store}</h1>
  <p>Бот обробляє повідомлення, які користувач добровільно надсилає магазину в Instagram, виключно для відповіді на запит та обслуговування клієнта.</p>
  <p>Коротка історія діалогу може тимчасово зберігатися для підтримання контексту. Платіжні паролі, CVV та коди підтвердження бот не запитує.</p>
  <p>Для формування відповіді текст повідомлення може передаватися обраному постачальнику AI, якщо AI увімкнено власником магазину.</p>
  <p>Щоб видалити збережену ботом історію, напишіть у Direct: <strong>«видалити мої дані»</strong>.</p>
  <p>Контакт відповідальної особи: ${contact}</p>
</body></html>`);
}

export function dataDeletionPage(env: Env): Response {
  const store = escapeHtml(env.STORE_NAME || "sof_tside_ua");
  const contact = escapeHtml(env.PRIVACY_CONTACT || "контакт не вказано");
  return htmlResponse(`<!doctype html>
<html lang="uk">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Видалення даних — ${store}</title></head>
<body style="font-family:system-ui;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.55">
  <h1>Видалення даних</h1>
  <p>Напишіть у Direct магазину <strong>«видалити мої дані»</strong>. Бот видалить збережену ним історію діалогу та підтвердить виконання.</p>
  <p>Якщо автоматичний спосіб недоступний, зверніться: ${contact}</p>
</body></html>`);
}
