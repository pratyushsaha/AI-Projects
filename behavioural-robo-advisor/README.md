# Nerve check: a behavioural robo-advisor

Most robo-advisors ask how much risk you can take and believe the answer. This one also watches what you do, and checks what a household can afford. When the three disagree, it asks why before it plans anything.

**[Play the demo](https://roboadvisor-eight.vercel.app/)**

![The street, with a wedding being planned and its cost range narrowing](docs/street.jpg)

It takes about 8 minutes. It is for learning, and is not financial advice or a psychological assessment.

## What you do

1. **Build a street that looks like your life.** Four small scenes, such as "Which phone looks most like yours?", stand in for questions about salary, savings and family. Nothing says what a scene is for until the section ends. Then the game shows what it read into each answer, and you can change any of it.
2. **Pick two goals, by tapping or in your own words.** "My sister's wedding is next year, around 200 people, and Papa is covering half" works, and so does Hinglish. You confirm what was understood before it is used. Follow-up scenes narrow the cost. A wedding starts at ₹20,000 to ₹1.3 crore in a mid-sized city, and three answers bring it to a range such as ₹12 lakh to ₹28 lakh.
3. **Three experiments, as yourself.** Open boxes before a bomb, choose between money now and more later, and invest with and without seeing every result. Three quick scenes follow. AI picks and words the last two.
4. **Ten years on a snakes and ladders board.** The game stops six times, for things like a crash, a hot tip or late pay.
5. **Result.** Push back on the plan by tapping or typing. The page shows what you said, what you did, what the household can afford, a passive plan, the chance of reaching each goal, and what each decision cost or earned.

You can go back and change any answer. Only the experiments stay as first played, because a second try would not show your instinct. A panel called "Behind the scenes" labels every step **AI**, **Code** or **Rule**.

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
| Reading a goal in your own words | AI, then code | The AI fills in a small form. Code checks every field, and you confirm it. |
| Sorting typed push-backs | AI, then rules | The AI decides what kind of message it is. The rules decide what that changes. |
| Asking about a mismatch, explaining, answering push-back | AI | It has to respond to your own choices. |
| Limits | Rules | The AI cannot talk its way past them. |

The rules:

1. Risk never goes above what the household can afford, even if you push back.
2. Savings come first: 3 months of spending and EMIs, or 6 if income is uneven or everyone at home relies on you.
3. While there is a loan, half of each bonus goes to it, because it costs more than any mix is expected to earn.
4. Money needed within 3 years stays out of equity.
5. Only broad fund types: equity index, debt and gold. No product names.
6. New money goes to whichever part has fallen behind. Selling to rebalance comes last, after a drift of more than 5 points.
7. AI text is rejected if it uses a figure that is not in the facts, promises a result or names a real product. Numbers written as words are not caught.
8. Typed messages about anything other than the plan get a fixed reply, and so do messages that suggest someone is in distress, which point to a helpline.

## The maths

**Fund mix.** This uses modern portfolio theory (Markowitz, 1952). The code tries every whole-percent mix of equity, debt and gold, and keeps those that no other mix beats on both risk and return. Your risk level sets how much yearly swing is allowed, from 3% to 15%, and the plan is the best mix within it. Gold is capped at 15%, and at least 10% stays in debt.

| | Expected return a year | Typical yearly swing |
|---|---|---|
| Equity | 11% | 17.5% |
| Debt | 7% | 2.5% |
| Gold | 8% | 14.5% |

Swings and correlations come from [HDFC Mutual Fund's figures for 2005 to 2024](https://files.hdfcfund.com/s3fs-public/Others/2025-02/HDFC%20Multi-Asset%20Fund%20Presentation%20(January%202025)%20(1).pdf). Expected returns are our own assumptions, set below [20-year history](https://fundsindia.com/blog/wp-content/uploads/2026/08/202608-FundsIndia-Wealth-Conversations.pdf) (12.1%, 7.6% and 13.7%).

**One mix per goal.** Each goal is judged by its chance of being reached, following [Portfolio Optimization with Mental Accounts](https://ideas.repec.org/a/cup/jfinqa/v45y2010i02p311-334_00.html). The chance comes from trying the plan's monthly savings in 1,000 random markets. If it is low, the result page suggests a budget the plan can reach.

**The month adds up.** Income is always spending, plus loan payments, plus what is left. Money already saved is shown apart from it. A test checks this for every month.

## Where the numbers come from

| Figure | Source |
|---|---|
| Income by type of work | [Government labour survey, 2025](https://www.mospi.gov.in/uploads/latestReleases/latest_release_1774607827733_3e8964a9-268b-4cc9-ad65-cfc8a9e32f08_Press_note_AR_PLFS_2025_23032025_V2.1_26032026_final.pdf) for salaries, and [Redseer, as reported by ClickPost](https://www.clickpost.ai/blog/gig-worker-statistics-india), for delivery work. Shop and office incomes are assumptions. |
| Spending split | [Government consumption survey, 2023-24](https://www.mospi.gov.in/sites/default/files/press_release/HCES_Press_Note_2023-24_27122024_rev.pdf), grouped by us |
| Loan size and length | Navi's average personal loan, ₹1.53 lakh over 35 months, [as reported from its draft prospectus](https://www.sujatawde.com/2026/12/bengaluru-based-navi-limited-files-drhp.html). The 18% rate is an assumption. |
| Weddings | [HisabhKaro](https://hisabhkaro.com/learn/marriage-planning-india/) for plates and city budgets, and [The Curated Knot](https://thecuratedknot.com/blog/indian-wedding-cost-2026-city-breakdown) for the share spent on food |
| Two-wheelers | [ACKO Drive](https://ackodrive.com/news/gst-reduction-from-28-to-18-on-sub-350-cc-bikes-how-it-impacts-honda-activa-hero-splendor-and-royal-enfield-classic-350-prices/) and [BikeCostCalculator](https://bikecostcalculator.com/bikes/honda-activa-125) |
| Homes | [Median 2-bedroom prices by city](https://calculatorist.com/house-affordability/), with [RBI's limits on how much a bank can lend](https://www.rbi.org.in/Scripts/BS_ViewMasterCirculars.aspx?Id=12824) |
| College | [CollegeAndFees](https://collegeandfees.com/blog/real-cost-of-engineering-in-india), for engineering |
| Shops | [Accountune](https://accountune.com/how-to-start-a-kirana-store-in-india) |

Several of these are company blogs and not official statistics. Building costs, vehicles, other purchases, city adjustments and price rises (5% a year, or 8% for college) are assumptions.

## Phone data, simulated

People with little credit history still leave regular traces, such as recharges, power bills and UPI payments. The game makes up 12 months of these for the life you describe. **It never reads your phone.**

It uses them for one thing. If income looks uneven, the emergency fund grows from 3 months to 6. Late bills and app use are shown but change nothing.

There is some evidence for such data. In [one study](https://arxiv.org/abs/1712.05840v3), phone behaviour helped predict which borrowers of a South American telecom company would default. The riskiest fifth were 2.8 times as likely to default as the safest fifth. That may not hold in India, and Indian rules limit what a lender can collect, as covered below.

## The psychology, and how far to trust it

| Experiment | Based on |
|---|---|
| Bomb boxes (risk) | The [Bomb Risk Elicitation Task](https://link.springer.com/article/10.1007%2Fs11166-013-9170-z) |
| Now or later (patience) | The style of question in the [Global Preferences Survey](https://gps.econ.uni-bonn.de/about) |
| How often you look (nerves) | Research on myopic loss aversion, such as this [study of 2,245 students](https://www2.uibk.ac.at/downloads/c4041030/wpaper/2024-05.pdf) |

These are adaptations and have not been validated. The nerves study compared groups of people, while here one person plays both versions. The six decisions in the ten-year game were written for this project.

Risk games are also noisy. In [one study of 1,507 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC5627985), they barely matched what people said about themselves, and were less stable over time than people's own answers. So a mismatch leads to a question and not a verdict, and the patience score does not change the plan.

## Results

The expected results for eight made-up players were written before this version's scores were run on them. They are in [`data/players.json`](data/players.json).

| | Right fund mix and first step |
|---|---|
| This project | 8 of 8 |
| Questionnaire only | 2 of 8 |

**What it gets wrong:** on the stricter test, where all seven checks must be right, it passes only 4 of 8.

- Three players were flagged as a mismatch when none was expected. Staying calm in the crash may count for too much in the behaviour score.
- Two households were rated one level higher on what they can afford than expected.

**How far to trust it:** the players, rules and expected results have the same author, and eight is a small number. The expected results were rewritten for this version by someone who had seen how the first one scored, and the accepted equity ranges are 25 to 35 points wide. The questionnaire-only version never sees savings or loans, so it was always going to struggle on the first step. This shows that the design works, not that it would suit real investors.

**Reading people's own words.** [`data/messages.json`](data/messages.json) holds 20 made-up messages in English, Hinglish and Hindi, with what a careful reader should take from each. A simple keyword reader gets 11 fully right. It fails on things like "papa 70% denge" (Papa will pay 70%, so you pay 30%) and numbers written as words. That gap is the reason to use AI here. The messages and the keyword reader have the same author, so treat this as a starting point.

**The AI has not been scored yet,** on these messages or on its writing. `npm run evaluate:ai` does both.

## Spending data

The game splits each month's spending into six categories and works out how much is flexible. The margin around that figure narrows as months build up. Confidence stays low until a full year has been seen, because a few similar months can hide a festival season.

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

- Choices stay in the browser tab and disappear when it closes. There is no login.
- Typing is optional. Typed words are sent to Anthropic's API when live AI is on, and the game does not save or log them. The page asks people to leave out names.
- For live AI replies, choices and scores go to Anthropic's API, and the first screen says so.
- Live AI is limited to 20 plays a day and 10 replies a play. After that, visitors see prewritten text, labelled as such, and typed words are only matched by keyword.
- If the store that counts plays is not connected, live AI stays off.
- It uses Claude Haiku 5.5, a low-cost model, because code makes every decision. The estimate is $3 to $5 a month if every play is used. This has not been measured yet.
- There is no limit per visitor, so one person could use up a day's plays.

## Limits

- The incomes and prices are averages, so they can be far from one person's life. The sliders are there for that.
- Expected returns are assumptions, not forecasts. The fund mix is sensitive to them.
- The chance of reaching a goal assumes normal markets. Real crashes are more common than that.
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

**To check the AI's writing,** add only the API key and run `npm run evaluate:ai`. It makes about 65 calls and costs a few cents.

## Where things are

| Path | What it holds |
|---|---|
| `lib/questions.ts` | Every scene and its answers |
| `lib/goals.ts` | Goal costs and their sources |
| `lib/household.ts` | The monthly budget |
| `lib/portfolio.ts` | The fund mix and the chances |
| `lib/signals.ts` | Simulated phone data |
| `lib/profile.ts` | Scores, rules and the plan |
| `lib/simulate.ts` | The ten years, month by month |
| `lib/spending.ts` | Spending categories and confidence |
| `lib/listen.ts` | The rules for goals in people's own words |
| `lib/advisor.ts` | The AI steps and their prompts |
| `lib/figures.ts` | The check on AI writing |
| `lib/limits.ts` | The daily limit |
| `app/` | The game |
