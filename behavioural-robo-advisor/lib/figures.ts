/** The rule that checks AI writing before a visitor sees it. */
const numbers = (text: string) => (text.replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

const PROMISES = /\b(guarantee[ds]?|assured|risk[- ]free|can(?:no|')t lose|sure[- ]shot)\b/i;
const PRODUCTS = /\b(navi(?! mumbai)|sbi|hdfc|icici|axis|kotak|zerodha|groww|nippon|uti|tata|mirae|vanguard|blackrock|nifty|sensex|bitcoin)\b/i;

/** Returns the reason to reject the text, or null if it can be shown. */
export function problemWith(text: string, facts: unknown, maxLength: number): string | null {
  if (!text.trim()) return "it was empty";
  if (text.length > maxLength) return "it was too long";
  const known = new Set(numbers(JSON.stringify(facts)));
  const invented = numbers(text).find((n) => !known.has(n));
  if (invented !== undefined) return `it used a figure that is not in the facts (${invented})`;
  if (PROMISES.test(text)) return "it promised a result";
  if (PRODUCTS.test(text)) return "it named a real product or company";
  return null;
}
