export type AiProvider = "rules" | "openai" | "gemini";
export type Language = "uk" | "ru";
export type ChatRole = "user" | "assistant";

export interface Env {
  META_VERIFY_TOKEN?: string;
  META_APP_SECRET?: string;
  META_ACCESS_TOKEN?: string;
  META_SENDER_ID?: string;
  META_API_VERSION?: string;
  META_GRAPH_HOST?: string;

  AI_PROVIDER?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;

  STORE_NAME?: string;
  DEFAULT_LANGUAGE?: string;
  CATALOG_CSV_URL?: string;
  SEND_TYPING_ACTIONS?: string;

  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  SIMULATOR_TOKEN?: string;
  PRIVACY_CONTACT?: string;

  BOT_KV?: KVNamespace;
}

export interface StoreConfig {
  brandName: string;
  assistantName: string;
  defaultLanguage: Language;
  supportedLanguages: Language[];
  salesArea: string;
  delivery: string[];
  paymentPolicy: string;
  returnPolicy: string;
  supportPolicy: string;
  tone: string;
  managerReply: string;
  unknownReply: string;
}

export interface Product {
  sku: string;
  name: string;
  category: string;
  price_uah: number | null;
  sizes: string[];
  colors: string[];
  stock_status: "in_stock" | "out_of_stock" | "preorder" | "unknown";
  description: string;
  url: string;
  active: boolean;
}

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface IncomingMessage {
  senderId: string;
  recipientId: string;
  messageId: string;
  text: string;
  timestamp?: number;
}

export interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    messaging?: Array<{
      sender?: { id?: string };
      recipient?: { id?: string };
      timestamp?: number;
      message?: {
        mid?: string;
        text?: string;
        is_echo?: boolean;
      };
      postback?: {
        mid?: string;
        payload?: string;
        title?: string;
      };
    }>;
  }>;
}

export interface ReplyContext {
  message: string;
  language: Language;
  history: ChatMessage[];
  products: Product[];
  store: StoreConfig;
}

export interface AiReply {
  text: string;
  provider: AiProvider;
  model?: string;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}
