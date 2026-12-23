export const rupees = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
export const roundTo = (n: number, step: number) => Math.round(n / step) * step;
export const clamp = (n: number, low = 0, high = 100) => Math.min(high, Math.max(low, n));
/** "3 years", or "18 months" when it is not a whole number of years. */
export const duration = (months: number) => (months % 12 ? `${months} months` : months === 12 ? "1 year" : `${months / 12} years`);
/** For ranges, where exact rupees would be false precision: ₹4.5 lakh, ₹1.2 crore. */
export function shortRupees(n: number) {
  const neat = (x: number) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toString();
  return n >= 1_00_00_000 ? `₹${neat(n / 1_00_00_000)} crore` : n >= 1_00_000 ? `₹${neat(n / 1_00_000)} lakh` : rupees(n);
}
