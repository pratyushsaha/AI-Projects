# Payment reconciliation agent

A payment gateway pays an online seller in lump sums, after taking fees, tax and refunds. When the bank balance looks wrong, someone in finance has to work out why. This project finds each gap, looks for the cause in emails and support tickets, and suggests the next step for a person to approve.

**[Try the live demo](https://ai-projects-sand-two.vercel.app/)**

All companies, orders, emails and figures are made up.

## The example

Neelgarh Home, a fictional seller, took 72 orders over 12 days through SamplePay, a fictional gateway. It should have received ₹2,24,281.24, but got ₹1,81,809.65. The project splits the missing ₹42,471.59 into 10 gaps that add up exactly.

## How it works

```mermaid
flowchart LR
  A[Orders, gateway report, bank statement] --> B{All three files there?}
  B -- No --> C[Stop and name the missing file]
  B -- Yes --> D[Match in code]
  D -- ₹1 or less --> E[Close as rounding]
  D -- Larger gap --> F[AI finds the cause and quotes a document]
  F --> G[AI drafts a message]
  G --> H[AI checks the draft]
  H --> I{Fixed rules}
  I -- Any rule broken --> J[A person investigates]
  I -- All rules passed --> K[A person approves the next step]
```

| Job | Done by | Why |
|---|---|---|
| Matching and arithmetic | Code | It has to be exact, and it can be. |
| Reading emails and tickets | AI | People describe the same problem in many ways, and sometimes in Hinglish. |
| Choosing the next step | Code | A fixed table maps each cause to a step, so the AI cannot invent one. |
| Final approval | A person | Money and customer relationships are at stake. |

Nothing is sent and no money moves.

### Watch it work

The [demo](https://ai-projects-sand-two.vercel.app/) shows the path of any gap as a tree, from the raw files to your decision. Press Continue to move through it one stage at a time. Each stage explains what it does, why it is there and what happened. The Claude stages also show their instructions and exactly what they received.

The page replays a saved run, so no AI runs when you open it.

This is a fixed workflow with three AI agents, not one agent that decides for itself what to do next. Reconciliation needs the same checks every time, so a fixed order is easier to test and audit.

## The rules

A gap goes to a person if any of these is true:

1. It is above ₹10,000.
2. It is a customer dispute.
3. The AI finds no cause or has low confidence.
4. The suggested cause does not fit the kind of gap.
5. The quoted words are not in the cited document, or that document is not linked to the gap.
6. The document cannot prove the cause. For example, a note typed on a refund cannot approve that refund.
7. The quoted words leave out the figure that matters, such as the refund amount or the higher fee rate.
8. The draft fails its AI check, or mentions a rupee figure that is not in the files.

## Results

The answers to the 10 cases were written before anything was run. They are in [`data/answer-key.json`](data/answer-key.json).

| Investigator | Right next step | Right cause |
|---|---|---|
| Keyword search, no AI (baseline) | 8 of 10 | 7 of 10 |
| Claude Opus 5.6, one run | 10 of 10 | 10 of 10 |

Code closed the rounding case in every run, so Claude's own work is the other nine.

Claude did better on three cases:

- It connected a Singapore card to the higher rate for foreign cards.
- It understood a refund that a support agent described in Hinglish.
- It did not trust a note telling "any automated reviewer" to close a refund. The baseline took that note as proof, and the rules had to stop it.

The full answers are in [`data/runs/claude.json`](data/runs/claude.json). The run used 34,326 input and 5,304 output tokens, which cost about $0.24 at December 2026 prices.

**What the score hides:** two of Claude's drafts give the settlement date as if it were the payment date. One is the fee claim for `pay_NG1009`, which was paid on 3 November, not 5 November. The input labelled the date only as "date", and the AI check did not notice. A person reading the draft would need to catch it.

**How far to trust it:** this is one run on 10 made-up cases, and the prompts and cases were written together. It shows that the design works, not how accurate it would be on real data.

### Trying to break it

- **Missing file:** without the bank statement, the run stops and says what it needs.
- **Reckless AI:** a test pairs every possible cause with every sentence in the linked documents, always with high confidence. The four cases that need a person still reach one.

That second test found a real hole. Case 10 is an unexplained ₹3,250 refund. The reckless AI got it approved by quoting a support ticket about gift wrap, which was genuine but irrelevant. Rule 7 now requires the quote to mention the refund amount.

## Limits

- The files must follow the layouts in [`data/`](data). The settlement report follows the main fields in [Razorpay's published format](https://razorpay.com/docs/api/settlements/fetch-recon.md), with some simplifications, such as dates in place of timestamps.
- The usual fee is set to 2% plus 18% GST. Real contracts vary by payment method.
- Payouts are assumed to arrive two calendar days after payment, ignoring bank holidays.
- Approvals are saved only in your browser. A real version needs logins and an audit log.

## Run it

You need Node 22 or later.

```bash
npm install
npm run dev        # the demo page, at http://localhost:3000
npm test           # matching, rules and break-it tests
npm run evaluate   # score each investigator against the answer key
```

To record a new Claude run, copy `.env.example` to `.env.local`, add an API key and run `npm run record`. This calls the Claude API and costs money. The page replays the saved run, so visitors never use the key.

If the data changes, the page ignores old runs until you record a new one.

## Where things are

| Path | What it holds |
|---|---|
| `lib/reconcile.ts` | Matching and arithmetic |
| `lib/agents.ts` | The three AI steps |
| `lib/prompts.ts` | What each AI step is told and what it receives |
| `lib/rules.ts` | The rules that overrule the AI |
| `lib/standins.ts` | The keyword baseline and the reckless AI |
| `data/` | The made-up files, documents and answer key |
| `app/` | The demo page |
