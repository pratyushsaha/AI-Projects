# AI-Projects

Small AI products you can open and play with, mostly around money, investing and everyday decisions. The newest is [Deal desk](#deal-desk), which takes on the busywork in a VC associate's day.

I build them all the same way. First I map how the job is done today. Then I look for where it breaks, pick the gap that matters most, and build a small version (an MVP) around that.

| Project | The question behind it | |
|---|---|---|
| [Deal desk](#deal-desk) | Which founder should a VC meet first? | [Try it](https://ai-projects-rwch.vercel.app/) |
| [Behavioural robo-advisor](#behavioural-robo-advisor) | How do people really behave with risk? | [Try it](https://roboadvisor-eight.vercel.app/) |
| [Real or AI-made photos?](#real-or-ai-made-photos) | How much real data does an AI need? | [Try it](https://ai-projects-course-demos.vercel.app/ships) |
| [Loan decisions](#loan-decisions) | Which mistakes should a bank make? | [Try it](https://ai-projects-course-demos.vercel.app/loans) |
| [Payment reconciliation agent](#payment-reconciliation-agent) | Where did the missing money go? | [Try it](https://ai-projects-sand-two.vercel.app/) |

## Deal desk

**How it works today.** A VC associate gets decks all day. They copy each one into a CRM, look up the market, pick who to meet, write the invite, prepare questions, and afterwards check what the founder said against the deck.

**Where it breaks.** Most of the day goes on copying and looking things up. Decks from different industries get ranked against each other, and a claim on a slide can end up in a memo without anyone checking it.

**What I built.** A tool you can use with your own decks. Upload a few PDFs and it reads each one, researches the industry, and scores startups only against others like them. It suggests three to meet first, points out who has waited longest, drafts the invite, and puts the questions into your calendar reminders. Add the call transcript, and it shows where the deck and the founder disagree.

**Where AI fits.** Five AI agents read, search and write. Code checks the quotes against the deck, does the sums and the ranking, and learns what you care about from who you invite. You judge the founders, and you press send.

[![Deal desk suggesting three startups to meet first, from six sample decks](vc-deal-desk/docs/deals.jpg)](https://ai-projects-rwch.vercel.app/)

**[Try it](https://ai-projects-rwch.vercel.app/)** · [Read more](vc-deal-desk)

No deck to hand? It comes with six samples and one sample call. The companies in them are made up.

## Behavioural robo-advisor

**How it works today.** You fill in a risk questionnaire, and the app gives you a portfolio.

**Where it breaks.** People don't always do what they say. Someone who ticks "high risk" may still sell when the market falls. For underserved investors the gap is bigger, because there is little data on how they handle money at all.

**What I built.** A robo-advisor that gets to know you first. You have a casual chat about work and spending, set your goals, and play three short games that show how you react to risk. It then suggests a mix of shares, deposits and gold for each goal. After that, life happens: a bonus, a hospital bill, a market crash. You decide what to do, and see how the portfolio is brought back to plan.

**Where AI fits.** AI reads what you type, in English or Hinglish, suggests goals and explains the plan. The portfolio itself is worked out in code, so the same inputs always give the same plan. It never takes more risk than you can afford, even if you ask for it.

[![The robo-advisor bringing a portfolio back to plan after shares rise](behavioural-robo-advisor/docs/rebalance.jpg)](https://roboadvisor-eight.vercel.app/)

**[Try it](https://roboadvisor-eight.vercel.app/)** (about 10 minutes) · [Read more](behavioural-robo-advisor)

It is for learning, and is not financial advice.

## Real or AI-made photos?

*Course project*

**How it works today.** Ports, traders and insurers use satellite photos to see which ships are where. An AI finds the ships, but someone has to label hundreds of photos by hand to train it.

**Where it breaks.** Every new port or season needs new labelled photos, and that is slow. ChatGPT can make similar photos cheaply, but an AI trained only on those may not work on real ones.

**What the project does.** It trains the same model again and again, each time swapping more of the real photos for AI-made ones. In the demo you move the slider and watch the mistakes change.

**What came out of it.** You need far fewer real photos than you'd expect: 160 real ones plus 640 AI-made ones came close to 800 real ones. But you can't drop the real ones. The AI-made photos show typical ships and miss the odd cases, such as a ship cut off at the edge.

[![Moving from AI-made to real training photos](course-demos/docs/ships.gif)](https://ai-projects-course-demos.vercel.app/ships)

**[Try it](https://ai-projects-course-demos.vercel.app/ships)** · [Read more](course-demos)

Photos: [Ships in Satellite Imagery](https://www.kaggle.com/datasets/rhammell/ships-in-satellite-imagery) by R. Hammell, Planet Labs, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## Loan decisions

*Course project*

**How it works today.** Lenders lean on credit history. People without much of it are often refused or charged more.

**Where it breaks.** Some of those people would have repaid. A lender can lose money by approving a bad loan, but also by turning away a good customer.

**What the project does.** It uses how people borrowed and repaid in the past to rank new applicants by risk. In the demo you choose how many to refuse, change what a bad loan costs, and watch the profit move.

**What came out of it.** A good model is only half the job. Where to draw the line is a business decision, and it moves with the cost of a bad loan. The costs in the demo are assumptions, not a real lender's figures.

[![Changing the cut-off and the cost of a bad loan](course-demos/docs/loans.gif)](https://ai-projects-course-demos.vercel.app/loans)

**[Try it](https://ai-projects-course-demos.vercel.app/loans)** · [Read more](course-demos)

## Payment reconciliation agent

**How it works today.** A payment gateway pays an online seller in lump sums, after taking out fees, tax and refunds. When the bank balance looks wrong, someone in finance goes through files, emails and support tickets to find out why.

**What I built.** Code matches the files and finds each gap. An AI agent then looks for the cause and shows its evidence, a second one drafts the message to send, and a third checks it. A person approves every AI suggestion, and no money moves. All the companies and figures are made up.

**[Try it](https://ai-projects-sand-two.vercel.app/)** · [Read more](payment-reconciliation-agent)

## What working with AI has taught me

- **Good prompts and guardrails come first.** Let AI read, write and suggest. Let code do the maths, and let a person sign off when a mistake would be costly.
- **The use case decides the method.** RAG helps when the answers sit in documents that keep changing. Fine-tuning helps when you need the same style or behaviour every time. Agents help when the steps can't be fixed in advance.
- **Volume decides the model.** A large model is quick to start with, but you pay for every call. A fine-tuned small model costs more upfront and can be cheaper per call, so it makes sense for a narrow task at high volume.
