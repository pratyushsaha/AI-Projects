/** All money is held as whole paise. No floating-point rupees anywhere. */

const roundDiv = (a: number, b: number) => Math.floor((a + b / 2) / b);

/** Gateway fee. The rate is in basis points, so 200 means 2%. */
export const feeFor = (amountPaise: number, rateBps: number) => roundDiv(amountPaise * rateBps, 10_000);

/** 18% GST on the gateway fee. */
export const gstOn = (feePaise: number) => roundDiv(feePaise * 18, 100);

export function rupees(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  return `${sign}₹${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(abs / 100)}`;
}

export const percent = (bps: number) => `${bps / 100}%`;
