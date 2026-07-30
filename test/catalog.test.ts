import { describe, expect, it } from "vitest";
import { parseCatalogCsv, searchProducts } from "../src/catalog";

describe("catalog", () => {
  it("parses quoted CSV fields and ignores inactive products", () => {
    const csv = [
      "sku,name,category,price_uah,sizes,colors,stock_status,description,url,active",
      'DRESS-1,"Сукня, літня",Сукні,1299,"S|M","білий|чорний",in_stock,"Легка, з поясом",https://example.com,yes',
      "OLD-1,Стара модель,Сукні,900,S,чорний,out_of_stock,,https://example.com,false"
    ].join("\n");

    const products = parseCatalogCsv(csv);
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      sku: "DRESS-1",
      name: "Сукня, літня",
      price_uah: 1299,
      sizes: ["S", "M"],
      colors: ["білий", "чорний"],
      stock_status: "in_stock",
      active: true
    });
  });

  it("finds products by name, SKU, size, or color", () => {
    const products = parseCatalogCsv(
      [
        "sku,name,category,price_uah,sizes,colors,stock_status,description,url,active",
        "DRESS-1,Літня сукня,Сукні,1299,S|M,білий|чорний,in_stock,Легка,,true",
        "TOP-2,Базовий топ,Топи,599,M|L,коричневий,in_stock,Рубчик,,true"
      ].join("\n")
    );

    expect(searchProducts("Есть DRESS-1 в размере M?", products)[0]?.sku).toBe("DRESS-1");
    expect(searchProducts("коричневый топ", products)[0]?.sku).toBe("TOP-2");
  });
});
