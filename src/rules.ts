import type { Language, ReplyContext } from "./types";
import { normalizeText } from "./utils";

export type RuleIntent =
  | "greeting"
  | "delivery"
  | "payment"
  | "returns"
  | "manager"
  | "delete_data"
  | "resume_bot"
  | "availability"
  | "catalog"
  | "unknown";

interface RuleResult {
  intent: RuleIntent;
  text?: string;
  confidence: "high" | "medium" | "low";
}

export function matchRule(context: ReplyContext): RuleResult {
  const text = normalizeText(context.message);
  const language = context.language;

  if (
    includesAny(text, [
      "видалити мої дані",
      "удалить мои данные",
      "забудь мене",
      "забудь меня",
      "delete my data"
    ])
  ) {
    return { intent: "delete_data", confidence: "high" };
  }

  if (includesAny(text, ["повернути бота", "вернуть бота", "увімкнути бота", "включить бота"])) {
    return { intent: "resume_bot", confidence: "high" };
  }

  if (
    includesAny(text, [
      "менеджер",
      "оператор",
      "живою людиною",
      "живой человек",
      "позовите человека",
      "покличте людину"
    ])
  ) {
    return { intent: "manager", confidence: "high" };
  }

  if (includesAny(text, ["доставка", "відправка", "отправка", "нова пошта", "укрпошта", "укрпочта"])) {
    const carriers = context.store.delivery.join(", ");
    return {
      intent: "delivery",
      confidence: "high",
      text:
        language === "ru"
          ? `Отправляем заказы по Украине: ${carriers}. Точную стоимость и срок рассчитывает перевозчик.`
          : `Відправляємо замовлення по Україні: ${carriers}. Точну вартість і строк розраховує перевізник.`
    };
  }

  if (
    includesAny(text, [
      "оплата",
      "оплатить",
      "наложка",
      "післяплата",
      "предоплата",
      "передоплата"
    ])
  ) {
    return {
      intent: "payment",
      confidence: "high",
      text:
        language === "ru"
          ? context.store.paymentPolicy
              .replace("Спосіб оплати", "Способ оплаты")
              .replace("можливість післяплати", "возможность наложенного платежа")
              .replace("менеджер підтверджує", "менеджер подтверждает")
              .replace("перед оформленням замовлення", "до оформления заказа")
          : context.store.paymentPolicy
    };
  }

  if (
    includesAny(text, [
      "повернення",
      "повернути",
      "обмін",
      "возврат",
      "вернуть",
      "обмен",
      "брак"
    ])
  ) {
    return {
      intent: "returns",
      confidence: "high",
      text:
        language === "ru"
          ? "Условия обмена или возврата менеджер уточнит для конкретного товара до оформления заказа."
          : context.store.returnPolicy
    };
  }

  if (includesAny(text, ["привіт", "добрий день", "доброго дня", "привет", "здравствуйте", "добрый день"])) {
    return {
      intent: "greeting",
      confidence: "high",
      text:
        language === "ru"
          ? `Здравствуйте! Я виртуальный помощник ${context.store.brandName}. Подскажу по товарам, размерам, доставке и оплате 🤎`
          : `Вітаю! Я віртуальний помічник ${context.store.brandName}. Підкажу щодо товарів, розмірів, доставки та оплати 🤎`
    };
  }

  if (includesAny(text, ["каталог", "что есть", "що є", "покажите товары", "покажіть товари"])) {
    return { intent: "catalog", confidence: "medium" };
  }

  if (
    includesAny(text, [
      "в наявності",
      "есть в наличии",
      "наявність",
      "наличие",
      "розмір",
      "размер",
      "ціна",
      "цена"
    ])
  ) {
    return { intent: "availability", confidence: "medium" };
  }

  return { intent: "unknown", confidence: "low" };
}

export function fallbackRuleReply(context: ReplyContext, intent: RuleIntent): string {
  const { language, products, store } = context;

  if ((intent === "availability" || intent === "catalog") && products.length) {
    const items = products.slice(0, 5).map((product) => {
      const price = product.price_uah === null ? "" : ` — ${product.price_uah} грн`;
      const sizes = product.sizes.length ? ` (${product.sizes.join(", ")})` : "";
      return `• ${product.name}${sizes}${price}`;
    });
    const intro = language === "ru" ? "Вот что нашлось в каталоге:" : "Ось що знайшлося в каталозі:";
    return `${intro}\n${items.join("\n")}`;
  }

  if (intent === "availability") {
    return language === "ru"
      ? "Напишите название или артикул товара, цвет и нужный размер — я проверю каталог."
      : "Напишіть назву або артикул товару, колір і потрібний розмір — я перевірю каталог.";
  }

  return language === "ru"
    ? "Я пока не нашёл точного ответа. Напишите название или артикул товара либо попросите позвать менеджера 🤎"
    : store.unknownReply;
}

function includesAny(text: string, needles: string[]): boolean {
  return needles.some((needle) => text.includes(normalizeText(needle)));
}

export function localizedDataDeleted(language: Language): string {
  return language === "ru"
    ? "История этого диалога и режим передачи менеджеру удалены."
    : "Історію цього діалогу та режим передачі менеджеру видалено.";
}

export function localizedBotResumed(language: Language): string {
  return language === "ru"
    ? "Автоматические ответы снова включены."
    : "Автоматичні відповіді знову увімкнено.";
}
