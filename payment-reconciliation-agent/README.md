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

### The team

| Name | What it is | Its job |
|---|---|---|
| Manager | Code | The orchestrator. Calls each worker in a fixed order and passes on the work. |
| Calculator | Code | Matches the files, does all the arithmetic and finds each gap. |
| Investigator | AI agent | Finds the likely cause and quotes the document that proves it. |
| Rulebook | Code | Tests the proof, picks the next step from a fixed table and can overrule the AI. |
| Writer | AI agent | Drafts a message to the gateway, the accounts team or the finance head. |
| Checker | AI agent | Compares the draft with the documents. |
| You | Person | Approve or reject every AI suggestion. |

Nothing is sent and no money moves.

### Workflow or agent?

Both, on purpose. The order of checks is a fixed workflow, because finance needs the same checks every time and has to be able to audit them. Inside it, the Investigator is an agent that chooses its own steps, because nobody knows in advance which document explains a gap. It has three read-only tools: search the documents, open one, and look up the records for a reference. It gets at most 10 turns, and if it runs out, the gap goes to a person.

In the saved run it made between 3 and 23 look-ups for each gap. The 23 were for a deduction that no document explains. It then said the cause was unknown, which is the right answer.

### The demo

The [demo](https://ai-projects-sand-two.vercel.app/) has five short screens: meet the team, see the problem, follow one gap from start to finish, try to break it, and check the results. It replays a saved run, so no AI runs when you open it. Each AI step can show its exact instructions and what it was sent.

## The rules

A gap goes to a person if any of these is true:

1. It is above ₹10,000.
2. It is a customer dispute.
3. The AI finds no cause or has low confidence.
4. The suggested cause does not fit the kind of gap.
5. The quoted words are not in the cited document, or that document is not linked to the gap or was never opened.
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

The full answers are in [`data/runs/claude.json`](data/runs/claude.json). The run used 117,897 input and 9,856 output tokens, which cost about $0.67 at December 2026 prices. Before the Investigator had tools, a run cost about $0.24 and got the same score, so on 10 cases the tools add cost without a better score. They matter when there are too many documents to hand over.

**A mistake that shaped the design:** in an earlier run, two drafts gave the payout date as the payment date, and the Checker missed both. The input had labelled it only as "date". The agents are now told which date it is, and both drafts are right in this run. A check of all nine drafts against the files found no wrong facts. One rests on thin proof: the reversed payment for `NG-1039` is supported only by the customer's own email.

**How far to trust it:** this is one run on 10 made-up cases, and the prompts and cases were written together. It shows that the design works, not how accurate it would be on real data.

### Trying to break it

- **No AI:** keyword search gets 8 of 10 next steps right.
- **Missing file:** without the bank statement, the run stops and says what it needs.
- **Lying AI:** a test pairs every possible cause with every sentence in the linked documents, always with high confidence. The four cases that need a person still reach one.

That second test found a real hole. Case 10 is an unexplained ₹3,250 refund. The lying AI got it approved by quoting a support ticket about gift wrap, which was genuine but irrelevant. Rule 7 now requires the quote to mention the refund amount.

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

To record a new Claude run, copy `.env.example` to `.env.local`, add an API key and run `npm run record`. This calls the Claude API and costs money. It stops without saving if the cost passes about $2. The page replays the saved run, so visitors never use the key.

If the data changes, the page ignores old runs until you record a new one.

## Where things are

| Path | What it holds |
|---|---|
| `lib/reconcile.ts` | Matching and arithmetic |
| `lib/agents.ts` | The Manager and the three AI agents |
| `lib/tools.ts` | The Investigator's tools |
| `lib/prompts.ts` | What each AI agent is told and what it receives |
| `lib/rules.ts` | The rules that overrule the AI |
| `lib/standins.ts` | The keyword baseline and the lying AI |
| `data/` | The made-up files, documents and answer key |
| `app/` | The demo page |
