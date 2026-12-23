import { ArrowRight } from "lucide-react";
import { rupees } from "../lib/money";
import type { Reconciliation } from "../lib/reconcile";
import type { Item } from "./labels";

export function Problem({ result: r, items, onOpen }: { result: Reconciliation; items: Item[]; onOpen: (ref: string) => void }) {
  const lines: [string, number][] = [
    [`${r.totalOrders} paid orders`, r.ordersPaid],
    ["Gateway fees and GST at the usual 2%", -r.expectedFees],
    ["Refunds in the books", -r.bookedRefunds],
    ["Payouts not due yet", -r.inTransit],
  ];
  return (
    <>
      <h1 tabIndex={-1}>{rupees(r.difference)} is missing</h1>
      <p className="lead">Neelgarh Home, an online seller, was paid through SamplePay, a payment gateway. Less money arrived than it should have.</p>
      <div className="two">
        <section className="card pad">
          <h2>The sum</h2>
          <dl className="sum">
            <div>
              <dt>Should be in the bank</dt>
              <dd>{rupees(r.expected)}</dd>
            </div>
            <div>
              <dt>Arrived</dt>
              <dd>{rupees(r.received)}</dd>
            </div>
            <div className="total">
              <dt>Missing</dt>
              <dd>{rupees(r.difference)}</dd>
            </div>
          </dl>
          <details>
            <summary>How the first figure is worked out</summary>
            <dl className="sum small">
              {lines.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{rupees(value)}</dd>
                </div>
              ))}
            </dl>
          </details>
          <p className="soft note">Both companies and all figures are made up.</p>
        </section>
        <section className="card pad">
          <h2>The Calculator splits it into {items.length} gaps</h2>
          <ul className="gaps">
            {items.map(({ gap }) => (
              <li key={gap.ref}>
                <button onClick={() => onOpen(gap.ref)}>
                  <span>{gap.headline}</span>
                  <strong>{rupees(gap.impact)}</strong>
                  <ArrowRight aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
