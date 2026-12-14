export interface UnpriceResult {
  sellingPrice: number;
  taxPercent: number;
  mode: "markup" | "margin";
  ratePercent: number;
  preTaxPrice: number;
  taxAmount: number;
  cost: number;
  profit: number;
  effectiveMarkupPercent: number;
  effectiveMarginPercent: number;
}

export function calculateUnprice(params: {
  sellingPrice: number;
  taxPercent: number;
  ratePercent: number;
  mode: "markup" | "margin";
}): UnpriceResult {
  const { sellingPrice, taxPercent, ratePercent, mode } = params;

  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    throw new Error("Selling price must be a valid non-negative number.");
  }
  if (!Number.isFinite(taxPercent) || taxPercent < 0) {
    throw new Error("Tax % must be 0 or greater.");
  }
  if (!Number.isFinite(ratePercent)) {
    throw new Error("Markup / Margin % must be a valid number.");
  }

  const preTaxPrice = sellingPrice / (1 + taxPercent / 100);
  const taxAmount = sellingPrice - preTaxPrice;

  let cost: number;
  if (mode === "markup") {
    if (ratePercent <= -100) {
      throw new Error("Markup % must be greater than -100%.");
    }
    cost = preTaxPrice / (1 + ratePercent / 100);
  } else {
    if (ratePercent >= 100) {
      throw new Error("Margin % must be less than 100%.");
    }
    cost = preTaxPrice * (1 - ratePercent / 100);
  }

  const profit = preTaxPrice - cost;
  const effectiveMarkupPercent = cost !== 0 ? (profit / cost) * 100 : 0;
  const effectiveMarginPercent = preTaxPrice !== 0 ? (profit / preTaxPrice) * 100 : 0;

  return {
    sellingPrice,
    taxPercent,
    mode,
    ratePercent,
    preTaxPrice,
    taxAmount,
    cost,
    profit,
    effectiveMarkupPercent,
    effectiveMarginPercent,
  };
}
