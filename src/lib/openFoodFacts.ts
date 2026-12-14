export interface OpenFoodFactsSummary {
  found: boolean;
  sourceUrl?: string;
  productName?: string;
  brands?: string;
  servingSize?: string;
  ingredientsText?: string;
  allergens?: string[];
  nutriscoreGrade?: string;
  novaGroup?: number;
  nutrimentsPer100g?: {
    energyKcal?: number;
    fat?: number;
    saturatedFat?: number;
    carbohydrates?: number;
    sugars?: number;
    fiber?: number;
    proteins?: number;
    salt?: number;
    sodium?: number;
  };
}

interface RawOFFProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  allergens_tags?: string[];
  nutriscore_grade?: string;
  nova_group?: number;
  nutriments?: Record<string, unknown>;
}

function toNum(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function summarizeProduct(p: RawOFFProduct): OpenFoodFactsSummary {
  const allergens = Array.isArray(p.allergens_tags)
    ? p.allergens_tags.map((tag) => tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " "))
    : [];

  const n = p.nutriments ?? {};
  return {
    found: true,
    sourceUrl: p.code ? `https://world.openfoodfacts.org/product/${p.code}` : undefined,
    productName: p.product_name || undefined,
    brands: p.brands || undefined,
    servingSize: p.serving_size || undefined,
    ingredientsText: p.ingredients_text_en || p.ingredients_text || undefined,
    allergens,
    nutriscoreGrade: p.nutriscore_grade ? p.nutriscore_grade.toUpperCase() : undefined,
    novaGroup: typeof p.nova_group === "number" ? p.nova_group : undefined,
    nutrimentsPer100g: {
      energyKcal: toNum(n["energy-kcal_100g"]),
      fat: toNum(n["fat_100g"]),
      saturatedFat: toNum(n["saturated-fat_100g"]),
      carbohydrates: toNum(n["carbohydrates_100g"]),
      sugars: toNum(n["sugars_100g"]),
      fiber: toNum(n["fiber_100g"]),
      proteins: toNum(n["proteins_100g"]),
      salt: toNum(n["salt_100g"]),
      sodium: toNum(n["sodium_100g"]),
    },
  };
}

export async function lookupOpenFoodFacts(
  query: string
): Promise<OpenFoodFactsSummary> {
  const cleaned = query.trim();
  if (!cleaned) return { found: false };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const headers = {
      "User-Agent": "UndoAnything/1.0 (https://localhost)",
      Accept: "application/json",
    };

    // If user typed a barcode (8-14 digits), look up directly
    if (/^\d{8,14}$/.test(cleaned)) {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${cleaned}.json?fields=code,product_name,brands,serving_size,ingredients_text,ingredients_text_en,allergens_tags,nutriscore_grade,nova_group,nutriments`,
        { headers, signal: controller.signal }
      );
      if (res.ok) {
        const data = (await res.json()) as { status?: number; product?: RawOFFProduct };
        if (data.status === 1 && data.product) {
          return summarizeProduct(data.product);
        }
      }
      return { found: false };
    }

    const searchUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      cleaned
    )}&search_simple=1&action=process&json=1&page_size=3&fields=code,product_name,brands,serving_size,ingredients_text,ingredients_text_en,allergens_tags,nutriscore_grade,nova_group,nutriments`;

    const res = await fetch(searchUrl, { headers, signal: controller.signal });
    if (!res.ok) return { found: false };

    const data = (await res.json()) as { products?: RawOFFProduct[] };
    const first = data.products?.find(
      (p) => p.product_name && (p.ingredients_text_en || p.ingredients_text || p.nutriments)
    ) ?? data.products?.[0];

    if (!first) return { found: false };
    return summarizeProduct(first);
  } catch {
    return { found: false };
  } finally {
    clearTimeout(timeout);
  }
}
