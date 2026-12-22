# Nerve check: a behavioural robo-advisor

Most robo-advisors ask how much risk you can take and believe the answer. This one also watches what you do, and checks what a household can afford. When the three disagree, it asks why before it plans anything.

![The ten-year board, stopped at a market crash](docs/crash.jpg)

It takes about 7 minutes to play. Everything about money in it is made up. It is for learning, and is not financial advice or a psychological assessment.

## What you do

1. **Three experiments, as yourself.** Open boxes before a bomb, choose between money now and more later, and invest with and without seeing every result.
2. **Goals.** Five questions about one short-term and one long-term goal. AI picks and words the last three.
3. **Ten years on a snakes and ladders board.** Salary, spending, bonuses and markets move month by month. The game stops six times, for things like a crash, a hot tip or a late salary.
4. **Result.** What you said, what you did, what the household can afford, a passive plan, and what each decision cost or earned.

A panel called "Behind the scenes" labels every step **AI**, **Code** or **Rule**.

## Who does what

```mermaid
flowchart LR
  A[What you said] --> D{More than 20 points apart?}
  B[What you did] --> D
  D -- Yes --> E[AI asks why]
  D -- No --> F[Code sets the risk level]
  E --> F
  C[What the household can afford] -- caps --> F
  F --> G[Rules set the plan]
  G --> H[AI explains and answers push-back]
  H --> I{Check the AI's words}
  I -- Fails --> J[Prewritten text]
  I -- Passes --> K[You see it]
```

| Job | Done by | Why |
|---|---|---|
| Scores, fund mix, simulation, rebalancing | Code | It has to be exact and repeatable. |
| Which question comes next, and its wording | AI | The useful question depends on what you just said. |
| Asking about a mismatch, explaining, answering push-back | AI | It has to respond to your own choices. |
| Limits | Rules | The AI cannot talk its way past them. |

The rules:

1. Risk never goes above what the household can afford, even if you push back.
2. Savings come first: 3 months of spending, or 6 if people depend on the salary.
3. If EMIs take 35% of salary or more, half of each bonus goes to the loan.
4. Money needed within 3 years stays out of equity.
5. Only broad fund types: equity index, debt and gold. No product names.
6. New money goes to whichever part has fallen behind. Selling to rebalance comes last, after a drift of more than 5 points.
7. AI text is rejected if it uses a figure that is not in the facts, promises a result or names a real product. Numbers written as words are not caught.

## The psychology, and how far to trust it

| Experiment | Based on |
|---|---|
| Bomb boxes (risk) | The [Bomb Risk Elicitation Task](https://link.springer.com/article/10.1007%2Fs11166-013-9170-z) |
| Now or later (patience) | The style of question in the [Global Preferences Survey](https://gps.econ.uni-bonn.de/about) |
| How often you look (nerves) | Research on myopic loss aversion, such as this [study of 2,245 students](https://www2.uibk.ac.at/downloads/c4041030/wpaper/2024-05.pdf) |

These are adaptations and have not been validated. The nerves study compared groups of people, while here one person plays both versions. The six decisions in the ten-year game were written for this project.

Risk games are also noisy. In [one study of 1,507 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC5627985), they barely matched what people said about themselves, and were less stable over time than people's own answers. So a mismatch leads to a question and not a verdict, and the patience score does not change the plan.

## Results

The expected results for eight made-up players were written before the scores were run on them. They are in [`data/players.json`](data/players.json).

| | Right fund mix and first step |
|---|---|
| This project | 7 of 8 |
| Questionnaire only | 2 of 8 |

**What it gets wrong:** on the stricter test, where all seven checks must be right, it passes 5 of 8.

- "Talks big, then sells" gets 40% equity. The expected limit was 35%.
- "Cautious with plenty saved" is flagged as a mismatch, and none was expected.
- "Many people rely on them" scores higher on behaviour than expected, which also creates a mismatch.

**How far to trust it:** the players, rules and expected results have the same author, and eight is a small number. The questionnaire-only version never sees savings or loans, so it was always going to struggle on the first step. This shows that the design works, not that it would suit real investors.

**The AI's writing has not been scored yet.** `npm run evaluate:ai` records its replies for these players.

## Spending data

The game splits each month's spending into five categories and works out how much is flexible. The margin around that figure narrows as months build up. Confidence stays low until a full year has been seen, because a few similar months can hide a festival season.

With real data, this could help in two ways:

- **Asset management:** size the emergency fund from real needs, and see how much more could be invested.
- **Credit scoring:** see whether spending is steady and leaves room for EMIs. Whether that predicts repayment would need testing.

In India, the consent-based route for bank data is the [RBI's Account Aggregator framework](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12936). The customer has to agree, the consent states its purpose, and it can be withdrawn. Only firms regulated by a financial regulator can receive the data. A firm would still have to sort the transactions into categories itself. This project does not connect to any of it.

## Could these signals help lending?

Possibly. When a borrower has little structured data, such as a credit history or salary slips, signals like steady spending and calm choices could add something useful. They need testing first.

The evidence so far is mixed. A [pilot at a bank in Peru](https://publications.iadb.org/publications/english/document/Psychometrics-as-a-Tool-to-Improve-Screening-and-Access-to-Credit.pdf) found that psychometric tests helped screen people who already had a credit history. It found no clear evidence of lower risk for those without one, although accepting some of them on the test did not raise the bank's risk either.

A careful way to find out:

1. Ask for separate consent, and collect only what is needed. The [RBI's digital lending rules](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848) already require this, and tell lending apps to stay out of contacts and call logs.
2. Record the signals without using them in any decision.
3. Compare them with real repayments, and check whether they add anything to existing data.
4. Check that no group is treated unfairly, and that people cannot simply learn the "right" answers.
5. Only then use them, and only in a model that can explain each decision.

Nothing in this project is used to judge credit.

## Privacy and cost

- Choices stay in the browser tab and disappear when it closes. There is no typing and no login.
- For live AI replies, choices and scores go to Anthropic's API, and the first screen says so.
- Live AI is limited to 20 plays a day and 7 replies a play. After that, visitors see prewritten text, labelled as such.
- If the store that counts plays is not connected, live AI stays off.
- It uses Claude Haiku 5.5, a low-cost model, because code makes every decision. The estimate is less than $3 a month even if every play is used. This has not been measured yet.
- There is no limit per visitor, so one person could use up a day's plays.

## Limits

- Returns, prices, goal sizes and spending shares are assumptions, listed in [`lib/simulate.ts`](lib/simulate.ts), [`lib/household.ts`](lib/household.ts) and [`lib/spending.ts`](lib/spending.ts). They are not forecasts.
- A crash and a boom always come. How fast markets recover, whether a fall follows the boom and whether the tip pays off all vary.
- The simulation leaves out tax, fund costs and exit loads.
- The score weights are judgment calls and have not been fitted to data.
- In India, giving personal investment advice needs SEBI registration. [SEBI's rules](https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1785912187595.pdf) also cover how to assess risk and disclose AI use. A real version would need legal review.

## Run it

You need Node 22 or later.

```bash
npm install
npm run dev       # http://localhost:3000, with prewritten text
npm test
npm run evaluate  # free: scores the eight test players
```

Add `?seed=42` to the address to replay the same household and markets.

**To turn on live AI,** copy `.env.example` to `.env.local` and fill in the API key and an Upstash Redis store. On Vercel, set `ANTHROPIC_API_KEY` and connect an Upstash Redis store to the project.

**To check the AI's writing,** add only the API key and run `npm run evaluate:ai`. It makes about 45 calls and costs a few cents.

## Where things are

| Path | What it holds |
|---|---|
| `lib/profile.ts` | Scores, rules and the plan |
| `lib/simulate.ts` | The ten years, month by month |
| `lib/spending.ts` | Spending categories and confidence |
| `lib/advisor.ts` | The AI steps and their prompts |
| `lib/figures.ts` | The check on AI writing |
| `lib/limits.ts` | The daily limit |
| `app/` | The game |
