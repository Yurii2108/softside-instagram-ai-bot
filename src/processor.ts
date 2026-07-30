import { generateReply } from "./ai";
import { loadCatalog, searchProducts } from "./catalog";
import { sendInstagramText, sendSenderAction } from "./meta";
import {
  appendHistory,
  clearCustomerData,
  disableHandoff,
  enableHandoff,
  getHistory,
  isDuplicate,
  isHandoffEnabled
} from "./state";
import { localizedBotResumed, localizedDataDeleted, matchRule } from "./rules";
import { getStoreConfig } from "./store";
import { notifyManager } from "./telegram";
import type { Env, IncomingMessage, Language, ReplyContext } from "./types";
import { detectLanguage, safeErrorMessage, splitLongMessage } from "./utils";

export async function processIncomingMessage(env: Env, incoming: IncomingMessage): Promise<void> {
  if (incoming.senderId === env.META_SENDER_ID) return;
  if (await isDuplicate(env, incoming.messageId)) return;

  const store = getStoreConfig(env);
  const language = detectLanguage(incoming.text, store.defaultLanguage);
  const basicContext: ReplyContext = {
    message: incoming.text,
    language,
    history: [],
    products: [],
    store
  };
  const rule = matchRule(basicContext);

  if (rule.intent === "delete_data") {
    await clearCustomerData(env, incoming.senderId);
    await sendInstagramText(env, incoming.senderId, localizedDataDeleted(language));
    return;
  }

  if (rule.intent === "resume_bot") {
    await disableHandoff(env, incoming.senderId);
    await sendInstagramText(env, incoming.senderId, localizedBotResumed(language));
    return;
  }

  if (rule.intent === "manager") {
    await enableHandoff(env, incoming.senderId);
    await Promise.all([
      sendInstagramText(env, incoming.senderId, localizedManagerReply(store.managerReply, language)),
      notifyManager(env, incoming.senderId, incoming.text, "Клієнт попросив менеджера")
    ]);
    return;
  }

  if (await isHandoffEnabled(env, incoming.senderId)) {
    await notifyManager(env, incoming.senderId, incoming.text, "Діалог у режимі менеджера");
    return;
  }

  try {
    await Promise.all([
      sendSenderAction(env, incoming.senderId, "mark_seen"),
      sendSenderAction(env, incoming.senderId, "typing_on")
    ]);

    const [catalog, history] = await Promise.all([loadCatalog(env), getHistory(env, incoming.senderId)]);
    const products = searchProducts(incoming.text, catalog);
    const context: ReplyContext = {
      message: incoming.text,
      language,
      history,
      products,
      store
    };
    const reply = await generateReply(env, context);

    for (const chunk of splitLongMessage(reply.text)) {
      await sendInstagramText(env, incoming.senderId, chunk);
    }
    await appendHistory(env, incoming.senderId, [
      { role: "user", content: incoming.text },
      { role: "assistant", content: reply.text }
    ]);
    await sendSenderAction(env, incoming.senderId, "typing_off");
  } catch (error) {
    console.error("Message processing failed", {
      messageId: incoming.messageId,
      error: safeErrorMessage(error)
    });
    await notifyManager(env, incoming.senderId, incoming.text, "Помилка автоматичної відповіді");
    await safeFallback(env, incoming.senderId, language);
  }
}

export async function simulateReply(env: Env, message: string): Promise<Record<string, unknown>> {
  const store = getStoreConfig(env);
  const language = detectLanguage(message, store.defaultLanguage);
  const catalog = await loadCatalog(env);
  const products = searchProducts(message, catalog);
  const reply = await generateReply(env, {
    message,
    language,
    history: [],
    products,
    store
  });
  return {
    reply: reply.text,
    provider: reply.provider,
    model: reply.model,
    language,
    matchedProducts: products.map(({ sku, name, price_uah, stock_status }) => ({
      sku,
      name,
      price_uah,
      stock_status
    }))
  };
}

async function safeFallback(env: Env, senderId: string, language: Language): Promise<void> {
  const text =
    language === "ru"
      ? "Сейчас не получилось подготовить точный ответ. Я передала сообщение менеджеру 🤎"
      : "Зараз не вдалося підготувати точну відповідь. Я передала повідомлення менеджеру 🤎";
  try {
    await sendInstagramText(env, senderId, text);
  } catch (error) {
    console.error("Fallback message failed", { error: safeErrorMessage(error) });
  }
}

function localizedManagerReply(defaultReply: string, language: Language): string {
  if (language === "uk") return defaultReply;
  return "Передаю ваше сообщение менеджеру 🤎 Она ответит, как только сможет.";
}
