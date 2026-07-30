import fallbackCatalog from "../data/catalog.json";
import type { Env, Product } from "./types";
import { normalizeText } from "./utils";

interface CacheEntry {
  expiresAt: number;
  products: Product[];
}

let remoteCache: CacheEntry | undefined;

const STOP_WORDS = new Set([
  "а",
  "але",
  "в",
  "ви",
  "для",
  "до",
  "є",
  "и",
  "или",
  "как",
  "можно",
  "на",
  "не",
  "пожалуйста",
  "будь",
  "ласка",
  "по",
  "у",
  "це",
  "що",
  "это",
  "я"
]);

export async function loadCatalog(env: Env): Promise<Product[]> {
  const remoteUrl = env.CATALOG_CSV_URL?.trim();
  if (!remoteUrl) return sanitizeCatalog(fallbackCatalog);

  if (!remoteUrl.startsWith("https://")) {
    throw new Error("CATALOG_CSV_URL must use HTTPS");
  }

  if (remoteCache && remoteCache.expiresAt > Date.now()) {
    return remoteCache.products;
  }

  try {
    const response = await fetch(remoteUrl, {
      headers: { accept: "text/csv, text/plain;q=0.9" },
      signal: AbortSignal.timeout(8_000)
    });
    if (!response.ok) {
      throw new Error(`Catalog returned HTTP ${response.status}`);
    }
    const products = parseCatalogCsv(await response.text());
    remoteCache = {
      expiresAt: Date.now() + 60_000,
      products
    };
    return products;
  } catch (error) {
    console.error("Remote catalog unavailable; using bundled fallback", {
      message: error instanceof Error ? error.message : "unknown"
    });
    return sanitizeCatalog(fallbackCatalog);
  }
}

export function parseCatalogCsv(csv: string): Product[] {
  const rows = parseCsv(csv);
  const [header, ...body] = rows;
  if (!header) return [];

  const names = header.map((cell) => normalizeText(cell).replaceAll(" ", "_"));
  return body
    .filter((row) => row.some((cell) => cell.trim() !== ""))
    .map((row) => {
      const record = Object.fromEntries(names.map((name, index) => [name, row[index]?.trim() ?? ""]));
      return normalizeProduct({
        sku: record.sku,
        name: record.name,
        category: record.category,
        price_uah: record.price_uah,
        sizes: record.sizes,
        colors: record.colors,
        stock_status: record.stock_status,
        description: record.description,
        url: record.url,
        active: record.active
      });
    })
    .filter((product) => product.active && product.sku && product.name);
}

export function searchProducts(query: string, products: Product[], limit = 8): Product[] {
  const activeProducts = products.filter((product) => product.active);
  if (activeProducts.length <= limit && isGenericCatalogRequest(query)) {
    return activeProducts;
  }

  const tokens = normalizeText(query)
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));

  if (tokens.length === 0) return activeProducts.slice(0, limit);

  return activeProducts
    .map((product) => {
      const searchable = normalizeText(
        [
          product.sku,
          product.name,
          product.category,
          product.description,
          product.sizes.join(" "),
          product.colors.join(" ")
        ].join(" ")
      );
      const name = normalizeText(product.name);
      const sku = normalizeText(product.sku);
      let score = 0;
      for (const token of tokens) {
        if (sku === token) score += 12;
        if (name.includes(token)) score += 5;
        if (searchable.includes(token)) score += 2;
      }
      return { product, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ product }) => product);
}

export function formatProductsForPrompt(products: Product[]): string {
  if (products.length === 0) {
    return "Відповідних активних товарів у каталозі не знайдено.";
  }

  return products
    .map((product) => {
      const price = product.price_uah === null ? "ціна не вказана" : `${product.price_uah} грн`;
      return [
        `Артикул: ${product.sku}`,
        `Назва: ${product.name}`,
        `Категорія: ${product.category || "не вказана"}`,
        `Ціна: ${price}`,
        `Розміри: ${product.sizes.length ? product.sizes.join(", ") : "не вказані"}`,
        `Кольори: ${product.colors.length ? product.colors.join(", ") : "не вказані"}`,
        `Наявність: ${product.stock_status}`,
        `Опис: ${product.description || "немає"}`,
        `Посилання: ${product.url || "немає"}`
      ].join("; ");
    })
    .join("\n");
}

function sanitizeCatalog(input: unknown): Product[] {
  if (!Array.isArray(input)) return [];
  return input.map(normalizeProduct).filter((product) => product.active && product.sku && product.name);
}

function normalizeProduct(input: unknown): Product {
  const value = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const rawStatus = stringValue(value.stock_status);
  const stockStatus: Product["stock_status"] = [
    "in_stock",
    "out_of_stock",
    "preorder",
    "unknown"
  ].includes(rawStatus)
    ? (rawStatus as Product["stock_status"])
    : "unknown";

  return {
    sku: stringValue(value.sku),
    name: stringValue(value.name),
    category: stringValue(value.category),
    price_uah: priceValue(value.price_uah),
    sizes: listValue(value.sizes),
    colors: listValue(value.colors),
    stock_status: stockStatus,
    description: stringValue(value.description),
    url: stringValue(value.url),
    active: booleanValue(value.active)
  };
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function priceValue(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const parsed = Number(String(value).replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function listValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(stringValue).filter(Boolean);
  return stringValue(value)
    .split(/[|,;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function booleanValue(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "так", "да"].includes(stringValue(value).toLocaleLowerCase());
}

function isGenericCatalogRequest(query: string): boolean {
  const value = normalizeText(query);
  return ["каталог", "товари", "товары", "що є", "что есть"].some((phrase) => value.includes(phrase));
}

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const source = csv.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
      continue;
    }
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
      continue;
    }
    if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
