import rawStoreConfig from "../config/store.json";
import type { Env, Language, StoreConfig } from "./types";

const baseStore = rawStoreConfig as StoreConfig;

export function getStoreConfig(env: Env): StoreConfig {
  const defaultLanguage: Language = env.DEFAULT_LANGUAGE === "ru" ? "ru" : baseStore.defaultLanguage;
  return {
    ...baseStore,
    brandName: env.STORE_NAME?.trim() || baseStore.brandName,
    defaultLanguage
  };
}

export function publicStoreSummary(store: StoreConfig): string {
  return [
    `Магазин: ${store.brandName}`,
    `Продажі: ${store.salesArea}`,
    `Доставка: ${store.delivery.join(", ")}`,
    `Оплата: ${store.paymentPolicy}`,
    `Обмін/повернення: ${store.returnPolicy}`
  ].join("\n");
}
