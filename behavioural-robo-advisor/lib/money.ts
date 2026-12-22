export const rupees = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
export const roundTo = (n: number, step: number) => Math.round(n / step) * step;
export const clamp = (n: number, low = 0, high = 100) => Math.min(high, Math.max(low, n));
