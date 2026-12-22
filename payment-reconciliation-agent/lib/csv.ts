import type { BankRow, Order, SettlementRow } from "./types";

function parse(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(cell), (cell = "");
    else if (c === "\n") row.push(cell), rows.push(row), (row = []), (cell = "");
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((cells, i) => {
    if (cells.length !== header.length) throw new Error(`Row ${i + 2} has ${cells.length} columns, expected ${header.length}`);
    return Object.fromEntries(header.map((h, j) => [h, cells[j]]));
  });
}

function table<T>(name: string, text: string, numbers: string[], booleans: string[], required: string[]): T[] {
  return parse(text).map((r, i) => {
    for (const column of required) if (!(column in r)) throw new Error(`${name} is missing the column "${column}"`);
    const out: Record<string, unknown> = { ...r };
    for (const n of numbers) {
      if (!/^-?\d+$/.test(r[n])) throw new Error(`${name} row ${i + 2}: "${n}" must be whole paise, got "${r[n]}"`);
      out[n] = Number(r[n]);
    }
    for (const b of booleans) out[b] = r[b] === "true";
    return out as T;
  });
}

export const parseOrders = (t: string) =>
  table<Order>("Orders", t, ["amount", "refunded_amount"], [], ["order_receipt", "amount", "refunded_amount", "status"]);
export const parseSettlements = (t: string) =>
  table<SettlementRow>("Settlement report", t, ["debit", "credit", "amount", "fee", "tax"], ["settled"], ["entity_id", "type", "debit", "credit", "amount", "fee", "tax", "settled", "settlement_id", "settlement_utr", "order_receipt"]);
export const parseBank = (t: string) =>
  table<BankRow>("Bank statement", t, ["debit", "credit"], [], ["date", "narration", "utr", "debit", "credit"]);
