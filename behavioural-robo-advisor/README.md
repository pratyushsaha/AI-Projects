# Nerve check: a behavioural robo-advisor

Most robo-advisors ask how much risk you can take and believe the answer. This one chats with you, watches how you play three short games, and checks what you can afford. It suggests a portfolio for your goals, then shows how that portfolio copes when life happens.

**[Play the demo](https://roboadvisor-eight.vercel.app/)**

![Shares have jumped, and the portfolio is brought back to plan](docs/life.jpg)

![The summary, in cards](docs/summary.jpg)

It takes about 10 minutes. It is for learning, and is not financial advice or a psychological assessment.

## What you do

1. **Getting to know you.** A casual chat about work, weekends and a cracked phone. Code turns it into a guess at your month, and you can change every figure. You also choose how much safety money to keep.
2. **Your goals.** Say what, how much and by when, or let the game estimate the cost from two quick questions. If you have no goal, two light questions help find one, and AI suggests a few. You can also just let your money grow.
3. **Your risk style.** Three short games: stop before a bomb, bet with and without seeing every result, and sit through a falling market. You can play them again.
4. **Your portfolio.** One mix for each goal, why it suits you, and the chance of reaching each goal.
5. **Life happens.** A bonus, an expensive month, a sharp rise, a hospital bill and a crash. You choose what to do, and see the portfolio respond.
6. **Your summary.** A few cards to swipe, with the details behind a tap. It shows everything the game understood about you, and you can correct it.

Most answers are a tap, and every question also takes your own words, in English or Hinglish: "aadha main dunga, baaki papa" sets your share of a goal to 50%. Code reads plain figures such as "dedh lakh", and AI reads the rest. You see what was understood, and nothing changes until you confirm it. If an answer is unclear, the game asks again or leaves it out.

## Who does what

```mermaid
flowchart LR
  A[What you said] --> D[How much risk suits you]
  B[How you played] --> D
  C[What you can afford] -- sets the limit --> D
  G[Your goals and dates] --> E[One mix for each goal]
  D --> E
  E --> F[Life happens]
  F -- how you react --> D
  F --> H[Rebalance]
```

| Job | Done by | Why |
|---|---|---|
| The monthly budget, scores, fund mix, chances and rebalancing | Code | It has to be exact and repeatable. |
| Reading typed answers | AI | People say things no list of choices covers. |
| Suggesting goals | AI, then code | AI picks up what you may want. Code adds the cost and date. |
| Insights | Code, then AI | Code lists the evidence. AI joins two or more pieces, and "Why?" shows them. |
| Explaining the portfolio and answering questions about it | Code, then AI | Code works out the answer. AI puts it in words that fit you. |

If AI breaks a rule, it gets one more try. After that you see text written by code, labelled "Worked out from your numbers".

The rules:

1. Risk never goes above what you can afford, even if you ask for it.
2. Safety money comes first: everything goes there until one month is covered, then half until it is full. The game suggests 3 months, or 6 if income goes up and down or your family relies on it.
3. Money needed within 3 years stays out of shares.
4. Only broad fund types: a share index, deposits and bonds, and gold. No product names.
5. Extra money goes to whatever has fallen behind. Selling to rebalance comes last, after a drift of more than 5 points.
6. No single chat answer decides your spending or savings.
7. AI text is rejected if it uses a figure that is not in the facts, promises a result or names a real product. Numbers written as words are not caught.
8. An AI insight is dropped if it does not name two pieces of evidence, or uses a figure from anywhere else.

## The maths

**Risk level.** What you said and how you played are combined. If they differ by more than 20 points of 100, you are asked which feels more like you. What you can afford then sets the limit. It looks at savings, EMIs, money left over, who relies on you and how steady your income is. If you react differently when shares fall in "Life happens", the level moves and the portfolio follows.

**Fund mix.** This uses modern portfolio theory (Markowitz, 1952). The code tries every whole-percent mix of shares, debt and gold, and keeps those that no other mix beats on both risk and return. Your risk level sets how much yearly swing is allowed, from 3% to 15%, and the plan is the best mix within it. Gold is capped at 15%, and at least 10% stays in debt.

| | Expected return a year | Typical yearly swing |
|---|---|---|
| Shares | 11% | 17.5% |
| Deposits and bonds | 7% | 2.5% |
| Gold | 8% | 14.5% |

Swings and correlations come from [HDFC Mutual Fund's figures for 2005 to 2024](https://files.hdfcfund.com/s3fs-public/Others/2025-02/HDFC%20Multi-Asset%20Fund%20Presentation%20(January%202025)%20(1).pdf). Expected returns are our own assumptions, set below [20-year history](https://fundsindia.com/blog/wp-content/uploads/2026/08/202608-FundsIndia-Wealth-Conversations.pdf) (12.1%, 7.6% and 13.7%).

**One mix per goal.** Each goal is judged by its chance of being reached, following [Portfolio Optimization with Mental Accounts](https://ideas.repec.org/a/cup/jfinqa/v45y2010i02p311-334_00.html). After three years, the most a goal can hold in shares rises by 12 points a year. The monthly amount is what reaches the middle of your budget in 3 of 4 random markets, and it is assumed to grow 5% a year with your pay. The chance comes from 1,000 more random markets.

**The month adds up.** Income is always spending, plus loan EMIs, plus what is left. Tests check that the split of what is left adds up too.

## Where the numbers come from

Prices were checked in December 2026.

| Figure | Source |
|---|---|
| Homes | [Average price per square foot in six big cities, Q3 2026](https://therealtytoday.com/news/news/bengaluru-housing-prices-rise-145-in-q3-highest-among-six-cities), and [Square Yards](https://www.squareyards.com/property-rates-in-kolkata) for Kolkata. Prices in mid-sized cities are set from [Crisil's figures, as reported by Business Today](https://www.businesstoday.in/real-estate/story/tier-2-cities-emerge-as-indias-next-housing-hotspots-nagpur-lucknow-coimbatore-lead-541342-2026-07-07). |
| Weddings | Set so that 300 guests in a big city sits near the [₹40.9 lakh average reported by WedMeGood](https://www.wedmegood.com/blog/wedmegood-annual-wedding-industry-report-2026-2027/), whose users may spend more than most |
| Bikes and cars | [BikeDekho](https://www.bikedekho.com/news/royal-enfield-classic-350-onroad-prices-for-september-2026-20325), CarDekho and 91Wheels, on-road |
| Engineering college | [CollegeAndFees](https://collegeandfees.com/blog/engineering-fees-india-cheapest-vs-most-expensive-2026) |
| Further studies | Careers360 for IIM fees, and [LeapScholar](https://leapscholar.com/blog/ms-in-us-cost/) for a US master's |
| Trips | Zurich Kotak for Thailand, and [Pickyourtrail](https://pickyourtrail.com/blog/europe-trip-cost-from-india) for Europe |
| Businesses | [Accountune](https://accountune.com/how-to-start-a-kirana-store-in-india) for shops, and [Petpooja](https://blog.petpooja.com/growth-scaling/cost-opening-cafe-india-complete-breakdown/) for cafés |
| Office income | Near the [median for a software engineer with five years' experience](https://www.weekday.works/post/average-salary-in-india). Other incomes are assumptions. |
| Monthly costs | [NoBroker's ranges for Bengaluru](https://www.nobroker.in/blog/cost-of-living-in-bangalore), adjusted for other cities from Business Today and Square Yards |

Most of these are company blogs and not official statistics. Building costs, trips within India, short courses, costs in small towns and price rises (5% a year, or 8% for education) are assumptions. The budget is always yours to change.

## The psychology, and how far to trust it

| Game | Based on |
|---|---|
| Stop in time | The [Bomb Risk Elicitation Task](https://link.springer.com/article/10.1007%2Fs11166-013-9170-z) |
| Up or down | Research on myopic loss aversion, such as this [study of 2,245 students](https://www2.uibk.ac.at/downloads/c4041030/wpaper/2024-05.pdf) |
| The falling market | Our own. It counts the most, because staying calm in a fall is what a plan needs. |

These are adaptations and have not been validated. The study behind the second game compared groups of people, while here one person plays both versions. The falling market was written for this project.

Risk games are also noisy. In [one study of 1,507 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC5627985), they barely matched what people said about themselves, and were less stable over time than people's own answers. So a mismatch leads to a question and not a verdict. The first try counts by default, because people learn the trick by the second.

## Results

`npm run evaluate` scores eight made-up players against expected results in [`data/players.json`](data/players.json).

| | Right fund mix and first step |
|---|---|
| This project | 6 of 8 |
| Questionnaire only | 3 of 8 |

**What it gets wrong:** two players who stay calm but have thin savings get 56% and 57% in shares, just above the 55% expected. On the stricter test, where all seven checks must be right, it passes 5 of 8.

**How far to trust it:** not very far. The players, rules and expected results have the same author, and eight is a small number. The first run of this version scored 4 of 8. It gave too much room for risk to people with almost no savings, so the rule for what someone can afford was changed after seeing that. The expected results were not changed. The questionnaire never sees savings or loans, so it was always going to struggle on the first step. This shows that the design works, not that it would suit real investors.

**The AI's writing has not been scored yet.** `npm run evaluate:ai` records its replies for these players and for a set of typed answers in English and Hinglish, next to the evidence, ready to be marked.

## Phone data, simulated

People with little credit history still leave regular traces, such as bills and UPI payments. The summary has an optional link that shows what a year of these could look like. **The data is made up, the game never reads your phone, and nothing in the plan uses it.**

There is some evidence for such data. In [one study](https://arxiv.org/abs/1712.05840v3), phone behaviour helped predict which borrowers of a South American telecom company would default. The riskiest fifth were 2.8 times as likely to default as the safest fifth. That may not hold in India.

With real bank data, the consent-based route in India is the [RBI's Account Aggregator framework](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12936). The customer has to agree, the consent states its purpose, and it can be withdrawn. This project does not connect to it.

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

- Your answers stay in the browser tab, so a refresh does not lose them. Closing the tab clears them. There is no login.
- For live AI replies, your choices, figures and anything you type go to Anthropic's API. The first screen says so, and asks you to leave out names and account details.
- Live AI is limited to 50 plays a day and 40 replies a play. After that, the game still works, with text written by code. Plain typed figures still work too, and other typed answers fall back to the choices.
- If the store that counts plays is not connected, live AI stays off.
- It uses Claude Haiku 5.5, a low-cost model, because code makes every decision. The cost has not been measured yet.
- There is no limit per visitor, so one person could use up a day's plays.

## Limits

- The first guesses are averages, so they can be far from one person's life.
- Expected returns are assumptions, not forecasts. The fund mix is sensitive to them.
- The chance of reaching a goal assumes normal markets. Real crashes are more common than that.
- "Life happens" always brings the same five events. Shares rise 45% and later fall 38%, about as much as in early 2020. Anyone who holds no shares skips both.
- It leaves out tax, fund costs and exit loads.
- The score weights are judgment calls and have not been fitted to data.
- In India, giving personal investment advice needs SEBI registration. [SEBI's rules](https://www.sebi.gov.in/sebi_data/attachdocs/aug-2026/1785912187595.pdf) also cover how to assess risk and disclose AI use. A real version would need legal review.

## Run it

You need Node 22 or later.

```bash
npm install
npm run dev       # http://localhost:3000, with text written by code
npm test
npm run evaluate  # free: scores the eight test players
```

**To turn on live AI,** copy `.env.example` to `.env.local` and fill in the API key and an Upstash Redis store. On Vercel, set `ANTHROPIC_API_KEY` and connect an Upstash Redis store to the project.

**To check the AI's writing,** add only the API key and run `npm run evaluate:ai`. It makes about 70 calls and costs a few cents.

## Where things are

| Path | What it holds |
|---|---|
| `lib/chat.ts` | Every chat question and its answers |
| `lib/household.ts` | The guess at a month, and city prices |
| `lib/goals.ts` | Goal costs and their sources |
| `lib/experiments.ts` | The three games |
| `lib/portfolio.ts` | The fund mix and the random markets |
| `lib/profile.ts` | Scores, rules and the plan |
| `lib/life.ts` | The two years of "Life happens", and rebalancing |
| `lib/signals.ts` | Simulated phone data |
| `lib/insights.ts` | The evidence behind each insight, and the ones code writes |
| `lib/steps.ts` | What each AI step is told, and what code says instead |
| `lib/advisor.ts` | The AI steps and their prompts |
| `lib/figures.ts` | The check on AI writing |
| `lib/limits.ts` | The daily limit |
| `app/` | The pages |
